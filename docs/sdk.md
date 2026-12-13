# Hitos SDK

Add milestone payments with a committee brake to your own platform, without deploying a contract or building transactions from scratch. A DAO tool, a grants portal, a payroll app or an agent marketplace imports the SDK, points it at the live deployment and calls one method per action. Users stay on your platform; Hitos is the rail underneath.

[README](../README.md) · [Live app](https://hitos-ten.vercel.app) · [Source](../off-chain/src/sdk.ts)

## What you get

| | |
|---|---|
| The live deployment, preconfigured | `PREPROD` holds the Settings instance, the script address and the thread-token policy. `connectHitos` checks at start-up that the bundled validator derives exactly that address. |
| One method per action | `open` (with optional `requireApproval`), `withdraw`, `approve`, `setStatus` (pause and resume), `refund`, `expire`, `listAgreements`, `findAgreement`, `fromPartial` for co-signing |
| Unsigned transactions | Every method returns a transaction you sign where you want: a browser wallet, a backend key, or several committee members in turn |
| Any wallet | A CIP-30 API from Lace or Eternl, or a `MeshWallet` on a server, as the executor agent uses |
| Any preprod provider | One key: Demeter, Koios or a Blockfrost project ID; the SDK picks the provider from its shape |

## Install

The SDK is the off-chain package of this repository. Until it is published to npm, install it from a clone:

```bash
git clone https://github.com/dexalien/hitos && cd hitos/off-chain
npm install && npm run build
# in your project
npm install /path/to/hitos/off-chain
```

## Use

```ts
import { connectHitos } from "hitos-off-chain";

// In a browser: the CIP-30 API of the user's wallet.
const wallet = await window.cardano.lace.enable();
const hitos = connectHitos({ providerKey: "<Demeter or Koios key>", wallet });

// 1 · The funder locks a budget in dated milestones.
const { built, tokenName } = await hitos.open({
  funder: funderKeyHash,
  executor: executorKeyHash,
  members: [memberA, memberB, memberC], // payment key hashes
  threshold: 2,
  milestones: [
    { amount: 4_000_000n, unlockAt: Date.parse("2027-01-15") },
    { amount: 4_000_000n, unlockAt: Date.parse("2027-02-15") },
  ],
  expireAt: Date.parse("2027-04-01"),
});
await built.sign({ signers: [wallet] });
await built.submit();

// 2 · The executor claims each milestone once its date passes.
const agreement = await hitos.findAgreement(tokenName);
const claim = await hitos.withdraw(agreement!);

// In approval mode (open with requireApproval: true), the funder approves each
// milestone first, alone; the committee can approve it too, with its threshold.
// const ok = await hitos.approve(agreement!, [funderKeyHash]);

// 3 · The committee pauses: one member signs and passes the text on…
const pause = await hitos.setStatus(agreement!, "Paused", [memberA, memberB]);
await pause.sign({ signers: [walletA] });
const partial = pause.partialTx;
// …and the second member adds a signature and submits.
const cosign = await hitos.fromPartial(partial);
await cosign.sign({ signers: [walletB] });
await cosign.submit();
```

The last milestone must be at least 2.5 ADA (`MIN_LAST_MILESTONE`): while it waits, the agreement output holds only that amount and has to cover the network's minimum for an output with a token and a datum. `open` checks it before touching the wallet, along with the rest of the opening rules: every milestone at least 1.5 ADA (`MIN_MILESTONE`), 0.15 ADA more on the last one for each committee member past the third (`MIN_PER_EXTRA_MEMBER`), and at least an hour between the last milestone and the expiry, because withdrawals close at the expiry. Pass `open(agreement, { minExpiryGapMs })` to change that gap.

[`sdk-example.ts`](../off-chain/src/sdk-example.ts) runs this guide on preprod with real transactions: open in approval mode, approve, withdraw, a co-signed pause and a refund of everything left. Its transactions are recorded under `sdk` in [`preprod-v5.json`](../deployments/preprod-v5.json).

To run on another deployment, mainnet included, pass your own: `connectHitos({ providerKey, wallet, deployment: { network: "mainnet", settings, hitos } })`. The provider key then resolves to that network, and the SDK checks at start-up that the bundled validator derives the deployment's address.

The exact signatures and return types are in [`hitos.ts`](../off-chain/src/hitos.ts); the web app's panel and the executor agent ([`agent.ts`](../off-chain/src/agent.ts)) are two complete integrations built on the same calls.

## What is next

| Next | Why |
|---|---|
| Publish to npm as a scoped package | `npm install` instead of a clone |
| The agreements panel as React components | drop the same panel the web app uses into another product |
| A mainnet preset next to `PREPROD` | after the audit; any deployment can already be passed in |
