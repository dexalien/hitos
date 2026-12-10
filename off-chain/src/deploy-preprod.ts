// Deploy Hitos to preprod and record every identifier in ../deployments/preprod.json.
//
//   npx tsx src/deploy-preprod.ts          launch Settings (once) and record the addresses
//   npx tsx src/deploy-preprod.ts --demo   also run one agreement through its lifecycle
//
// Needs MNEMONIC (a funded preprod test wallet) and DEMETER_API_KEY in
// off-chain/.env.local, plus CARDANO_NETWORK=preprod in the shared ../.env.
// The committee of the demo agreement uses accounts 0, 1 and 2 of that same
// mnemonic, so one person can produce every signature.

import { existsSync, readFileSync, writeFileSync } from "node:fs";

import { MeshWallet, resolvePaymentKeyHash, type BuiltTx } from "@meshsdk/core";

import { HitosContract, type AgreementUtxo } from "./hitos.js";
import {
  createWalletFromEnv,
  DEPLOYMENT_FILE,
  loadDeployment,
  loadEnv,
  resolveNetwork,
  saveDeployment,
  waitForTx,
  waitUntil,
} from "./node.js";
import { launchSettings, ProtocolSettings } from "./settings.js";

const OUT = "../deployments/preprod.json";
const MIN = 60_000;
const DAY = 86_400_000;
const ADA = 1_000_000n;

type Record_ = {
  network: string;
  settings: { policyId: string; tokenName: string; address: string } | null;
  hitos: { scriptHash: string; address: string; policyId: string } | null;
  transactions: Record<string, string>;
  /** Thread-token names of the demo agreements. */
  demo?: Record<string, string>;
};

const read = (): Record_ =>
  existsSync(OUT)
    ? (JSON.parse(readFileSync(OUT, "utf8")) as Record_)
    : { network: "preprod", settings: null, hitos: null, transactions: {} };

const write = (r: Record_) => writeFileSync(OUT, JSON.stringify(r, null, 2) + "\n");

async function main() {
  const env = loadEnv();
  if (!env.ok) throw new Error(`Missing configuration: ${env.missing.join(", ")}`);
  if (env.env.network !== "preprod") throw new Error("Set CARDANO_NETWORK=preprod in ../.env");

  const { wallet, provider } = await createWalletFromEnv(env.env);
  const network = await resolveNetwork(env.env, provider);
  const address = await wallet.getChangeAddress();
  console.log(`Wallet ${address}`);

  const record = read();
  const step = async (name: string, built: BuiltTx, signers: MeshWallet[] = []) => {
    if (signers.length) await built.sign({ signers });
    else await built.sign();
    await built.submit();
    await waitForTx(provider, built.txHash, address);
    record.transactions[name] = built.txHash;
    write(record);
    console.log(`  ${name}: ${built.txHash}`);
    // Public indexers can briefly list the wallet with no UTxOs right after a
    // transaction; give them time before the next build.
    await new Promise((r) => setTimeout(r, 20_000));
  };

  // 1. Settings: launched once, then reused from settings.json.
  let deployment = loadDeployment();
  if (!deployment) {
    const launch = await launchSettings({ provider, wallet, network, applyDelay: 0 });
    deployment = launch.deployment;
    await step("Settings launch", launch.built);
    saveDeployment(deployment);
    console.log(`Settings saved to ${DEPLOYMENT_FILE}`);
  }
  const settings = new ProtocolSettings({ provider, wallet, network, deployment });
  const hitos = new HitosContract({ provider, network, wallet, settings: settings.ref });

  record.settings = settings.ref;
  record.hitos = { scriptHash: hitos.policyId, address: hitos.address, policyId: hitos.policyId };
  write(record);
  console.log(`Hitos address ${hitos.address}`);
  console.log(`Thread-token policy ${hitos.policyId}`);

  if (!process.argv.includes("--demo")) return;
  if (record.transactions["Refund (2 of 3)"]) {
    console.log("Demo already recorded; nothing to do.");
    return;
  }

  // 2. Demo: open → withdraw → pause (2/3) → resume (2/3); a second one is refunded.
  // Each step is recorded, so a rerun continues where the last one stopped.
  const account = async (i: number) => {
    const w = new MeshWallet({
      networkId: 0,
      fetcher: provider,
      submitter: provider,
      key: { type: "mnemonic", words: env.env.mnemonic },
      accountIndex: i,
    });
    await w.init();
    return { w, key: resolvePaymentKeyHash(await w.getChangeAddress()) };
  };
  const m1 = { w: wallet, key: resolvePaymentKeyHash(address) };
  const m2 = await account(1);
  const m3 = await account(2);
  const members = [m1.key, m2.key, m3.key];
  const done = (name: string) => Boolean(record.transactions[name]);

  // A public indexer can lag behind the wallet's address: wait until the
  // script address shows the agreement in the expected state.
  const settle = async (token: string, ok: (a: AgreementUtxo) => boolean) => {
    for (let i = 0; i < 60; i++) {
      const found = await hitos.findAgreement(token);
      if (found && ok(found)) return found;
      await new Promise((r) => setTimeout(r, 5_000));
    }
    throw new Error(`Agreement ${token} did not reach the expected state`);
  };
  const tokenOf = (txName: string) => record.demo?.[txName];
  const remember = (txName: string, token: string) => {
    record.demo = { ...record.demo, [txName]: token };
    write(record);
  };

  const now = Date.now();
  if (!done("Open agreement")) {
    const firstUnlock = now + 3 * MIN;
    const a = await hitos.open({
      funder: m1.key,
      executor: m1.key,
      members,
      threshold: 2,
      milestones: [
        { amount: 5n * ADA, unlockAt: firstUnlock },
        { amount: 5n * ADA, unlockAt: now + 30 * DAY },
      ],
      expireAt: now + 60 * DAY,
    });
    remember("a", a.tokenName);
    await step("Open agreement", a.built);
  }
  let tokenA = tokenOf("a");
  if (!tokenA) {
    // Recorded before tokens were kept: the demo agreement is the one with one milestone left.
    const mine = (await hitos.listAgreements()).filter(
      (x) => x.agreement.funder === m1.key && x.agreement.milestones.length === 1,
    );
    if (mine.length !== 1) throw new Error("Cannot tell which agreement is the demo one");
    tokenA = mine[0].tokenName;
    remember("a", tokenA);
  }

  if (!done("Withdraw milestone 1")) {
    const a = await settle(tokenA, () => true);
    console.log("Waiting for the first milestone to unlock…");
    await waitUntil(provider, a.agreement.milestones[0].unlockAt + MIN);
    await step("Withdraw milestone 1", await hitos.withdraw(a));
  }
  if (!done("Pause (2 of 3)")) {
    const a = await settle(tokenA, (x) => x.agreement.milestones.length === 1);
    await step("Pause (2 of 3)", await hitos.setStatus(a, "Paused", [m1.key, m2.key]), [m1.w, m2.w]);
  }
  if (!done("Resume (2 of 3)")) {
    const a = await settle(tokenA, (x) => x.agreement.status === "Paused");
    await step("Resume (2 of 3)", await hitos.setStatus(a, "Active", [m2.key, m3.key]), [m1.w, m2.w, m3.w]);
  }

  if (!done("Open agreement (refunded)")) {
    const b = await hitos.open({
      funder: m1.key,
      executor: m1.key,
      members,
      threshold: 2,
      milestones: [{ amount: 5n * ADA, unlockAt: now + 30 * DAY }],
      expireAt: now + 60 * DAY,
    });
    remember("b", b.tokenName);
    await step("Open agreement (refunded)", b.built);
  }
  const tokenB = tokenOf("b")!;
  if (!done("Pause before refund")) {
    const b = await settle(tokenB, () => true);
    await step("Pause before refund", await hitos.setStatus(b, "Paused", [m1.key, m3.key]), [m1.w, m3.w]);
  }
  const b = await settle(tokenB, (x) => x.agreement.status === "Paused");
  await step("Refund (2 of 3)", await hitos.refund(b, [m1.key, m3.key]), [m1.w, m3.w]);

  console.log(`Done. Recorded in ${OUT}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
