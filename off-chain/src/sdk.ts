// Plug-and-play entry for platforms that want milestone payments without
// deploying anything: point it at the live Hitos deployment, hand it a wallet
// and a provider key, and every action is one call away.
//
//   import { connectHitos } from "hitos-off-chain";
//
//   const hitos = connectHitos({ providerKey: "<Koios or Demeter key>", wallet });
//   const { built, tokenName } = await hitos.open({ ... });
//   await built.sign({ signers: [wallet] }); await built.submit();
//
// The wallet can be a CIP-30 API from a browser extension (Lace, Eternl) or a
// MeshWallet on a backend, which is how the executor agent runs.

import { BlockfrostProvider, KoiosProvider, type TxWallet } from "@meshsdk/core";

import type { GiftCardProvider, SettingsRef } from "./contract.js";
import { HitosContract } from "./hitos.js";

export type HitosDeployment = {
  network: "preprod";
  /** The ContractsLibrary Settings instance whose `pause_protocol` brakes every withdrawal. */
  settings: SettingsRef;
  /** The Hitos validator with those Settings applied. */
  hitos: { scriptHash: string; address: string; policyId: string };
};

/** The live deployment on preprod, the same one the web app and the agent use. */
export const PREPROD: HitosDeployment = {
  network: "preprod",
  settings: {
    policyId: "666529fc2cafa890f3cf0aca9e7809f2837f8d12a62d46d7f5d1c9b9",
    tokenName: "73657474696e6773",
    address: "addr_test1wpnx220u9jh63y8neu9v48ncp8egxludz2nz63kh7hgunwghezvel",
  },
  // v3, the current deployment. The earlier ones (v1 c2167651…, v2 a7d595b4…)
  // are rebuilt by HitosContract, so their agreements are listed and acted on too.
  hitos: {
    scriptHash: "b1003d620e56522440bae6df87a73e74941d96a67950511edb409531",
    address: "addr_test1wzcsq0tzpet9yfzqhtndlpa88e6fg8vk5eu4q5g7mdqf2vggy5ae7",
    policyId: "b1003d620e56522440bae6df87a73e74941d96a67950511edb409531",
  },
};

/**
 * A preprod provider from one pasted key, so integrators need no provider code:
 * - a Demeter Blockfrost-port key (`blockfrost…` or `dmtr_…`) goes to Demeter's endpoint;
 * - a Blockfrost project ID carries its network as a prefix (`preprod…`);
 * - a full https URL is used as a Blockfrost-compatible endpoint;
 * - anything else is a Koios token.
 */
export function providerFromKey(key: string): GiftCardProvider {
  const k = key.trim();
  if (k.startsWith("blockfrost") || k.startsWith("dmtr_")) {
    return new BlockfrostProvider(`https://${k}.cardano-preprod.blockfrost-m1.demeter.run/api/v0`);
  }
  if (k.startsWith("preprod")) return new BlockfrostProvider(k);
  if (k.startsWith("https://")) return new BlockfrostProvider(k.replace(/\/$/, ""));
  // No key: public Koios. An empty token would send a bare "Bearer" header,
  // which Koios refuses (403) and Mesh reports as an empty address.
  return k ? new KoiosProvider("preprod", k) : new KoiosProvider("preprod");
}

export type ConnectHitosInput = {
  /** The wallet that pays fees and signs: a CIP-30 API or a MeshWallet. */
  wallet: TxWallet;
  /** Either a provider key (see `providerFromKey`) or a provider you built. */
  providerKey?: string;
  provider?: GiftCardProvider;
  /** Defaults to the live preprod deployment. */
  deployment?: HitosDeployment;
};

/**
 * A ready `HitosContract` on the live deployment. Every method returns an
 * unsigned transaction: the platform decides who signs and when, so the
 * committee flow (one member signs, another co-signs) works unchanged.
 */
export function connectHitos(input: ConnectHitosInput): HitosContract {
  const deployment = input.deployment ?? PREPROD;
  const provider = input.provider ?? (input.providerKey !== undefined ? providerFromKey(input.providerKey) : undefined);
  if (!provider) throw new Error("connectHitos needs a providerKey or a provider");
  const contract = new HitosContract({
    provider,
    network: deployment.network,
    wallet: input.wallet,
    settings: deployment.settings,
  });
  if (contract.address !== deployment.hitos.address) {
    throw new Error(
      `This build of the validator derives ${contract.address}, not the deployment's ${deployment.hitos.address}`,
    );
  }
  return contract;
}
