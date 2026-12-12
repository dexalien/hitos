"use client";

import { BlockfrostProvider, KoiosProvider } from "@meshsdk/core";
import type { Agreement, AgreementUtxo, HitosContract as HitosContractType } from "hitos-off-chain";
import { preprod } from "./config";

/** A CIP-30 wallet API, as `window.cardano.<name>.enable()` returns it. */
export type Cip30 = {
  getChangeAddress(): Promise<string>;
  getNetworkId(): Promise<number>;
  signTx(tx: string, partial?: boolean): Promise<string>;
  [k: string]: unknown;
};

type Injected = { name: string; icon: string; apiVersion?: string; enable(): Promise<Cip30> };

export function installedWallets(): { id: string; name: string; icon: string }[] {
  if (typeof window === "undefined") return [];
  const cardano = (window as unknown as { cardano?: Record<string, Injected> }).cardano ?? {};
  return Object.entries(cardano)
    .filter(([, w]) => w && typeof w.enable === "function" && typeof w.name === "string")
    .map(([id, w]) => ({ id, name: w.name, icon: w.icon }));
}

export async function enableWallet(id: string): Promise<Cip30> {
  const cardano = (window as unknown as { cardano: Record<string, Injected> }).cardano;
  return cardano[id].enable();
}

/** Payment key hash of a Shelley address given in hex (header byte + 28 bytes). */
export function paymentKeyHash(addressHex: string): string {
  const header = parseInt(addressHex.slice(0, 2), 16) >> 4;
  if (header % 2 === 1 || header > 7) throw new Error("This wallet's payment part is not a key");
  return addressHex.slice(2, 58);
}

/**
 * Which preprod indexer a pasted key belongs to:
 * - a Blockfrost project ID carries its network as a prefix (`preprod…`);
 * - a Demeter Blockfrost-port key (`blockfrost…` / `dmtr_…`) goes to Demeter's endpoint;
 * - a full https URL is used as a Blockfrost-compatible endpoint;
 * - anything else is a Koios token.
 */
export function makeProvider(key: string) {
  const k = key.trim();
  if (k.startsWith("preprod")) return new BlockfrostProvider(k);
  if (k.startsWith("https://")) return new BlockfrostProvider(k.replace(/\/$/, ""));
  if (k.startsWith("blockfrost") || k.startsWith("dmtr_")) {
    return new BlockfrostProvider(`https://${k}.cardano-preprod.blockfrost-m1.demeter.run/api/v0`);
  }
  return k ? new KoiosProvider("preprod", k) : new KoiosProvider("preprod");
}

export const PROVIDER_STORAGE = "hitos.providerKey";

export function initialProviderKey(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(PROVIDER_STORAGE) ?? process.env.NEXT_PUBLIC_PROVIDER_KEY ?? "";
}

/** Reads the script address through this site's /api/agreements: no key needed, read-only. */
const publicReader = {
  fetchAddressUTxOs: async (address: string) => {
    const res = await fetch(`/api/agreements?address=${encodeURIComponent(address)}`, { cache: "no-store" });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? "Could not read preprod");
    return body;
  },
};

/** The protocol brake: Settings' `pause_protocol` and any change already proposed. */
export type ProtocolState = { paused: boolean; pending: { paused: boolean; applyAfter: number } | null };

/** Reads the Settings UTxO through /api/settings. Null when it is not on chain. */
export async function readProtocol(): Promise<ProtocolState | null> {
  const res = await fetch("/api/settings", { cache: "no-store" });
  const body = (await res.json()) as { datum?: string | null; error?: string };
  if (!res.ok) throw new Error(body.error ?? "Could not read Settings");
  if (!body.datum) return null;
  const { decodeSettings } = await import("hitos-off-chain");
  return decodeSettings(body.datum).state;
}

/** Loaded lazily: Mesh pulls WebAssembly that only runs in the browser. */
export async function makeContract(providerKey: string, wallet: Cip30 | null): Promise<HitosContractType> {
  if (!preprod.settings) throw new Error("Not deployed on preprod yet");
  const { HitosContract } = await import("hitos-off-chain");
  return new HitosContract({
    provider: (providerKey ? makeProvider(providerKey) : publicReader) as never,
    network: "preprod",
    // Listing agreements never touches the wallet; building does.
    wallet: (wallet ?? {}) as never,
    settings: preprod.settings,
  });
}

export type { Agreement, AgreementUtxo };

/** Example agreements for the read-only sample. */
export function sampleAgreements(now: number): { tokenName: string; agreement: Agreement; lovelace: bigint }[] {
  const h = (c: string) => c.repeat(28);
  const day = 86_400_000;
  return [
    {
      tokenName: "2a43923f8b3f6029267ab794cbecbc510b6f862c80ce3bbb7f81085fbca0ad7f",
      lovelace: 30_000_000n,
      agreement: {
        funder: h("f0"),
        executor: h("e0"),
        members: [h("a1"), h("a2"), h("a3")],
        threshold: 2,
        milestones: [
          { amount: 10_000_000n, unlockAt: now - 2 * day },
          { amount: 20_000_000n, unlockAt: now + 12 * day },
        ],
        expireAt: now + 60 * day,
        status: "Active",
      },
    },
    {
      tokenName: "9b1de0c4a7f35e20b6c8d41f0a9e7c3d5b2f8a61e4c90d7b3a5f12e8c6d40b97",
      lovelace: 45_000_000n,
      agreement: {
        funder: h("f1"),
        executor: preprod.agent?.keyHash ?? h("e1"),
        members: [h("b1"), h("b2"), h("b3")],
        threshold: 2,
        milestones: [
          { amount: 15_000_000n, unlockAt: now - day },
          { amount: 15_000_000n, unlockAt: now + 6 * day },
          { amount: 15_000_000n, unlockAt: now + 20 * day },
        ],
        expireAt: now + 45 * day,
        status: "Paused",
      },
    },
    {
      tokenName: "4e7a2c91d3b05f68a1c4e9b27d0f3a85c6e1b49d72a0f5c38e6b1d94a27c05fe",
      lovelace: 24_000_000n,
      agreement: {
        funder: h("f2"),
        executor: h("e2"),
        members: [h("c1"), h("c2"), h("c3")],
        threshold: 2,
        milestones: [
          { amount: 8_000_000n, unlockAt: now - day / 2 },
          { amount: 16_000_000n, unlockAt: now + 14 * day },
        ],
        expireAt: now + 40 * day,
        status: "Active",
        requireApproval: true,
        nextApproved: false,
      },
    },
  ];
}
