// Deploy the current validator (v5: an agreement holds exactly what is owed)
// on preprod, next to the earlier deployments, and record it in
// ../deployments/preprod-v5.json.
//
//   npx tsx src/deploy-v5-preprod.ts          record the v5 address (reuses Settings)
//   npx tsx src/deploy-v5-preprod.ts --demo   also run every action: approve, withdraw,
//                                             a co-signed pause, resume, refund, expire
//
// Same configuration as deploy-preprod.ts. The Settings instance is reused, so
// the protocol brake covers every deployment.

import { existsSync, readFileSync, writeFileSync } from "node:fs";

import { MeshWallet, resolvePaymentKeyHash, type BuiltTx } from "@meshsdk/core";

import { HitosContract, type AgreementUtxo } from "./hitos.js";
import { createWalletFromEnv, loadDeployment, loadEnv, resolveNetwork, waitForTx, waitUntil } from "./node.js";
import { ProtocolSettings } from "./settings.js";

const OUT = "../deployments/preprod-v5.json";
const MIN = 60_000;
const DAY = 86_400_000;
const ADA = 1_000_000n;

type Record_ = {
  network: string;
  settings: { policyId: string; tokenName: string; address: string } | null;
  hitos: { scriptHash: string; address: string; policyId: string } | null;
  transactions: Record<string, string>;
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

  const deployment = loadDeployment();
  if (!deployment) throw new Error("No Settings deployment found: run deploy-preprod.ts first");
  const settings = new ProtocolSettings({ provider, wallet, network, deployment });
  const hitos = new HitosContract({ provider, network, wallet, settings: settings.ref });

  const record = read();
  record.settings = settings.ref;
  record.hitos = { scriptHash: hitos.policyId, address: hitos.address, policyId: hitos.policyId };
  write(record);
  console.log(`Hitos v5 address ${hitos.address}`);
  if (!process.argv.includes("--demo")) return;

  const step = async (name: string, built: BuiltTx, signers: MeshWallet[] = []) => {
    if (signers.length) await built.sign({ signers });
    else await built.sign();
    await built.submit();
    await waitForTx(provider, built.txHash, address);
    record.transactions[name] = built.txHash;
    write(record);
    console.log(`  ${name}: ${built.txHash}`);
    await new Promise((r) => setTimeout(r, 20_000));
  };
  const done = (name: string) => Boolean(record.transactions[name]);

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

  const settle = async (token: string, ok: (a: AgreementUtxo) => boolean) => {
    for (let i = 0; i < 60; i++) {
      const found = await hitos.findAgreement(token);
      if (found && ok(found)) return found;
      await new Promise((r) => setTimeout(r, 5_000));
    }
    throw new Error(`Agreement ${token} did not reach the expected state`);
  };

  // Approval mode: open → approve (2 of 3) → withdraw, with the payout tagged.
  // A second agreement is paused with a co-signature and refunded in full.
  if (!done("Open in approval mode")) {
    const now = Date.now();
    const a = await hitos.open({
      funder: m1.key,
      executor: m1.key,
      members: [m1.key, m2.key, m3.key],
      threshold: 2,
      milestones: [
        { amount: 3n * ADA, unlockAt: now + 4 * MIN },
        { amount: 3n * ADA, unlockAt: now + 30 * DAY },
      ],
      expireAt: now + 60 * DAY,
      requireApproval: true,
    });
    record.demo = { ...record.demo, approval: a.tokenName };
    write(record);
    await step("Open in approval mode", a.built);
  }
  const token = record.demo!.approval;

  if (!done("Approve milestone 1 (2 of 3)")) {
    const a = await settle(token, () => true);
    await step("Approve milestone 1 (2 of 3)", await hitos.approve(a, [m2.key, m3.key]), [m1.w, m2.w, m3.w]);
  }
  if (!done("Withdraw approved milestone 1")) {
    const a = await settle(token, (x) => x.agreement.nextApproved === true);
    console.log("Waiting for the first milestone to unlock…");
    await waitUntil(provider, a.agreement.milestones[0].unlockAt + MIN);
    await step("Withdraw approved milestone 1", await hitos.withdraw(a));
  }
  if (!done("Open (refunded)")) {
    const now = Date.now();
    const b = await hitos.open({
      funder: m1.key,
      executor: m1.key,
      members: [m1.key, m2.key, m3.key],
      threshold: 2,
      milestones: [{ amount: 3n * ADA, unlockAt: now + 30 * DAY }],
      expireAt: now + 60 * DAY,
    });
    record.demo = { ...record.demo, refunded: b.tokenName };
    write(record);
    await step("Open (refunded)", b.built);
  }
  const tokenB = record.demo!.refunded;
  if (!done("Pause (co-signed)")) {
    const b = await settle(tokenB, () => true);
    const pause = await hitos.setStatus(b, "Paused", [m1.key, m2.key]);
    await pause.sign({ signers: [m1.w] });
    const cosign = await hitos.fromPartial(pause.partialTx);
    await step("Pause (co-signed)", cosign, [m2.w]);
  }
  if (!done("Resume (a different 2 of 3)")) {
    const b = await settle(tokenB, (x) => x.agreement.status === "Paused");
    await step("Resume (a different 2 of 3)", await hitos.setStatus(b, "Active", [m2.key, m3.key]), [m1.w, m2.w, m3.w]);
  }
  if (!done("Pause again (2 of 3)")) {
    const b = await settle(tokenB, (x) => x.agreement.status === "Active");
    await step("Pause again (2 of 3)", await hitos.setStatus(b, "Paused", [m1.key, m3.key]), [m1.w, m3.w]);
  }
  if (!done("Refund, whole value (2 of 3)")) {
    const b = await settle(tokenB, (x) => x.agreement.status === "Paused");
    await step("Refund, whole value (2 of 3)", await hitos.refund(b, [m2.key, m3.key]), [m1.w, m2.w, m3.w]);
  }
  // A third agreement nobody acts on: the funder recovers it after the expiry.
  if (!done("Open (expiring)")) {
    const now = Date.now();
    const c = await hitos.open(
      {
        funder: m1.key,
        executor: m2.key,
        members: [m1.key, m2.key, m3.key],
        threshold: 2,
        milestones: [{ amount: 3n * ADA, unlockAt: now + 2 * MIN }],
        expireAt: now + 6 * MIN,
      },
      // Minutes instead of weeks, so the expiry fits in one run.
      { minExpiryGapMs: 0 },
    );
    record.demo = { ...record.demo, expired: c.tokenName };
    write(record);
    await step("Open (expiring)", c.built);
  }
  if (!done("Expire (funder)")) {
    const c = await settle(record.demo!.expired, () => true);
    console.log("Waiting for the expiry…");
    await waitUntil(provider, c.agreement.expireAt + MIN);
    await step("Expire (funder)", await hitos.expire(c));
  }
  console.log(`Done. Recorded in ${OUT}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
