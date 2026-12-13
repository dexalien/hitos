"use client";

import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  PenLine,
  Plus,
  Wallet,
  X,
} from "lucide-react";
import type { BuiltTx } from "@meshsdk/core";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { SiteNav } from "@/components/site-nav";
import { Button } from "@/components/ui";
import {
  enableWallet,
  initialProviderKey,
  installedWallets,
  makeContract,
  readProtocol,
  type ProtocolState,
  paymentKeyHash,
  PROVIDER_STORAGE,
  sampleAgreements,
  type AgreementUtxo,
  type Cip30,
} from "@/lib/chain";
import { explorer, isDeployed } from "@/lib/config";
import { useMounted } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { cn, short } from "@/lib/utils";
import { assertTestnet, explainError, NotSigned, WrongSigner, type ErrorKind, type Stage } from "@/lib/wallet-errors";
import { AgreementRow, actionsFor, type RowAction } from "./agreement-row";
import { Story } from "./story";
import { Tour } from "./tour";

type TxState = {
  phase: "building" | "signing" | "sent" | "error";
  hash?: string;
  error?: { kind: ErrorKind; detail: string };
  partial?: string;
  confirmed?: boolean;
};

const failed = (e: unknown, stage: Stage): TxState => ({ phase: "error", error: explainError(e, stage) });

/** How long an input this page spent stays hidden from the wallet's list: past that, the wallet has caught up. */
const SPENT_TTL = 10 * 60_000;

/**
 * The wallet, as the transaction builder sees it. Right after this page submitted a transaction
 * the wallet may still list the inputs it spent and not yet the change it made; for a while the
 * builder then reads the wallet's UTxOs from the provider instead, which is up to date. Signing
 * and everything else still go to the wallet itself.
 */
function withoutSpent(wallet: Cip30, spent: Map<string, number>): Cip30 {
  return new Proxy(wallet, {
    get(target, prop, receiver) {
      const now = Date.now();
      for (const [k, at] of spent) if (now - at > SPENT_TTL) spent.delete(k);
      // With no own getUtxos (and no wallet collateral), the builder fetches the change
      // address's UTxOs through its provider.
      if (spent.size > 0 && (prop === "getUtxos" || prop === "getCollateral" || prop === "experimental")) {
        return undefined;
      }
      const v = Reflect.get(target, prop, receiver);
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
}

/** One string per chain state: every spend gives the agreement a new UTxO. */
const stateOf = (list: AgreementUtxo[] | null) =>
  (list ?? [])
    .map(
      (a) =>
        `${a.tokenName}@${a.utxo.input.txHash}#${a.utxo.input.outputIndex}`,
    )
    .sort()
    .join(",");

const lovelaceOf = (a: AgreementUtxo) =>
  BigInt(
    a.utxo.output.amount.find((x) => x.unit === "lovelace")?.quantity ?? 0,
  );

export function Panel() {
  const { t, fmt } = useT();
  // Dates depend on the clock and time zone of the browser: render rows only there.
  const mounted = useMounted();
  const [now, setNow] = useState(() => Date.now());
  const [providerKey, setProviderKey] = useState("");
  const [draftKey, setDraftKey] = useState("");
  const [wallets, setWallets] = useState<
    { id: string; name: string; icon: string }[]
  >([]);
  const [wallet, setWallet] = useState<Cip30 | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [agreements, setAgreements] = useState<AgreementUtxo[] | null>(null);
  const [tx, setTx] = useState<TxState | null>(null);
  const [cosignFor, setCosignFor] = useState<{
    a: AgreementUtxo;
    action: RowAction;
  } | null>(null);
  const [editKey, setEditKey] = useState(false);
  const [drawer, setDrawer] = useState<"open" | "cosign" | null>(null);
  const [watch, setWatch] = useState<{ state: string; until: number } | null>(
    null,
  );
  const [fresh, setFresh] = useState<string[]>([]);
  const [protocol, setProtocol] = useState<ProtocolState | null>(null);
  const [view, setView] = useState<"live" | "sample" | "story">("live");

  useEffect(() => {
    const k = initialProviderKey();
    setProviderKey(k);
    setDraftKey(k);
    setWallets(installedWallets());
    const id = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(id);
  }, []);

  // Reading needs nothing; signing needs a wallet and a provider key.
  const live = isDeployed && view === "live";
  const canSign = live && providerKey !== "";

  const refresh = useCallback(async (silent = false) => {
    if (!live) return;
    // The brake is shown on its own: if Settings cannot be read, the list still loads.
    readProtocol()
      .then(setProtocol)
      .catch(() => setProtocol(null));
    try {
      // Listing reads the script address only; it never needs the wallet.
      const c = await makeContract(providerKey, null);
      setAgreements(await c.listAgreements());
    } catch (e) {
      // A background refresh keeps the last list instead of raising a banner.
      if (!silent) setTx(failed(e, "read"));
      else console.warn("[hitos] background refresh failed", e);
    }
  }, [live, providerKey]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Changes made elsewhere (a co-signer, the agent, another browser) show up on
  // their own: every 30 s while the tab is visible, and when it becomes visible again.
  useEffect(() => {
    if (!live) return;
    const tick = () => {
      if (document.visibilityState === "visible") void refresh(true);
    };
    const id = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [live, refresh]);

  useEffect(() => {
    if (!watch) return;
    if (stateOf(agreements) !== watch.state) {
      const before = new Set(watch.state.split(","));
      setFresh(
        (agreements ?? [])
          .filter(
            (a) =>
              !before.has(
                `${a.tokenName}@${a.utxo.input.txHash}#${a.utxo.input.outputIndex}`,
              ),
          )
          .map((a) => a.tokenName),
      );
      setTx((p) => (p && p.phase === "sent" ? { ...p, confirmed: true } : p));
      setWatch(null);
      return;
    }
    if (Date.now() > watch.until) {
      setWatch(null);
      return;
    }
    const id = setTimeout(() => void refresh(), 6_000);
    return () => clearTimeout(id);
  }, [watch, agreements, refresh]);

  /** Committee keys already used on preprod, offered as an example committee. */
  const knownMembers = useMemo(
    () => [...new Set((agreements ?? []).flatMap((a) => a.agreement.members))],
    [agreements],
  );

  /**
   * Inputs this page's own transactions spent. A wallet can keep listing them for a while after
   * the transaction lands, and a build that picks one is refused by the ledger.
   */
  const spentRef = useRef<Map<string, number>>(new Map());
  const payer = useMemo(() => (wallet ? withoutSpent(wallet, spentRef.current) : null), [wallet]);

  const [walletError, setWalletError] = useState("");
  const [showSwitch, setShowSwitch] = useState(false);
  const disconnect = () => {
    setWallet(null);
    setMe(null);
    setTx(null);
    setDrawer(null);
    setCosignFor(null);
    setShowSwitch(false);
  };
  const connect = async (id: string) => {
    setWalletError("");
    try {
      const api = await enableWallet(id);
      // Hitos runs on preprod (network id 0); a wallet on mainnet would hand back mainnet addresses.
      if ((await api.getNetworkId()) !== 0) {
        setWallet(null);
        setMe(null);
        setWalletError(t.panel.wrongNetwork);
        return;
      }
      setWallet(api);
      setMe(paymentKeyHash(await api.getChangeAddress()));
    } catch (e) {
      // CIP-30 rejections are plain objects, not Error: explain them instead of showing nothing,
      // and keep the raw answer in the console for whoever needs to dig.
      console.error("Wallet connection failed", e);
      setWalletError(t.panel.tx.errors[explainError(e, "enable").kind]);
    }
  };

  const saveKey = () => {
    window.localStorage.setItem(PROVIDER_STORAGE, draftKey.trim());
    setProviderKey(draftKey.trim());
  };

  /** Sign with the connected wallet and submit, or hand back a partial for a co-signer. */
  const run = async (
    build: () => Promise<BuiltTx>,
    opts: { partial?: boolean } = {},
  ) => {
    if (!wallet) return;
    let stage: Stage = "build";
    try {
      setTx({ phase: "building" });
      // The user may have switched the wallet to mainnet after connecting.
      await assertTestnet(wallet);
      const built = await build();
      // A co-signature only helps if this account is one of the keys still missing.
      if (me && built.missing.length > 0 && !built.missing.some((k) => k.keyHash === me)) {
        throw new WrongSigner(me, built.missing.map((k) => k.keyHash));
      }
      stage = "sign";
      setTx({ phase: "signing" });
      await built.sign({ signers: [wallet as never] });
      // A wallet may answer without a signature (one that has not seen an input yet does):
      // catch it here rather than hand a co-signer, or the network, a transaction that lacks it.
      if (me && built.missing.some((k) => k.keyHash === me)) throw new NotSigned(me);
      if (opts.partial) {
        setTx({ phase: "sent", partial: built.partialTx });
        return;
      }
      stage = "submit";
      await built.submit();
      const at = Date.now();
      for (const u of built.inputs) spentRef.current.set(`${u.txHash}#${u.outputIndex}`, at);
      setTx({ phase: "sent", hash: built.txHash });
      // Follow the chain until the transaction shows up, then point at what changed.
      setWatch({ state: stateOf(agreements), until: Date.now() + 180_000 });
    } catch (e) {
      setTx(failed(e, stage));
    }
  };

  const onAction = async (a: AgreementUtxo, action: RowAction) => {
    // The funder approves alone; committee members approve together, like a pause.
    if (action === "approve" && me === a.agreement.funder) {
      await run(async () => (await makeContract(providerKey, payer)).approve(a, [me]));
      return;
    }
    if (action === "pause" || action === "resume" || action === "refund" || action === "approve") {
      setCosignFor({ a, action });
      return;
    }
    await run(async () => {
      const c = await makeContract(providerKey, payer);
      return action === "withdraw" ? c.withdraw(a) : c.expire(a);
    });
  };

  const rows = useMemo(() => {
    if (live) {
      return (agreements ?? [])
        .map((a) => ({
          key: a.tokenName,
          tokenName: a.tokenName,
          agreement: a.agreement,
          lovelace: lovelaceOf(a),
          utxo: a,
        }))
        .sort(
          (x, y) =>
            Number(fresh.includes(y.tokenName)) -
            Number(fresh.includes(x.tokenName)),
        );
    }
    return sampleAgreements(now).map((s) => ({
      key: s.tokenName,
      ...s,
      utxo: null,
    }));
  }, [live, agreements, now, fresh]);

  /** Everything locked across the agreements on screen, for the figures strip. */
  const lockedTotal = useMemo(() => rows.reduce((sum, r) => sum + r.lovelace, 0n), [rows]);

  /** With a wallet that can sign, agreements waiting on the viewer come first. */
  const groups = useMemo(() => {
    // Sample rows are example data: never label them as agreements on preprod.
    if (!live) return [{ key: "sample" as const, rows }];
    if (!canSign || !me) return [{ key: "all" as const, rows }];
    // Your move: something to collect, resume or recover now, or a tranche of yours due within a day.
    // Pausing is always open to a member, so it does not count on its own.
    const rank = (r: (typeof rows)[number]) => {
      const acts = actionsFor(r.agreement, me, now, live && protocol?.paused === true, r.utxo?.version ?? 5);
      return acts.includes("withdraw") ? 0 : acts.includes("expire") ? 1 : acts.includes("approve") ? 2 : acts.includes("resume") ? 4 : 3;
    };
    const mine = (r: (typeof rows)[number]) =>
      actionsFor(r.agreement, me, now, live && protocol?.paused === true, r.utxo?.version ?? 5).some((x) => x !== "pause") ||
      (r.agreement.executor === me &&
        r.agreement.status === "Active" &&
        (r.agreement.milestones[0]?.unlockAt ?? 0) - now < 86_400_000);
    return [
      {
        key: "mine" as const,
        // Money to collect first, then recoveries, then committee decisions.
        rows: rows.filter(mine).sort((x, y) => rank(x) - rank(y)),
      },
      { key: "rest" as const, rows: rows.filter((r) => !mine(r)) },
    ];
  }, [canSign, me, rows, now, live, protocol]);

  return (
    <main className="pb-21">
      <SiteNav />
      <div className="mx-auto max-w-6xl px-5">
        <header className="flex flex-col gap-8 pt-13 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="label inline-flex items-center gap-2 text-ink-soft">
              <span aria-hidden className={cn("size-1.5 rounded-full", live ? "animate-pulse bg-accent" : "bg-ink-soft")} />
              {live ? "preprod · live" : t.panel.sample}
            </p>
            <h1 className="display mt-3 text-[clamp(2.8rem,8vw,5.6rem)] text-ink">
              {t.panel.title}
            </h1>
          </div>
          <div data-tour="wallet" className="flex flex-wrap items-center gap-3">
            {me ? (
              <span className="label inline-flex min-h-11 items-center gap-2 border-l-2 border-accent pl-3 pr-1 text-ink-soft">
                {t.panel.yourKey}{" "}
                <span className="font-mono normal-case tracking-normal text-ink">
                  {short(me, 6, 4)}
                </span>
              </span>
            ) : null}
            {me ? (
              <div className="relative inline-flex items-center gap-1">
                <IconTip label={t.panel.switchAccount} onClick={() => setShowSwitch((v) => !v)} active={showSwitch}>
                  <ArrowLeftRight className="size-4" aria-hidden />
                </IconTip>
                <IconTip label={t.panel.disconnect} onClick={disconnect}>
                  <LogOut className="size-4" aria-hidden />
                </IconTip>
                {showSwitch ? (
                  <div
                    role="note"
                    className="absolute right-0 top-full z-30 mt-2 w-72 rounded-xl border border-line bg-canvas p-4 text-sm normal-case leading-relaxed tracking-normal text-ink-soft shadow-2xl"
                  >
                    {t.panel.switchHelp}
                  </div>
                ) : null}
              </div>
            ) : wallets.length > 0 ? (
              wallets.map((w) => (
                <Button
                  key={w.id}
                  variant="primary"
                  onClick={() => void connect(w.id)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={w.icon} alt="" className="size-4" />
                  {t.panel.connect} · {w.name}
                </Button>
              ))
            ) : (
              <span className="inline-flex max-w-xs items-start gap-2 text-sm leading-relaxed text-ink-soft">
                <Wallet className="mt-0.5 size-4 shrink-0" aria-hidden />
                {t.panel.noWallet}
              </span>
            )}
            {walletError && !me && (
              <p role="alert" className="basis-full text-sm text-pause">
                {walletError}
              </p>
            )}
          </div>
        </header>

        {/* The state of what is on screen, in one ruled line of figures. */}
        <dl className="grid grid-cols-2 border-y border-line sm:grid-cols-4">
          {[
            [t.panel.stats.agreements, mounted && !(live && agreements === null) ? String(rows.length) : "—"],
            [t.panel.stats.locked, mounted && !(live && agreements === null) ? fmt.ada(lockedTotal) : "—"],
            [t.panel.stats.brake, live && protocol ? (protocol.paused ? t.panel.stats.on : t.panel.stats.off) : "—"],
            [t.panel.stats.network, "preprod"],
          ].map(([k, v], i) => (
            <div
              key={k}
              className={cn(
                "py-4 pr-4",
                i % 2 === 1 && "border-l border-line pl-4",
                i === 2 && "border-t border-line sm:border-t-0 sm:border-l sm:pl-4",
                i === 3 && "border-t border-line sm:border-t-0",
              )}
            >
              <dt className="label text-ink-soft">{k}</dt>
              <dd
                className={cn(
                  "mt-1.5 font-mono text-xl tabular-nums sm:text-2xl",
                  i === 2 && live && protocol?.paused ? "text-pause" : "text-ink",
                )}
              >
                {v}
              </dd>
            </div>
          ))}
        </dl>

        {/* Provider key: supplied by whoever runs the app, asked for only once a wallet is connected. */}
        {me && (!providerKey || editKey) ? (
          <section data-tour="provider" className="mt-6 grid gap-3 border-l-2 border-accent bg-accent/[0.04] py-5 pr-5 pl-4 md:grid-cols-[13rem_1fr] md:gap-8">
            <p className="label flex items-center gap-2 pt-3 text-accent">
              <KeyRound className="size-3.5" aria-hidden />
              {t.panel.provider}
            </p>
            <div>
            <form
              className="flex flex-wrap gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                saveKey();
                setEditKey(false);
              }}
            >
              <input
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="Blockfrost, Demeter or Koios key"
                type="password"
                autoComplete="off"
                className="min-h-11 flex-1 rounded-full border border-line bg-surface px-4 font-mono text-sm outline-none focus:border-accent"
              />
              <Button type="submit" variant="ghost">
                {t.panel.providerSave}
              </Button>
            </form>
              <p className="mt-2 text-xs text-ink-soft">{t.panel.providerNote}</p>
            </div>
          </section>
        ) : me ? (
          <p data-tour="provider" className="mt-4 flex flex-wrap items-center gap-3 text-sm text-ink-soft">
            <KeyRound className="size-3.5" aria-hidden />
            {t.panel.providerSaved}
            <button type="button" onClick={() => setEditKey(true)} className="label min-h-11 px-2 text-ink-soft underline-offset-4 hover:text-ink hover:underline">
              {t.panel.providerChange}
            </button>
          </p>
        ) : null}
        {!isDeployed ? <p className="mt-3 border-l-2 border-pause pl-3 text-sm text-ink-soft">{t.panel.notDeployed}</p> : null}

        <div className="mt-8 flex flex-wrap items-end gap-x-6 gap-y-3">
          {isDeployed ? (
            <div
              data-tour="view"
              className="inline-flex gap-1 sm:gap-4"
              role="tablist"
            >
              {(["live", "sample", "story"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={cn(
                    "label relative min-h-11 whitespace-nowrap px-2 transition-colors duration-200 ease-soft sm:px-1",
                    view === v ? "text-ink" : "text-ink-soft hover:text-ink",
                  )}
                >
                  {t.panel.view[v]}
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-x-2 bottom-0 h-0.5 origin-left bg-ink transition-transform duration-300 ease-soft sm:inset-x-1",
                      view === v ? "scale-x-100" : "scale-x-0",
                    )}
                  />
                </button>
              ))}
            </div>
          ) : null}
          <p className="min-w-[14rem] flex-1 pb-2.5 text-sm text-ink-soft">
            {live
              ? t.panel.liveNote
              : view === "story"
                ? t.panel.storyNote
                : t.panel.sampleNote}
          </p>
          <Tour ready={mounted && rows.length > 0} />
        </div>

        {canSign && wallet && me ? (
          <div className="mt-5 flex flex-wrap gap-3">
            <Button
              variant="primary"
              onClick={() => setDrawer(drawer === "open" ? null : "open")}
            >
              <Plus className="size-4" aria-hidden />
              {t.panel.open.title}
            </Button>
            <Button
              variant="ghost"
              onClick={() => setDrawer(drawer === "cosign" ? null : "cosign")}
            >
              <PenLine className="size-4" aria-hidden />
              {t.panel.cosign.pasteTitle}
            </Button>
          </div>
        ) : null}

        {canSign && wallet && me && drawer ? (
          <Modal
            title={
              drawer === "open" ? t.panel.open.title : t.panel.cosign.pasteTitle
            }
            onClose={() => setDrawer(null)}
          >
            {drawer === "open" ? (
              <OpenForm
                me={me}
                knownMembers={knownMembers}
                onCancel={() => setDrawer(null)}
                onSubmit={async (input) => {
                  setDrawer(null);
                  await run(async () => {
                    const c = await makeContract(providerKey, payer);
                    return (await c.open(input)).built;
                  });
                }}
              />
            ) : (
              <CosignFinish
                onSign={async (partial) => {
                  setDrawer(null);
                  await run(async () => (await makeContract(providerKey, payer)).fromPartial(partial));
                }}
              />
            )}
          </Modal>
        ) : null}

        {tx ? (
          <TxBanner
            tx={tx}
            watching={watch !== null}
            onClose={() => setTx(null)}
          />
        ) : null}

        {live && protocol ? <BrakeBanner protocol={protocol} /> : null}

        {cosignFor && wallet && me ? (
          <Modal
            title={`${t.panel.cosign.title} · ${t.panel.actions[cosignFor.action]}`}
            onClose={() => setCosignFor(null)}
          >
            <CosignStart
              item={cosignFor}
              me={me}
              onCancel={() => setCosignFor(null)}
              onBuild={async (second) => {
                const signers = [me, second];
                const { a, action } = cosignFor;
                setCosignFor(null);
                await run(
                  async () => {
                    const c = await makeContract(providerKey, payer);
                    return action === "refund"
                      ? c.refund(a, signers)
                      : action === "approve"
                        ? c.approve(a, signers)
                        : c.setStatus(a, action === "pause" ? "Paused" : "Active", signers);
                  },
                  { partial: true },
                );
              }}
            />
          </Modal>
        ) : null}

        {view === "story" && mounted ? <Story now={now} /> : null}

        <div className={cn("mt-8", view === "story" && "hidden")}>
          {mounted && live && agreements === null ? (
            <div role="status" aria-label={t.panel.loading}>
              <p className="label mb-4 text-ink-soft">{t.panel.loading}</p>
              <ul className="border-b border-line">
                {[0, 1, 2].map((k) => (
                  <li key={k} className="border-t border-line py-10 pl-8">
                    <div className="h-2.5 w-24 animate-pulse rounded-full bg-wash" />
                    <div className="mt-6 h-11 w-52 animate-pulse rounded-lg bg-wash" />
                    <div className="mt-9 flex items-center gap-3">
                      <div className="size-7 animate-pulse rounded-full bg-wash" />
                      <div className="h-px flex-1 border-t border-dashed border-line" />
                      <div className="size-4 rounded-full border-2 border-line" />
                      <div className="h-px flex-1 border-t border-dashed border-line" />
                      <div className="size-4 rounded-full border-2 border-line" />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {mounted && rows.length === 0 && !(live && agreements === null) ? (
            <div className="border-y border-line py-21 text-center">
              <p className="display text-[clamp(1.8rem,4vw,2.6rem)] text-ink-soft">{t.panel.empty}</p>
            </div>
          ) : null}
          {mounted
            ? groups.map((g) =>
                g.rows.length > 0 ? (
                  <section key={g.key} className="mb-13">
                    <h2 className={cn("label mb-1 flex items-center gap-3", g.key === "mine" ? "text-accent" : "text-ink-soft")}>
                      {g.key === "mine" ? <span aria-hidden className="size-1.5 rounded-full bg-accent" /> : null}
                      {t.panel.groups[g.key]}
                      <span className="font-mono text-ink">{String(g.rows.length).padStart(2, "0")}</span>
                    </h2>
                    <ul className="border-b border-line">
                      {g.rows.map((r) => (
                        <AgreementRow
                          key={r.key}
                          tokenName={r.tokenName}
                          agreement={r.agreement}
                          lovelace={r.lovelace}
                          me={me}
                          now={now}
                          busy={tx?.phase === "building" || tx?.phase === "signing"}
                          live={live && Boolean(r.utxo)}
                          fresh={fresh.includes(r.tokenName)}
                          protocolPaused={live && protocol?.paused === true}
                          version={r.utxo?.version ?? 5}
                          onAction={canSign && r.utxo ? (act) => void onAction(r.utxo!, act) : undefined}
                        />
                      ))}
                    </ul>
                  </section>
                ) : null,
              )
            : null}
        </div>
      </div>
    </main>
  );
}

/** The global Settings brake, and any change to it that is already proposed. */
function BrakeBanner({ protocol }: { protocol: ProtocolState }) {
  const { t, fmt } = useT();
  const change = protocol.pending && protocol.pending.paused !== protocol.paused ? protocol.pending : null;
  if (!protocol.paused && !change) return null;
  return (
    <div className="mt-6 border-l-2 border-pause bg-pause/[0.06] py-4 pr-5 pl-4 text-sm" role="status">
      {protocol.paused ? (
        <>
          <p className="label text-pause">{t.panel.brake.title}</p>
          <p className="mt-2 text-ink-soft">{t.panel.brake.body}</p>
        </>
      ) : null}
      {change ? (
        <p className={cn("text-ink-soft", protocol.paused && "mt-2")}>
          {(change.paused ? t.panel.brake.pendingOn : t.panel.brake.pendingOff).replace("{date}", fmt.date(change.applyAfter))}
        </p>
      ) : null}
    </div>
  );
}

function TxBanner({
  tx,
  watching,
  onClose,
}: {
  tx: TxState;
  watching: boolean;
  onClose: () => void;
}) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  return (
    <div
      className={cn(
        "fixed inset-x-3 bottom-3 z-40 flex max-h-[70vh] items-start justify-between gap-4 overflow-y-auto rounded-2xl border bg-canvas p-5 text-sm shadow-2xl sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[26rem]",
        tx.phase === "error" && tx.error?.kind !== "declined"
          ? "border-danger/50 text-danger"
          : tx.confirmed
            ? "border-accent/50"
            : "border-line",
      )}
      role="status"
    >
      <div className="min-w-0 flex-1">
        {tx.phase === "building" || tx.phase === "signing" ? (
          <span className="inline-flex items-center gap-2">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {tx.phase === "building" ? t.panel.tx.building : t.panel.tx.signing}
          </span>
        ) : null}
        {tx.phase === "error" && tx.error ? (
          <div>
            <p>{t.panel.tx.errors[tx.error.kind]}</p>
            {tx.error.detail && tx.error.kind !== "declined" ? (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs opacity-80">{t.panel.tx.technical}</summary>
                <p className="mt-2 break-words font-mono text-xs opacity-80">{tx.error.detail}</p>
              </details>
            ) : null}
          </div>
        ) : null}
        {tx.phase === "sent" && tx.hash ? (
          <a
            href={explorer.tx(tx.hash)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-accent"
          >
            {t.panel.tx.sent} ·{" "}
            <span className="font-mono">{short(tx.hash)}</span>
            <ArrowUpRight className="size-4" aria-hidden />
          </a>
        ) : null}
        {tx.phase === "sent" && tx.hash ? (
          <p className="mt-2 flex items-center gap-2 text-ink-soft">
            {tx.confirmed ? (
              <>
                <Check className="size-4 text-accent" aria-hidden />
                {t.panel.tx.confirmed}
              </>
            ) : watching ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {t.panel.tx.waiting}
              </>
            ) : (
              t.panel.tx.slow
            )}
          </p>
        ) : null}
        {tx.phase === "sent" && tx.partial ? (
          <div>
            <p className="label text-ink-soft">{t.panel.cosign.title}</p>
            <textarea
              readOnly
              value={tx.partial}
              className="mt-3 h-24 w-full resize-none rounded-xl border border-line bg-surface p-3 font-mono text-[11px] text-ink-soft"
            />
            <Button
              className="mt-3"
              variant="ghost"
              onClick={() => {
                void navigator.clipboard.writeText(tx.partial!);
                setCopied(true);
              }}
            >
              <Copy className="size-4" aria-hidden />
              {copied ? t.panel.cosign.copied : t.panel.cosign.copy}
            </Button>
          </div>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="grid size-11 shrink-0 place-items-center text-ink-soft hover:text-ink"
        aria-label="Close"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}

function CosignStart({
  item,
  me,
  onCancel,
  onBuild,
}: {
  item: { a: AgreementUtxo; action: RowAction };
  me: string;
  onCancel: () => void;
  onBuild: (second: string) => void;
}) {
  const { t } = useT();
  const others = item.a.agreement.members.filter((m) => m !== me);
  const [second, setSecond] = useState(others[0] ?? "");
  return (
    <div>
      <p className="text-sm text-ink-soft">{t.panel.cosign.start}</p>
      <label className="mt-5 block text-xs text-ink-soft">
        {t.panel.cosign.second}
        <select
          value={second}
          onChange={(e) => setSecond(e.target.value)}
          className="mt-2 block min-h-11 w-full rounded-full border border-line bg-surface px-4 font-mono text-sm"
        >
          {others.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-5 flex gap-3">
        <Button variant="pause" onClick={() => onBuild(second)}>
          {t.panel.actions[item.action]}
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          <X className="size-4" aria-hidden />
        </Button>
      </div>
    </div>
  );
}

function CosignFinish({ onSign }: { onSign: (partial: string) => void }) {
  const { t } = useT();
  const [text, setText] = useState("");
  return (
    <div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t.panel.cosign.paste}
        className="mt-3 h-28 w-full resize-none rounded-2xl border border-line bg-surface p-4 font-mono text-[11px] outline-none focus:border-accent"
      />
      <Button
        className="mt-3"
        variant="ghost"
        disabled={text.trim() === ""}
        onClick={() => onSign(text)}
      >
        {t.panel.cosign.sign}
      </Button>
    </div>
  );
}

type OpenInput = Parameters<
  Awaited<ReturnType<typeof makeContract>>["open"]
>[0];

function OpenForm({
  me,
  knownMembers,
  onCancel,
  onSubmit,
}: {
  me: string;
  knownMembers: string[];
  onCancel: () => void;
  onSubmit: (i: OpenInput) => void;
}) {
  const { t, fmt } = useT();
  const toLocal = (ms: number) =>
    new Date(ms - new Date().getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
  const [executor, setExecutor] = useState("");
  const [members, setMembers] = useState("");
  const [threshold, setThreshold] = useState(2);
  const [requireApproval, setRequireApproval] = useState(false);
  const [ms, setMs] = useState([
    { ada: "5", at: toLocal(Date.now() + 5 * 60_000) },
    { ada: "5", at: toLocal(Date.now() + 15 * 60_000) },
  ]);
  const tooSmall =
    ms.some((m) => (Number(m.ada) || 0) < 1.5) || (Number(ms[ms.length - 1]?.ada) || 0) < 2.5;
  const [expires, setExpires] = useState(toLocal(Date.now() + 7 * 86_400_000));
  const total = ms.reduce((sum, m) => sum + (Number(m.ada) || 0), 0);
  const fillExample = () => {
    setExecutor(me);
    setMembers(
      [me, ...knownMembers.filter((k) => k !== me)].slice(0, 3).join(", "),
    );
    setThreshold(2);
    setMs([
      { ada: "3", at: toLocal(Date.now() + 5 * 60_000) },
      { ada: "3", at: toLocal(Date.now() + 10 * 60_000) },
    ]);
    setExpires(toLocal(Date.now() + 86_400_000));
  };
  const mini =
    "label min-h-8 rounded-full border border-line px-3 text-ink-soft transition-colors hover:border-accent hover:text-ink";
  const field =
    "mt-2 block min-h-11 w-full rounded-full border border-line bg-surface px-4 font-mono text-sm outline-none focus:border-accent";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          funder: me,
          executor: executor.trim(),
          members: members
            .split(",")
            .map((m) => m.trim())
            .filter(Boolean),
          threshold,
          milestones: ms.map((m) => ({
            amount: BigInt(Math.round(Number(m.ada) * 1_000_000)),
            unlockAt: new Date(m.at).getTime(),
          })),
          expireAt: new Date(expires).getTime(),
          requireApproval,
        });
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-wash p-3">
        <p className="min-w-0 flex-1 text-xs text-ink-soft">
          {t.panel.open.exampleNote}
        </p>
        <button type="button" onClick={fillExample} className={mini}>
          {t.panel.open.example}
        </button>
      </div>
      <label className="mt-5 block text-xs text-ink-soft">
        <span className="flex items-center justify-between gap-3">
          {t.panel.open.executor}
          <button
            type="button"
            onClick={() => setExecutor(me)}
            className={mini}
          >
            {t.panel.open.useMine}
          </button>
        </span>
        <input
          required
          value={executor}
          onChange={(e) => setExecutor(e.target.value)}
          className={field}
        />
      </label>
      <label className="mt-4 block text-xs text-ink-soft">
        {t.panel.open.members}
        <input
          required
          value={members}
          onChange={(e) => setMembers(e.target.value)}
          className={field}
        />
      </label>
      <label className="mt-4 block text-xs text-ink-soft">
        {t.panel.open.threshold}
        <span className="mt-2 flex gap-2">
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={threshold === n}
              onClick={() => setThreshold(n)}
              className={cn(
                "min-h-11 min-w-11 rounded-full border font-mono text-sm transition-colors",
                threshold === n
                  ? "border-accent bg-accent text-canvas"
                  : "border-line text-ink-soft hover:border-ink-soft",
              )}
            >
              {n}
            </button>
          ))}
        </span>
      </label>
      <p className="mt-2 text-xs text-ink-soft">{t.panel.open.jointNote}</p>
      <div className="mt-5 flex items-start justify-between gap-4 rounded-xl border border-line p-4">
        <span className="min-w-0 text-xs text-ink-soft">
          <span className="block text-sm text-ink">{t.panel.open.approval}</span>
          <span className="mt-1 block">{t.panel.open.approvalNote}</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={requireApproval}
          aria-label={t.panel.open.approval}
          onClick={() => setRequireApproval(!requireApproval)}
          className={cn(
            "relative mt-1 h-7 w-12 shrink-0 rounded-full border transition-colors",
            requireApproval ? "border-accent bg-accent" : "border-line bg-surface",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 size-5.5 rounded-full transition-transform",
              requireApproval ? "translate-x-5.5 bg-canvas" : "translate-x-0.5 bg-ink-soft",
            )}
          />
        </button>
      </div>
      <ol className="mt-5 space-y-3">
        {ms.map((m, i) => (
          <li key={i} className="grid grid-cols-[7rem_1fr] gap-3">
            <label className="text-xs text-ink-soft">
              {t.panel.open.milestone} {i + 1} · {t.panel.open.amount}
              <input
                value={m.ada}
                inputMode="decimal"
                onChange={(e) =>
                  setMs(
                    ms.map((x, j) =>
                      j === i ? { ...x, ada: e.target.value } : x,
                    ),
                  )
                }
                className={field}
              />
            </label>
            <label className="text-xs text-ink-soft">
              {t.panel.open.date}
              <input
                type="datetime-local"
                value={m.at}
                onChange={(e) =>
                  setMs(
                    ms.map((x, j) =>
                      j === i ? { ...x, at: e.target.value } : x,
                    ),
                  )
                }
                className={field}
              />
            </label>
          </li>
        ))}
      </ol>
      <Button
        className="mt-3"
        variant="quiet"
        onClick={() => setMs([...ms, { ada: "5", at: ms[ms.length - 1].at }])}
      >
        <Plus className="size-4" aria-hidden />
        {t.panel.open.add}
      </Button>
      {tooSmall ? (
        <p className="mt-3 border-l-2 border-pause pl-3 text-xs text-pause">{t.panel.open.minLast}</p>
      ) : null}
      <label className="mt-4 block text-xs text-ink-soft">
        {t.panel.open.expires}
        <input
          type="datetime-local"
          value={expires}
          onChange={(e) => setExpires(e.target.value)}
          className={field}
        />
      </label>
      <p className="mt-5 border-t border-line pt-4 text-sm text-ink-soft">
        {t.panel.open.summary
          .replace("{ada}", fmt.ada(total * 1_000_000))
          .replace("{n}", String(ms.length))}
      </p>
      <div className="mt-4 flex gap-3">
        <Button type="submit" variant="primary" disabled={tooSmall}>
          {t.panel.open.submit}
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          <X className="size-4" aria-hidden />
        </Button>
      </div>
    </form>
  );
}

/** A dialog over the panel: Esc or the backdrop closes it, and the page behind does not scroll. */
/** A 44px icon button whose name shows as a tooltip on hover and keyboard focus. */
function IconTip({
  label,
  onClick,
  active = false,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active || undefined}
      className={cn(
        "group relative grid size-11 place-items-center rounded-full border border-line text-ink-soft transition-colors hover:border-ink-soft hover:text-ink focus-visible:text-ink",
        active && "border-ink-soft text-ink",
      )}
    >
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute right-0 top-full z-30 mt-2 whitespace-nowrap rounded-md border border-line bg-canvas px-2.5 py-1 text-xs text-ink opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
      >
        {label}
      </span>
    </button>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  // The page re-renders every second (countdowns), handing a new onClose each time: keep the
  // latest in a ref so the effect below runs once per opening. Re-running it would move focus
  // back to the first field and scroll the form to the top while someone is typing.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.querySelector<HTMLElement>("input, textarea, button")?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, []);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-canvas/70 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={onClose}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-line bg-canvas p-5 shadow-2xl sm:max-w-xl sm:rounded-2xl sm:p-8"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="display text-2xl">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="grid size-11 place-items-center text-ink-soft hover:text-ink"
            aria-label="Close"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
