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
  network: "preprod" | "mainnet";
  /** The ContractsLibrary Settings instance whose `pause_protocol` brakes every withdrawal. */
  settings: SettingsRef;
  /** The Hitos validator with those Settings applied. */
  hitos: { scriptHash: string; address: string; policyId: string };
};

/** The live deployment on preprod, the same one the web app and the agent use. */
export const PREPROD: HitosDeployment = {
  network: "preprod" as const,
  settings: {
    policyId: "666529fc2cafa890f3cf0aca9e7809f2837f8d12a62d46d7f5d1c9b9",
    tokenName: "73657474696e6773",
    address: "addr_test1wpnx220u9jh63y8neu9v48ncp8egxludz2nz63kh7hgunwghezvel",
  },
  // v5, the current deployment. The earlier ones (v1 c2167651…, v2 a7d595b4…,
  // v3 b1003d62…, v4 b4e45251…) are rebuilt by HitosContract, so their
  // agreements are listed and acted on too.
  hitos: {
    scriptHash: "4c3c21dc846e5a6421f8abfb278f8a406414730eecb018e1b8221956",
    address: "addr_test1wpxrcgwus3h95epplz4lkfu03fqxg9rnpmktqx8phq3pj4sueqmap",
    policyId: "4c3c21dc846e5a6421f8abfb278f8a406414730eecb018e1b8221956",
  },
};

/**
 * A provider from one pasted key, so integrators need no provider code
 * (preprod by default, or mainnet):
 * - a Demeter Blockfrost-port key (`blockfrost…` or `dmtr_…`) goes to Demeter's endpoint;
 * - a Blockfrost project ID carries its network as a prefix (`preprod…`);
 * - a full https URL is used as a Blockfrost-compatible endpoint;
 * - anything else is a Koios token.
 */
export function providerFromKey(key: string, network: "preprod" | "mainnet" = "preprod"): GiftCardProvider {
  const k = key.trim();
  if (k.startsWith("blockfrost") || k.startsWith("dmtr_")) {
    return new BlockfrostProvider(`https://${k}.cardano-${network}.blockfrost-m1.demeter.run/api/v0`);
  }
  if (k.startsWith("preprod") || k.startsWith("mainnet")) return new BlockfrostProvider(k);
  if (k.startsWith("https://")) return new BlockfrostProvider(k.replace(/\/$/, ""));
  // No key: public Koios. An empty token would send a bare "Bearer" header,
  // which Koios refuses (403) and Mesh reports as an empty address.
  const koios = network === "mainnet" ? "api" : "preprod";
  return k ? new KoiosProvider(koios, k) : new KoiosProvider(koios);
}

export type ConnectHitosInput = {
  /** The wallet that pays fees and signs: a CIP-30 API or a MeshWallet. */
  wallet: TxWallet;
  /** Either a provider key (see `providerFromKey`) or a provider you built. */
  providerKey?: string;
  provider?: GiftCardProvider;
  /**
   * Defaults to the live preprod deployment. Pass your own (Settings instance,
   * script address, network) to run on another one, mainnet included.
   */
  deployment?: HitosDeployment;
};

/**
 * A ready `HitosContract` on the live deployment. Every method returns an
 * unsigned transaction: the platform decides who signs and when, so the
 * committee flow (one member signs, another co-signs) works unchanged.
 */
export function connectHitos(input: ConnectHitosInput): HitosContract {
  const deployment = input.deployment ?? PREPROD;
  const network = deployment.network === "mainnet" ? "mainnet" : "preprod";
  const provider =
    input.provider ?? (input.providerKey !== undefined ? providerFromKey(input.providerKey, network) : undefined);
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
