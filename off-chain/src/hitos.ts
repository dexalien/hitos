import {
  applyParamsToScript,
  BuiltTx,
  deserializeDatum,
  guard,
  mConStr,
  mConStr0,
  mConStr1,
  mint,
  NetworkInput,
  output,
  pubKeyAddress,
  referenceInput,
  resolveDataHash,
  resolveScriptHash,
  serializeAddressObj,
  spend,
  TxBuilder,
  TxWallet,
  UTxO,
  validity,
} from "@meshsdk/core";

import {
  findSettingsUtxo,
  findValidator,
  getBundledValidators,
  GiftCardProvider,
  LANGUAGE_VERSION,
  SettingsRef,
} from "./contract.js";
import { bundledBlueprint } from "./blueprint.generated.js";
import { HITOS_V1_CODE } from "./legacy-v1.js";
import { HITOS_V2_CODE } from "./legacy-v2.js";
import { HITOS_V3_CODE } from "./legacy-v3.js";
import { HITOS_V4_CODE } from "./legacy-v4.js";

// Off-chain bindings for the Hitos validator: optimistic milestone payments
// with a dispute pause. One script is both the thread-token policy (mint) and
// the agreement guard (spend), so the policy id is also the script hash of the
// address. Framework-agnostic: safe to import in a browser frontend.

export type Milestone = {
  /** Lovelace released by this milestone. */
  amount: bigint;
  /** POSIX time in milliseconds from which the executor can withdraw it. */
  unlockAt: number;
};

export type Status = "Active" | "Paused";

/** Mirror of the on-chain `HitosDatum`. Key hashes are 28-byte hex. */
export type Agreement = {
  funder: string;
  executor: string;
  members: string[];
  threshold: number;
  milestones: Milestone[];
  /** POSIX ms after which the funder can recover what is left. */
  expireAt: number;
  status: Status;
  /** Approval mode, fixed at open: each milestone needs an approval before it can be withdrawn. */
  requireApproval?: boolean;
  /** Whether the next milestone has been approved (approval mode only). */
  nextApproved?: boolean;
};

/** An agreement as it sits on chain: its UTxO, decoded datum and token. */
export type AgreementUtxo = {
  utxo: UTxO;
  agreement: Agreement;
  /** Hex asset name of the thread token. */
  tokenName: string;
  /**
   * Which deployment holds it: 1 is the first (no approval mode), 2 added
   * approval mode, 3 tagged payouts and whole-value refunds, 4 holds only ADA and
   * closes withdrawals at expiry, 5 (current) holds exactly what is owed.
   * Default 5.
   */
  version?: Version;
};

/**
 * Smallest last milestone, in lovelace. While the agreement waits for its last
 * milestone, the output holds only that amount, and it must cover the
 * network's minimum for an output carrying the token and the datum (about
 * 2.02 ADA today). Checked when opening, so the error shows up front.
 */
export const MIN_LAST_MILESTONE = 2_500_000n;
/** Smallest milestone: each tranche is paid in its own tagged output, which needs the network minimum. */
export const MIN_MILESTONE = 1_500_000n;
/** Each committee member past the third adds bytes to the datum, and so to the minimum the output must hold. */
export const MIN_PER_EXTRA_MEMBER = 150_000n;
/** Default gap between the last milestone's date and the expiry, so the executor has time to withdraw it. */
export const MIN_EXPIRY_GAP_MS = 60 * 60_000;

/** Spend redeemer indexes, in the order of the on-chain `Action` type. */
const ACTION = { Withdraw: 0, Approve: 1, Pause: 2, Resume: 3, Refund: 4, Expire: 5 } as const;
export type Action = keyof typeof ACTION;
/** A Hitos deployment: 1 and 2 are kept so their agreements keep working. */
export type Version = 1 | 2 | 3 | 4 | 5;

/**
 * When a withdrawal built at `now` stops being valid. From v4 on withdrawals
 * close at the expiry, so the end is capped there and a withdrawal at or past
 * it is refused before anything is built; earlier deployments keep their own
 * rule and only get the signing window.
 */
export function withdrawWindow(input: {
  now: number;
  expireAt: number;
  version: Version;
  validForMs?: number;
}): { until: number } {
  const window = input.now + (input.validForMs ?? 2 * 60_000);
  if (input.version < 4) return { until: window };
  if (input.now >= input.expireAt) {
    throw new Error("The agreement has expired: only the funder can act on it now");
  }
  return { until: Math.min(input.expireAt, window) };
}

/** The first deployment's `Action` type, before `Approve` existed. */
const ACTION_V1: Partial<Record<Action, number>> = { Withdraw: 0, Pause: 1, Resume: 2, Refund: 3, Expire: 4 };

// ------------------------------- data mapping ---------------------------------

export function agreementToData(a: Agreement, version: Version = 5) {
  if (version === 1) {
    return mConStr0([
      a.funder,
      a.executor,
      a.members,
      a.threshold,
      a.milestones.map((m) => mConStr0([m.amount, m.unlockAt])),
      a.expireAt,
      a.status === "Active" ? mConStr0([]) : mConStr1([]),
    ]);
  }
  return mConStr0([
    a.funder,
    a.executor,
    a.members,
    a.threshold,
    a.milestones.map((m) => mConStr0([m.amount, m.unlockAt])),
    a.expireAt,
    a.status === "Active" ? mConStr0([]) : mConStr1([]),
    bool(a.requireApproval),
    bool(a.nextApproved),
  ]);
}

/** Plutus `Bool`: False is constructor 0, True is constructor 1. */
function bool(b: boolean | undefined) {
  return b ? mConStr1([]) : mConStr0([]);
}

type Json = {
  constructor?: number | bigint;
  fields?: Json[];
  bytes?: string;
  int?: number | bigint;
  list?: Json[];
};

const int = (j: Json | undefined): bigint => BigInt(j?.int ?? NaN);

export function agreementFromDatum(datumCbor: string): Agreement {
  const json = deserializeDatum<Json>(datumCbor);
  const f = json.fields ?? [];
  // 9 fields since approval mode; 7 in the first deployment, read as approval off.
  if (Number(json.constructor) !== 0 || (f.length !== 9 && f.length !== 7)) {
    throw new Error("Not a Hitos datum");
  }
  return {
    funder: f[0].bytes!,
    executor: f[1].bytes!,
    members: (f[2].list ?? []).map((m) => m.bytes!),
    threshold: Number(int(f[3])),
    milestones: (f[4].list ?? []).map((m) => ({
      amount: int(m.fields?.[0]),
      unlockAt: Number(int(m.fields?.[1])),
    })),
    expireAt: Number(int(f[5])),
    status: Number(f[6].constructor) === 0 ? "Active" : "Paused",
    requireApproval: f.length === 9 && Number(f[7].constructor) === 1,
    nextApproved: f.length === 9 && Number(f[8].constructor) === 1,
  };
}

/** `OutputReference` as Plutus data: Constr 0 [tx id bytes, index]. */
function outRefData(txHash: string, outputIndex: number) {
  return mConStr0([txHash, outputIndex]);
}

/**
 * Thread-token name: blake2b-256 of the CBOR of the seed output reference,
 * the same as `thread_token_name` on-chain.
 */
export function threadTokenName(txHash: string, outputIndex: number): string {
  return resolveDataHash(outRefData(txHash, outputIndex));
}

export function remaining(a: Agreement): bigint {
  return a.milestones.reduce((sum, m) => sum + m.amount, 0n);
}

// --------------------------------- contract ----------------------------------

export type HitosContractInput = {
  provider: GiftCardProvider;
  network: NetworkInput;
  /** The wallet that pays fees, gets the change and signs. */
  wallet: TxWallet;
  /** The Settings instance whose `pause_protocol` brakes every withdrawal. */
  settings: SettingsRef;
};

export function getHitosValidator(): string {
  if (bundledBlueprint === null) getBundledValidators(); // throws a clear error
  return findValidator(bundledBlueprint!, "hitos.spend");
}

export class HitosContract {
  private readonly provider: GiftCardProvider;
  private readonly wallet: TxWallet;
  private readonly settings: SettingsRef;
  private readonly builder: TxBuilder;
  /** The validator with the Settings parameters applied. */
  readonly script: string;
  /** Policy id of the thread tokens; also the hash of the agreements address. */
  readonly policyId: string;
  /** Address holding every agreement. */
  readonly address: string;
  private readonly networkId: 0 | 1;
  /** Every deployment, current first: new agreements open on v5, older ones keep working. */
  readonly deployments: { version: Version; script: string; policyId: string; address: string }[];

  constructor(input: HitosContractInput) {
    this.provider = input.provider;
    this.wallet = input.wallet;
    this.settings = input.settings;
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
    this.networkId = input.network === "mainnet" ? 1 : 0;
    this.script = applyParamsToScript(getHitosValidator(), [
      input.settings.policyId,
      input.settings.tokenName,
    ]);
    this.policyId = resolveScriptHash(this.script, LANGUAGE_VERSION);
    this.address = this.builder.scriptAddress({
      code: this.script,
      version: LANGUAGE_VERSION,
    });
    const legacy = (version: Version, code: string) => {
      const script = applyParamsToScript(code, [input.settings.policyId, input.settings.tokenName]);
      return {
        version,
        script,
        policyId: resolveScriptHash(script, LANGUAGE_VERSION),
        address: this.builder.scriptAddress({ code: script, version: LANGUAGE_VERSION }),
      };
    };
    // The earlier deployments exist on the test networks only: a mainnet
    // instance serves the current validator and nothing else.
    this.deployments = [
      { version: 5, script: this.script, policyId: this.policyId, address: this.address },
      ...(input.network === "mainnet"
        ? []
        : [
            legacy(4, HITOS_V4_CODE),
            legacy(3, HITOS_V3_CODE),
            legacy(2, HITOS_V2_CODE),
            legacy(1, HITOS_V1_CODE),
          ]),
    ];
  }

  private dep(a: AgreementUtxo) {
    return this.deployments.find((d) => d.version === (a.version ?? 5))!;
  }

  /** Enterprise address of a payment key hash, on this network. */
  keyAddress(keyHash: string): string {
    return serializeAddressObj(pubKeyAddress(keyHash), this.networkId);
  }

  private get scriptInput() {
    return { code: this.script, version: LANGUAGE_VERSION };
  }

  /** Every agreement holding a thread token, at every deployment's address. */
  listAgreements = async (): Promise<AgreementUtxo[]> => {
    const found: AgreementUtxo[] = [];
    for (const d of this.deployments) {
      const utxos = await this.provider.fetchAddressUTxOs(d.address);
      for (const utxo of utxos) {
        if (utxo.output.address !== d.address) continue;
        const token = utxo.output.amount.find(
          (a) => a.unit.startsWith(d.policyId) && a.quantity === "1",
        );
        if (!token || !utxo.output.plutusData) continue;
        try {
          found.push({
            utxo,
            agreement: agreementFromDatum(utxo.output.plutusData),
            tokenName: token.unit.slice(d.policyId.length),
            version: d.version,
          });
        } catch {
          // Not a well-formed agreement: ignore it.
        }
      }
    }
    return found;
  };

  /** The agreement identified by its thread-token name, if still open. */
  findAgreement = async (tokenName: string): Promise<AgreementUtxo | undefined> =>
    (await this.listAgreements()).find((a) => a.tokenName === tokenName);

  /**
   * Fund a new agreement: mint its thread token and lock the sum of the
   * milestones at the script address. Returns the built, UNSIGNED transaction
   * and the thread-token name that identifies the agreement.
   */
  open = async (
    agreement: Omit<Agreement, "status">,
    opts: { minExpiryGapMs?: number } = {},
  ): Promise<{ built: BuiltTx; tokenName: string }> => {
    // The same shape the mint handler checks, so a mistake reads as a sentence
    // instead of a script-evaluation failure.
    const ms = agreement.milestones;
    if (ms.length === 0) throw new Error("An agreement needs at least one milestone");
    ms.forEach((m, i) => {
      if (m.amount < MIN_MILESTONE) {
        throw new Error(
          `Milestone ${i + 1} must be at least ${Number(MIN_MILESTONE) / 1e6} ADA: each tranche is paid in its own output, which needs the network minimum`,
        );
      }
      if (i > 0 && m.unlockAt <= ms[i - 1].unlockAt) {
        throw new Error(`Milestone ${i + 1} must unlock after milestone ${i}`);
      }
    });
    if (agreement.expireAt <= ms[ms.length - 1].unlockAt) {
      throw new Error("The expiry must come after the last milestone");
    }
    const keys = [agreement.funder, agreement.executor, ...agreement.members];
    if (keys.some((k) => !/^[0-9a-fA-F]{56}$/.test(k))) {
      throw new Error("Funder, executor and members must be 28-byte payment key hashes (56 hex characters)");
    }
    const unique = new Set(agreement.members.map((m) => m.toLowerCase())).size;
    if (agreement.threshold < 1 || agreement.threshold > unique) {
      throw new Error(`The threshold must be between 1 and ${unique}, the number of distinct members`);
    }
    const last = agreement.milestones[agreement.milestones.length - 1];
    // A larger committee makes a larger datum, which raises the output's minimum.
    const extraMembers = BigInt(Math.max(0, agreement.members.length - 3));
    const minLast = MIN_LAST_MILESTONE + extraMembers * MIN_PER_EXTRA_MEMBER;
    if (last !== undefined && last.amount < minLast) {
      throw new Error(
        `The last milestone must be at least ${Number(minLast) / 1e6} ADA: while it waits, the agreement has to hold the network's minimum for its output`,
      );
    }
    // Withdrawals close at expiry, so the last milestone needs room before it.
    const gap = opts.minExpiryGapMs ?? MIN_EXPIRY_GAP_MS;
    if (last !== undefined && agreement.expireAt - last.unlockAt < gap) {
      throw new Error(
        `The expiry must come at least ${Math.round(gap / 60_000)} minutes after the last milestone, so the executor has time to withdraw it`,
      );
    }
    const { utxos } = await this.builder.readPayer(this.wallet);
    const seed = utxos[0];
    if (seed === undefined) throw new Error("No UTxOs found in wallet");
    const tokenName = threadTokenName(seed.txHash, seed.outputIndex);
    const datum = agreementToData({ ...agreement, status: "Active", nextApproved: false });
    const built = await this.builder.build(
      [
        spend.pubKey({ utxo: seed, label: "seed" }),
        mint.plutus({
          script: this.scriptInput,
          redeemer: {
            data: mConStr0([outRefData(seed.txHash, seed.outputIndex)]),
          },
          assets: { [tokenName]: 1n },
        }),
        output({
          address: this.address,
          value: {
            lovelace: remaining({ ...agreement, status: "Active" }),
            [this.policyId + tokenName]: 1n,
          },
          datum: { type: "inline", data: datum },
          label: "agreement",
        }),
      ],
      { payer: this.wallet },
    );
    return { built, tokenName };
  };

  private spendPart(a: AgreementUtxo, action: Action) {
    const index = (a.version ?? 5) === 1 ? ACTION_V1[action] : ACTION[action];
    if (index === undefined) throw new Error(`${action} is not available on this agreement`);
    return spend.plutus({
      utxo: a.utxo,
      script: { code: this.dep(a).script, version: LANGUAGE_VERSION },
      redeemer: { data: mConStr(index, []) },
      label: "agreement",
    });
  }

  private burnPart(a: AgreementUtxo) {
    return mint.plutus({
      script: { code: this.dep(a).script, version: LANGUAGE_VERSION },
      redeemer: { data: mConStr1([]) },
      assets: { [a.tokenName]: -1n },
    });
  }

  private continuation(a: AgreementUtxo, next: Agreement, lovelace: bigint) {
    const d = this.dep(a);
    return output({
      address: d.address,
      value: { lovelace, [d.policyId + a.tokenName]: 1n },
      datum: { type: "inline", data: agreementToData(next, d.version) },
      label: "agreement",
    });
  }

  private lovelaceOf(a: AgreementUtxo): bigint {
    const l = a.utxo.output.amount.find((x) => x.unit === "lovelace");
    return BigInt(l?.quantity ?? 0);
  }

  private async settingsRef() {
    const utxo = await findSettingsUtxo(this.provider, this.settings);
    if (utxo === undefined) {
      throw new Error(
        `Settings UTxO not found at ${this.settings.address}. ` +
          "Launch the Settings instance first (`just settings-init`).",
      );
    }
    return referenceInput({ utxo, label: "settings" });
  }

  /**
   * The executor withdraws the next milestone. Valid from its `unlockAt`; the
   * Settings UTxO is attached so the script can check the protocol brake. From
   * v4 on it must also end by the expiry, so it carries an end `validForMs`
   * after now (two minutes by default, which keeps it inside a short devnet's
   * horizon): see `withdrawWindow`.
   */
  withdraw = async (a: AgreementUtxo, opts: { validForMs?: number } = {}): Promise<BuiltTx> => {
    const [milestone, ...rest] = a.agreement.milestones;
    if (milestone === undefined) throw new Error("No milestone left");
    if (milestone.unlockAt > Date.now()) {
      throw new Error(
        `Milestone not unlocked yet: unlocks at ${new Date(milestone.unlockAt).toISOString()}`,
      );
    }
    if (a.agreement.requireApproval && !a.agreement.nextApproved) {
      throw new Error("This milestone needs an approval before it can be withdrawn");
    }
    const { until } = withdrawWindow({
      now: Date.now(),
      expireAt: a.agreement.expireAt,
      version: a.version ?? 5,
      validForMs: opts.validForMs,
    });
    const last = rest.length === 0;
    return this.builder.build(
      [
        this.spendPart(a, "Withdraw"),
        await this.settingsRef(),
        output({
          address: this.keyAddress(a.agreement.executor),
          value: { lovelace: last ? this.lovelaceOf(a) : milestone.amount },
          // Tagged with the thread-token name: the validator only counts a
          // payout that names this agreement (harmless for older deployments).
          datum: { type: "inline", data: a.tokenName },
          label: "tranche",
        }),
        last
          ? this.burnPart(a)
          : this.continuation(
              a,
              { ...a.agreement, milestones: rest, nextApproved: false },
              this.lovelaceOf(a) - milestone.amount,
            ),
        guard.pubKey({ keyHash: a.agreement.executor }),
        validity({ from: milestone.unlockAt, until }),
      ],
      { payer: this.wallet },
    );
  };

  /**
   * Approval mode: approve the next milestone so the executor can withdraw it
   * once its date passes. `signers` are either enough committee members to
   * meet the threshold, or the funder alone.
   */
  approve = async (a: AgreementUtxo, signers: string[]): Promise<BuiltTx> => {
    if (!a.agreement.requireApproval) throw new Error("This agreement is not in approval mode");
    if (a.agreement.nextApproved) throw new Error("The next milestone is already approved");
    return this.builder.build(
      [
        this.spendPart(a, "Approve"),
        this.continuation(a, { ...a.agreement, nextApproved: true }, this.lovelaceOf(a)),
        ...signers.map((keyHash) => guard.pubKey({ keyHash })),
      ],
      { payer: this.wallet },
    );
  };

  /** Committee members flip the status. `signers` are their key hashes. */
  setStatus = async (
    a: AgreementUtxo,
    to: Status,
    signers: string[],
  ): Promise<BuiltTx> =>
    this.builder.build(
      [
        this.spendPart(a, to === "Paused" ? "Pause" : "Resume"),
        this.continuation(a, { ...a.agreement, status: to }, this.lovelaceOf(a)),
        ...signers.map((keyHash) => guard.pubKey({ keyHash })),
      ],
      { payer: this.wallet },
    );

  /** Committee returns everything to the funder while the agreement is paused. */
  refund = async (a: AgreementUtxo, signers: string[]): Promise<BuiltTx> =>
    this.builder.build(
      [
        this.spendPart(a, "Refund"),
        this.burnPart(a),
        output({
          address: this.keyAddress(a.agreement.funder),
          value: { lovelace: this.lovelaceOf(a) },
          datum: { type: "inline", data: a.tokenName },
          label: "refund",
        }),
        ...signers.map((keyHash) => guard.pubKey({ keyHash })),
      ],
      { payer: this.wallet },
    );

  /** The funder recovers what is left once `expireAt` has passed. */
  expire = async (a: AgreementUtxo): Promise<BuiltTx> => {
    if (a.agreement.expireAt >= Date.now()) {
      throw new Error(
        `Agreement not expired yet: expires at ${new Date(a.agreement.expireAt).toISOString()}`,
      );
    }
    return this.builder.build(
      [
        this.spendPart(a, "Expire"),
        this.burnPart(a),
        // Explicit, so the funds reach the funder whoever builds the transaction.
        output({
          address: this.keyAddress(a.agreement.funder),
          value: { lovelace: this.lovelaceOf(a) },
          datum: { type: "inline", data: a.tokenName },
          label: "expired",
        }),
        guard.pubKey({ keyHash: a.agreement.funder }),
        validity({ from: a.agreement.expireAt + 1 }),
      ],
      { payer: this.wallet },
    );
  };

  /**
   * Re-open a transaction another party built and partly signed (its
   * `partialTx`), so the next committee member can add their signature with
   * `built.sign({ signers: [wallet] })` and submit it.
   */
  fromPartial = (partialTx: string): Promise<BuiltTx> =>
    this.builder.fromCbor(partialTx.trim());
}
