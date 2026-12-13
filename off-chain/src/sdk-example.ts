// The SDK guide (docs/sdk.md) as a runnable script, on the live preprod
// deployment: everything goes through connectHitos and providerFromKey, the
// way a platform would integrate Hitos.
//
//   npx tsx src/sdk-example.ts
//
// One agreement in approval mode: open → the funder approves → the executor
// withdraws → the committee pauses with a co-signature (one member signs, a
// second one adds a signature from the partial transaction) → the committee
// refunds what is left to the funder, which closes the agreement.
// Needs MNEMONIC and DEMETER_API_KEY in off-chain/.env.local; accounts 0, 1
// and 2 of the mnemonic play every role. Each transaction is recorded in
// ../deployments/preprod-v5.json under "sdk".

import { existsSync, readFileSync, writeFileSync } from "node:fs";

import { MeshWallet, resolvePaymentKeyHash, type BuiltTx } from "@meshsdk/core";

import { loadEnv, waitForTx, waitUntil, type ChainProvider } from "./node.js";
import { connectHitos, providerFromKey } from "./sdk.js";

const OUT = "../deployments/preprod-v5.json";
const ADA = 1_000_000n;
const MIN = 60_000;

async function main() {
  const env = loadEnv();
  if (!env.ok) throw new Error(`Missing configuration: ${env.missing.join(", ")}`);
  const key = (process.env.DEMETER_API_KEY ?? "").trim();

  // 1 · One provider from the pasted key, shared by the wallets and the SDK.
  const provider = providerFromKey(key);
  // The node helpers that wait for inclusion take the wider node provider type.
  const chain = provider as unknown as ChainProvider;
  const account = async (accountIndex: number) => {
    const wallet = new MeshWallet({
      networkId: 0,
      fetcher: provider,
      submitter: provider,
      key: { type: "mnemonic", words: env.env.mnemonic },
      accountIndex,
    });
    await wallet.init();
    return { wallet, keyHash: resolvePaymentKeyHash(await wallet.getChangeAddress()) };
  };
  const a = await account(0);
  const b = await account(1);
  const c = await account(2);
  const hitos = connectHitos({ wallet: a.wallet, provider });
  console.log(`SDK on ${hitos.address}`);

  const record = JSON.parse(readFileSync(OUT, "utf8"));
  record.sdk = {};
  const step = async (name: string, built: BuiltTx, signers?: MeshWallet[]) => {
    await built.sign(signers ? { signers } : undefined);
    await built.submit();
    await waitForTx(chain, built.txHash, await a.wallet.getChangeAddress());
    record.sdk[name] = built.txHash;
    writeFileSync(OUT, JSON.stringify(record, null, 2) + "\n");
    console.log(`  ${name}: ${built.txHash}`);
    await new Promise((r) => setTimeout(r, 20_000));
  };
  const settle = async (token: string, ok: (x: Awaited<ReturnType<typeof hitos.findAgreement>>) => boolean) => {
    for (let i = 0; i < 60; i++) {
      const found = await hitos.findAgreement(token);
      if (found && ok(found)) return found;
      await new Promise((r) => setTimeout(r, 5_000));
    }
    throw new Error("The agreement did not reach the expected state");
  };

  // 2 · Open, in approval mode.
  const now = Date.now();
  const { built, tokenName } = await hitos.open({
    funder: a.keyHash,
    executor: a.keyHash,
    members: [a.keyHash, b.keyHash, c.keyHash],
    threshold: 2,
    milestones: [
      { amount: 3n * ADA, unlockAt: now + 3 * MIN },
      { amount: 3n * ADA, unlockAt: now + 30 * 24 * 60 * MIN },
    ],
    expireAt: now + 60 * 24 * 60 * MIN,
    requireApproval: true,
  });
  record.sdk.token = tokenName;
  await step("Open in approval mode", built);

  // 3 · The funder approves the first milestone, alone.
  let agreement = await settle(tokenName, () => true);
  await step("Approve (funder)", await hitos.approve(agreement, [a.keyHash]));

  // 4 · The executor withdraws it once its date passes.
  agreement = await settle(tokenName, (x) => x!.agreement.nextApproved === true);
  console.log("Waiting for the first milestone to unlock…");
  await waitUntil(chain, agreement.agreement.milestones[0].unlockAt + MIN);
  await step("Withdraw", await hitos.withdraw(agreement));

  // 5 · The committee pauses: member A signs and passes the partial transaction on…
  agreement = await settle(tokenName, (x) => x!.agreement.milestones.length === 1);
  const pause = await hitos.setStatus(agreement, "Paused", [a.keyHash, b.keyHash]);
  await pause.sign({ signers: [a.wallet] });
  // …member B rebuilds it from that text, adds a signature and submits.
  const cosign = await hitos.fromPartial(pause.partialTx);
  await step("Pause (co-signed)", cosign, [b.wallet]);

  // 6 · Two members refund what is left to the funder; the token is burned.
  agreement = await settle(tokenName, (x) => x!.agreement.status === "Paused");
  await step("Refund (2 of 3)", await hitos.refund(agreement, [b.keyHash, c.keyHash]), [a.wallet, b.wallet, c.wallet]);

  console.log(`Done. Recorded in ${OUT} under "sdk".`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
