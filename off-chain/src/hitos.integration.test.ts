import { existsSync } from "node:fs";

import { config as loadDotenv } from "dotenv";
import { MeshWallet, resolvePaymentKeyHash, YaciProvider } from "@meshsdk/core";
import type { BuiltTx } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { hasBundledBlueprint } from "./contract.js";
import { AgreementUtxo, HitosContract } from "./hitos.js";
import { resolveNetwork, waitForTx, waitUntil } from "./node.js";
import { launchSettings, ProtocolSettings } from "./settings.js";

// End-to-end test of every Hitos branch on a local Yaci devnet: open, withdraw,
// dispute pause (withdraw rejected), protocol-wide brake through Settings
// (withdraw rejected), resume, withdraw, refund, and expire. Runs only when a
// devnet is up (INDEXER_URL) and the blueprint is bundled; otherwise it skips.

for (const path of ["../.env", ".env.local", ".env"]) {
  if (existsSync(path)) loadDotenv({ path, override: false });
}

const indexerUrl = (process.env.INDEXER_URL ?? "").trim();
const adminUrl = (process.env.YACI_ADMIN_URL ?? "http://localhost:10000").trim();
const canRun = indexerUrl !== "" && hasBundledBlueprint();

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ADA = 1_000_000n;

async function poll<T>(fn: () => Promise<T>, ok: (v: T) => boolean, tries = 60) {
  for (let i = 0; i < tries; i++) {
    const v = await fn();
    if (ok(v)) return v;
    await wait(1000);
  }
  throw new Error("timed out waiting for the devnet");
}

(canRun ? describe : describe.skip)("Hitos on a Yaci devnet", () => {
  it("runs every branch of an agreement", async () => {
    const provider = new YaciProvider(indexerUrl, adminUrl);

    // The faucet refuses concurrent requests (other integration tests run in
    // parallel), so retry a few times before giving up.
    const topup = async (address: string, ada: string) => {
      for (let i = 0; ; i++) {
        try {
          return await provider.addressTopup(address, ada);
        } catch (e) {
          if (i >= 20) throw e;
          await wait(3000);
        }
      }
    };

    // Five throwaway wallets funded by the devnet faucet (amounts in ADA).
    const newWallet = async () => {
      const brewed = MeshWallet.brew();
      const words = Array.isArray(brewed) ? brewed : String(brewed).split(" ");
      const wallet = new MeshWallet({
        networkId: 0,
        fetcher: provider,
        submitter: provider,
        key: { type: "mnemonic", words },
      });
      await wallet.init();
      const address = await wallet.getChangeAddress();
      await topup(address, "10"); // collateral
      await topup(address, "1000");
      await poll(() => provider.fetchAddressUTxOs(address), (u) => u.length >= 2);
      return { wallet, words, keyHash: resolvePaymentKeyHash(address) };
    };
    const funder = await newWallet();
    const executor = await newWallet();
    const [m1, m2, m3] = [await newWallet(), await newWallet(), await newWallet()];

    const network = await resolveNetwork(
      {
        network: "preview",
        networkId: 0,
        provider: { kind: "yaci", url: indexerUrl, adminUrl },
        mnemonic: funder.words,
      },
      provider,
    );

    // The Settings instance (owned by the funder's key), unpaused.
    const settingsInput = { provider, wallet: funder.wallet, network };
    const launch = await launchSettings({ ...settingsInput, applyDelay: 0 });
    await launch.built.sign();
    await launch.built.submit();
    await waitForTx(provider, launch.built.txHash);
    const settings = new ProtocolSettings({ ...settingsInput, deployment: launch.deployment });
    const setProtocolPaused = async (paused: boolean) => {
      const proposal = await settings.proposePaused(paused);
      await proposal.built.sign();
      await proposal.built.submit();
      await waitForTx(provider, proposal.built.txHash);
      await waitUntil(provider, proposal.applyAfter);
      const apply = await settings.apply();
      await apply.sign();
      await apply.submit();
      await waitForTx(provider, apply.txHash);
    };

    const as = (wallet: MeshWallet) =>
      new HitosContract({ provider, network, wallet, settings: settings.ref });
    const send = async (built: BuiltTx, signers: MeshWallet[] = []) => {
      if (signers.length > 0) await built.sign({ signers });
      else await built.sign();
      await built.submit();
      await waitForTx(provider, built.txHash);
    };

    const now = Date.now();
    const members = [m1.keyHash, m2.keyHash, m3.keyHash];
    const base = {
      funder: funder.keyHash,
      executor: executor.keyHash,
      members,
      threshold: 2,
    };

    // --- Agreement A: three milestones of 5 ADA -----------------------------
    const opened = await as(funder.wallet).open({
      ...base,
      milestones: [
        { amount: 5n * ADA, unlockAt: now - 60_000 },
        { amount: 5n * ADA, unlockAt: now + 30_000 },
        { amount: 5n * ADA, unlockAt: now + 40_000 },
      ],
      expireAt: now + 2 * 3_600_000,
    });
    await send(opened.built);
    const find = async (): Promise<AgreementUtxo> =>
      (await as(funder.wallet).findAgreement(opened.tokenName))!;
    expect((await find()).agreement.milestones).toHaveLength(3);

    // Milestone 1 is already unlocked: the executor withdraws it.
    await send(await as(executor.wallet).withdraw(await find()));
    expect((await find()).agreement.milestones).toHaveLength(2);

    // Before milestone 2 unlocks, the executor cannot withdraw it.
    await expect(as(executor.wallet).withdraw(await find())).rejects.toThrow(
      /not unlocked yet/,
    );

    // Dispute: two members pause the agreement; withdrawing is rejected.
    await send(await as(m1.wallet).setStatus(await find(), "Paused", [m1.keyHash, m2.keyHash]), [
      m1.wallet,
      m2.wallet,
    ]);
    expect((await find()).agreement.status).toBe("Paused");
    await waitUntil(provider, now + 31_000);
    await expect(as(executor.wallet).withdraw(await find())).rejects.toThrow();

    // One member alone cannot resume it.
    await expect(
      as(m3.wallet).setStatus(await find(), "Active", [m3.keyHash]),
    ).rejects.toThrow();

    // Two members resume it.
    await send(await as(m2.wallet).setStatus(await find(), "Active", [m2.keyHash, m3.keyHash]), [
      m2.wallet,
      m3.wallet,
    ]);

    // Protocol-wide brake: while Settings is paused, nobody withdraws.
    await setProtocolPaused(true);
    await expect(as(executor.wallet).withdraw(await find())).rejects.toThrow();
    await setProtocolPaused(false);

    // Milestone 2 now goes through.
    await send(await as(executor.wallet).withdraw(await find()));
    expect((await find()).agreement.milestones).toHaveLength(1);

    // A new dispute ends in a refund of the last milestone to the funder.
    await send(await as(m1.wallet).setStatus(await find(), "Paused", [m1.keyHash, m3.keyHash]), [
      m1.wallet,
      m3.wallet,
    ]);
    await send(await as(m1.wallet).refund(await find(), [m1.keyHash, m3.keyHash]), [
      m1.wallet,
      m3.wallet,
    ]);
    expect(await as(funder.wallet).findAgreement(opened.tokenName)).toBeUndefined();

    // --- Agreement B: nobody acts, the funder recovers it after expiry ------
    const start = Date.now();
    const b = await as(funder.wallet).open(
      {
        ...base,
        milestones: [{ amount: 5n * ADA, unlockAt: start + 5_000 }],
        expireAt: start + 15_000,
      },
      // A seconds-long agreement, so the expiry can be exercised in a test run.
      { minExpiryGapMs: 0 },
    );
    await send(b.built);
    const agreementB = (await as(funder.wallet).findAgreement(b.tokenName))!;
    await expect(as(funder.wallet).expire(agreementB)).rejects.toThrow(/not expired yet/);
    await waitUntil(provider, start + 16_000);
    // Past the expiry the executor is refused: only the funder acts now.
    await expect(as(executor.wallet).withdraw(agreementB)).rejects.toThrow(/expired/);
    await send(await as(funder.wallet).expire(agreementB));
    expect(await as(funder.wallet).findAgreement(b.tokenName)).toBeUndefined();

    // --- Agreement C: approval mode -----------------------------------------
    // Both milestones already unlocked; dates must be strictly ascending.
    const cStart = Date.now();
    const c = await as(funder.wallet).open({
      ...base,
      milestones: [
        { amount: 5n * ADA, unlockAt: cStart - 60_000 },
        { amount: 5n * ADA, unlockAt: cStart - 30_000 },
      ],
      expireAt: cStart + 3_600_000,
      requireApproval: true,
    });
    await send(c.built);
    const findC = async (): Promise<AgreementUtxo> =>
      (await as(funder.wallet).findAgreement(c.tokenName))!;
    expect((await findC()).agreement.requireApproval).toBe(true);

    // Unlocked but not approved: the executor cannot withdraw.
    await expect(as(executor.wallet).withdraw(await findC())).rejects.toThrow(/needs an approval/);
    // One member alone cannot approve.
    await expect(as(m1.wallet).approve(await findC(), [m1.keyHash])).rejects.toThrow();

    // Two members approve milestone 1; the executor withdraws it and the flag resets.
    await send(await as(m1.wallet).approve(await findC(), [m1.keyHash, m2.keyHash]), [m1.wallet, m2.wallet]);
    expect((await findC()).agreement.nextApproved).toBe(true);
    await send(await as(executor.wallet).withdraw(await findC()));
    expect((await findC()).agreement.nextApproved).toBe(false);

    // The funder approves milestone 2 alone; the last withdrawal closes it.
    await send(await as(funder.wallet).approve(await findC(), [funder.keyHash]));
    await send(await as(executor.wallet).withdraw(await findC()));
    expect(await as(funder.wallet).findAgreement(c.tokenName)).toBeUndefined();
  }, 900_000);
});
