// Executor agent: a wallet that collects its own milestones as soon as they
// unlock, with no person in the loop. It never checks the pause itself; the
// validator does. While the committee holds an agreement paused, every attempt
// is rejected on-chain, which is the point: the brake does not depend on the
// agent behaving.
//
//   npx tsx src/agent.ts          watch every agreement whose executor is the agent
//   npx tsx src/agent.ts --showcase   open a long-lived agreement for the agent and pause it
//   npx tsx src/agent.ts --demo   open one for the agent on preprod and run the
//                                 story: collect, get paused, get blocked, resume,
//                                 collect the rest. Recorded in ../deployments/preprod.json
//
// The agent is account 3 of MNEMONIC (off-chain/.env.local); the committee is
// accounts 0, 1 and 2, the same as the deploy demo.

import { readFileSync, writeFileSync } from "node:fs";

import { MeshWallet, output, resolvePaymentKeyHash, TxBuilder, type BuiltTx } from "@meshsdk/core";

import { HitosContract, type AgreementUtxo } from "./hitos.js";
import { createWalletFromEnv, loadDeployment, loadEnv, resolveNetwork, waitForTx, waitUntil } from "./node.js";
import { ProtocolSettings } from "./settings.js";

const OUT = "../deployments/preprod.json";
const MIN = 60_000;
const DAY = 86_400_000;
const ADA = 1_000_000n;
const AGENT_ACCOUNT = 3;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (msg: string) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${msg}`);

type Record_ = {
  transactions: Record<string, string>;
  demo?: Record<string, string>;
  agent?: { address: string; keyHash: string; blocked?: string };
  [k: string]: unknown;
};

async function main() {
  const env = loadEnv();
  if (!env.ok) throw new Error(`Missing configuration: ${env.missing.join(", ")}`);
  if (env.env.network !== "preprod") throw new Error("Set CARDANO_NETWORK=preprod in ../.env");
  const deployment = loadDeployment();
  if (!deployment) throw new Error("No settings.json: run `just deploy-preprod` first");

  const { wallet: funder, provider } = await createWalletFromEnv(env.env);
  const network = await resolveNetwork(env.env, provider);
  const account = async (i: number) => {
    const w = new MeshWallet({
      networkId: 0,
      fetcher: provider,
      submitter: provider,
      key: { type: "mnemonic", words: env.env.mnemonic },
      accountIndex: i,
    });
    await w.init();
    const address = await w.getChangeAddress();
    return { w, address, key: resolvePaymentKeyHash(address) };
  };

  const agent = await account(AGENT_ACCOUNT);
  const settings = new ProtocolSettings({ provider, wallet: funder, network, deployment });
  // Same script, two payers: the agent pays its own withdrawals, account 0 the rest.
  const asAgent = new HitosContract({ provider, network, wallet: agent.w, settings: settings.ref });
  const asFunder = new HitosContract({ provider, network, wallet: funder, settings: settings.ref });
  log(`Agent wallet ${agent.address}`);

  /**
   * One attempt to collect the next milestone. Returns the tx hash, or why it did not go through:
   * `rejected` when the validator refused it (the build runs the script, so a paused agreement
   * fails there), `failed` when the network or the provider did and the same state may be retried.
   */
  const attempt = async (a: AgreementUtxo): Promise<{ txHash?: string; rejected?: string; failed?: string }> => {
    const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
    let built;
    try {
      built = await asAgent.withdraw(a);
    } catch (e) {
      return { rejected: text(e) };
    }
    try {
      await built.sign();
      await built.submit();
      await waitForTx(provider, built.txHash, agent.address);
      return { txHash: built.txHash };
    } catch (e) {
      return { failed: text(e) };
    }
  };

  const showcase = process.argv.includes("--showcase");
  if (!process.argv.includes("--demo") && !showcase) return watch(asAgent, agent.key, attempt);

  // ------------------------------- demo story --------------------------------
  const record: Record_ = JSON.parse(readFileSync(OUT, "utf8"));
  const write = () => writeFileSync(OUT, JSON.stringify(record, null, 2) + "\n");
  const done = (name: string) => Boolean(record.transactions[name]);
  const save = (name: string, txHash: string) => {
    record.transactions[name] = txHash;
    write();
    log(`${name}: ${txHash}`);
  };
  const funderAddress = await funder.getChangeAddress();
  const step = async (name: string, built: BuiltTx, signers: MeshWallet[] = []) => {
    if (signers.length) await built.sign({ signers });
    else await built.sign();
    await built.submit();
    await waitForTx(provider, built.txHash, funderAddress);
    save(name, built.txHash);
    await sleep(20_000); // let the public indexer catch up before the next build
  };
  const settle = async (token: string, ok: (a: AgreementUtxo) => boolean) => {
    for (let i = 0; i < 60; i++) {
      const found = await asFunder.findAgreement(token);
      if (found && ok(found)) return found;
      await sleep(5_000);
    }
    throw new Error(`Agreement ${token} did not reach the expected state`);
  };

  record.agent = { ...record.agent, address: agent.address, keyHash: agent.key };
  write();
  const m1 = { w: funder, key: resolvePaymentKeyHash(funderAddress) };
  const m2 = await account(1);
  const m3 = await account(2);

  // Showcase: a long-lived agreement for the agent, left paused by the
  // committee, so the live panel shows an agent held by people.
  if (showcase) {
    if (!done("Showcase: open agreement for the agent")) {
      const now = Date.now();
      const a = await asFunder.open({
        funder: m1.key,
        executor: agent.key,
        members: [m1.key, m2.key, m3.key],
        threshold: 2,
        milestones: [
          { amount: 4n * ADA, unlockAt: now + 3 * DAY },
          { amount: 4n * ADA, unlockAt: now + 17 * DAY },
          { amount: 4n * ADA, unlockAt: now + 31 * DAY },
        ],
        expireAt: now + 90 * DAY,
      });
      record.demo = { ...record.demo, showcase: a.tokenName };
      write();
      await step("Showcase: open agreement for the agent", a.built);
    }
    const token = record.demo!.showcase;
    if (!done("Showcase: committee pauses the agent")) {
      const a = await settle(token, () => true);
      await step("Showcase: committee pauses the agent", await asFunder.setStatus(a, "Paused", [m1.key, m3.key]), [m1.w, m3.w]);
    }
    log(`Done. Recorded in ${OUT}`);
    return;
  }

  // 1. Fees for the agent: it signs and pays its own transactions.
  if (!done("Agent: fund fees")) {
    const builder = new TxBuilder({ network, provider });
    const built = await builder.build(
      [output({ address: agent.address, value: { lovelace: 10n * ADA }, label: "agent fees" })],
      { payer: funder },
    );
    await step("Agent: fund fees", built);
  }

  // 2. An agreement whose executor is the agent: three tranches a few minutes apart.
  if (!done("Agent: open agreement")) {
    const now = Date.now();
    const a = await asFunder.open({
      funder: m1.key,
      executor: agent.key,
      members: [m1.key, m2.key, m3.key],
      threshold: 2,
      milestones: [
        { amount: 3n * ADA, unlockAt: now + 4 * MIN },
        { amount: 3n * ADA, unlockAt: now + 9 * MIN },
        { amount: 3n * ADA, unlockAt: now + 14 * MIN },
      ],
      expireAt: now + 30 * DAY,
    });
    record.demo = { ...record.demo, agent: a.tokenName };
    write();
    await step("Agent: open agreement", a.built);
  }
  const token = record.demo!.agent;

  const collect = async (name: string, left: number) => {
    if (done(name)) return;
    const a = await settle(token, (x) => x.agreement.milestones.length === left && x.agreement.status === "Active");
    log(`Agent waiting for the tranche that unlocks at ${new Date(a.agreement.milestones[0].unlockAt).toISOString()}`);
    await waitUntil(provider, a.agreement.milestones[0].unlockAt + MIN);
    const r = await attempt(a);
    if (!r.txHash) throw new Error(`Agent could not collect: ${r.rejected ?? r.failed}`);
    save(name, r.txHash);
    await sleep(20_000);
  };

  // 3. The agent collects the first tranche on its own.
  await collect("Agent: collects milestone 1", 3);

  // 4. The committee pauses (2 of 3).
  if (!done("Agent: committee pauses")) {
    const a = await settle(token, (x) => x.agreement.milestones.length === 2);
    await step("Agent: committee pauses", await asFunder.setStatus(a, "Paused", [m1.key, m2.key]), [m1.w, m2.w]);
  }

  // 5. The next tranche unlocks; the agent tries anyway and the script says no.
  if (!done("Agent: committee resumes")) {
    if (!record.agent.blocked) {
      const a = await settle(token, (x) => x.agreement.status === "Paused");
      await waitUntil(provider, a.agreement.milestones[0].unlockAt + MIN);
      log("Tranche 2 is unlocked but the agreement is paused; the agent tries anyway…");
      const r = await attempt(a);
      if (r.txHash) throw new Error(`Unexpected: a paused agreement paid out (${r.txHash})`);
      if (!r.rejected) throw new Error(`The attempt did not reach the validator: ${r.failed}`);
      record.agent.blocked = r.rejected!.slice(0, 300);
      write();
      log(`Rejected by the validator, as expected: ${record.agent.blocked}`);
    }
    // 6. The committee resumes (a different 2 of 3).
    const a = await settle(token, (x) => x.agreement.status === "Paused");
    await step("Agent: committee resumes", await asFunder.setStatus(a, "Active", [m2.key, m3.key]), [m1.w, m2.w, m3.w]);
  }

  // 7. The agent collects the rest; the last withdrawal closes the agreement.
  await collect("Agent: collects milestone 2", 2);
  await collect("Agent: collects milestone 3 (closes)", 1);
  log(`Done. Recorded in ${OUT}`);
}

/** Watch mode: poll every agreement whose executor is the agent and collect what unlocks. */
async function watch(
  hitos: HitosContract,
  agentKey: string,
  attempt: (a: AgreementUtxo) => Promise<{ txHash?: string; rejected?: string; failed?: string }>,
) {
  const tried = new Map<string, string>(); // utxo ref → outcome, so each state is tried once
  log("Watching for unlocked milestones. Ctrl+C to stop.");
  for (;;) {
    const mine = (await hitos.listAgreements()).filter((a) => a.agreement.executor === agentKey);
    for (const a of mine) {
      const next = a.agreement.milestones[0];
      const ref = `${a.utxo.input.txHash}#${a.utxo.input.outputIndex}`;
      if (!next || next.unlockAt + MIN > Date.now() || tried.has(ref)) continue;
      log(`${a.tokenName.slice(0, 8)}… tranche of ${Number(next.amount) / 1e6} ADA is unlocked (${a.agreement.status})`);
      const r = await attempt(a);
      if (r.txHash) {
        tried.set(ref, r.txHash);
        log(`  collected: ${r.txHash}`);
      } else if (r.rejected) {
        tried.set(ref, "rejected");
        log(`  rejected by the validator: ${r.rejected}`);
      } else {
        // Not the validator: leave the state untried so the next round attempts it again.
        log(`  not delivered, will retry: ${r.failed}`);
      }
    }
    await sleep(20_000);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
