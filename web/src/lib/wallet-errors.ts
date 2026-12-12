/**
 * CIP-30 wallets reject with plain objects such as `{ code: 2, info: "user declined" }`,
 * not with `Error`, so `(e as Error).message` is empty. This turns any rejection into a
 * kind the UI can explain plus the raw detail for whoever is debugging.
 */

/** Where in the flow the error happened; the same CIP-30 code means different things per step. */
export type Stage = "enable" | "read" | "build" | "sign" | "submit";

export type ErrorKind = "declined" | "refused" | "account" | "network" | "signer" | "unsigned" | "asleep" | "enable" | "build" | "submit" | "read" | "unknown";

/** Thrown when the wallet is not on a test network. CIP-30 network id: 0 = testnet, 1 = mainnet. */
export class WrongNetwork extends Error {
  readonly networkId: number;
  constructor(networkId: number) {
    super(`Wallet network id is ${networkId}, expected 0 (testnet)`);
    this.networkId = networkId;
  }
}

/**
 * Hitos lives on preprod. CIP-30 only tells testnet (0) from mainnet (1), so preview also
 * passes here; the provider then finds no agreements, which is harmless.
 */
export async function assertTestnet(api: { getNetworkId(): Promise<number> }): Promise<void> {
  const id = await api.getNetworkId();
  if (id !== 0) throw new WrongNetwork(id);
}

/** Thrown before signing when the connected account is not one of the keys a transaction still needs. */
export class WrongSigner extends Error {
  constructor(me: string, missing: string[]) {
    super(`Waiting for ${missing.map((k) => `${k.slice(0, 6)}…${k.slice(-4)}`).join(", ")}; connected as ${me.slice(0, 6)}…${me.slice(-4)}`);
  }
}

/** Thrown after signing when the wallet handed back no signature for the connected key. */
export class NotSigned extends Error {
  constructor(me: string) {
    super(`The wallet returned no signature for ${me.slice(0, 6)}…${me.slice(-4)}`);
  }
}

export type ExplainedError = { kind: ErrorKind; detail: string };

/** The page lost its link to the wallet extension, usually because the browser put the tab to sleep while the wallet window was open. */
const ASLEEP = /was shut ?down|channel .*closed|disconnected port|extension context invalidated|receiving end does not exist/i;

const DECLINED = /user (has )?(declined|rejected|cancel+ed|denied)|declined|cancel+ed by user|rejected by user/i;

function pickCode(e: unknown, text: string): number | undefined {
  if (e && typeof e === "object" && typeof (e as { code?: unknown }).code === "number") {
    return (e as { code: number }).code;
  }
  // Libraries sometimes wrap the wallet object inside a message: `... {"code":2,"info":"..."}`.
  const m = text.match(/"code"\s*:\s*(-?\d+)/);
  return m ? Number(m[1]) : undefined;
}

function pickText(e: unknown): string {
  if (typeof e === "string") return e;
  if (e && typeof e === "object") {
    const o = e as { info?: unknown; message?: unknown; cause?: unknown };
    if (typeof o.info === "string" && o.info) return o.info;
    if (typeof o.message === "string" && o.message) return o.message;
    if (o.cause) return pickText(o.cause);
    try {
      const json = JSON.stringify(e);
      if (json && json !== "{}") return json;
    } catch {
      // circular objects: fall through
    }
  }
  return e == null || typeof e === "object" ? "" : String(e);
}

export function explainError(e: unknown, stage: Stage): ExplainedError {
  if (e instanceof WrongNetwork) return { kind: "network", detail: e.message };
  if (e instanceof WrongSigner) return { kind: "signer", detail: e.message };
  if (e instanceof NotSigned) return { kind: "unsigned", detail: e.message };
  const detail = pickText(e).slice(0, 400);
  const code = pickCode(e, detail);

  if (ASLEEP.test(detail)) return { kind: "asleep", detail };
  // APIError codes are negative and shared by every call.
  if (code === -4) return { kind: "account", detail };
  if (stage === "enable" && (code === -3 || DECLINED.test(detail))) return { kind: "refused", detail };
  // TxSignError.UserDeclined is 2; some wallets answer with APIError.Refused (-3) instead.
  if (stage === "sign" && (code === 2 || code === -3 || DECLINED.test(detail))) return { kind: "declined", detail };
  if (DECLINED.test(detail)) return { kind: stage === "enable" ? "refused" : "declined", detail };
  if (stage === "submit") return { kind: "submit", detail };
  if (stage === "build") return { kind: "build", detail };
  if (stage === "read") return { kind: "read", detail };
  // A wallet with no account yet, or locked, often answers enable() with nothing usable.
  if (stage === "enable") return { kind: "enable", detail };
  return { kind: "unknown", detail };
}
