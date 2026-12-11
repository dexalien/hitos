"use client";

import { ArrowUpRight, Copy, KeyRound, Plus, Wallet, X } from "lucide-react";
import type { BuiltTx } from "@meshsdk/core";
import { useCallback, useEffect, useMemo, useState } from "react";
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
import { assertTestnet, explainError, type ErrorKind, type Stage } from "@/lib/wallet-errors";
import { AgreementRow, type RowAction } from "./agreement-row";
import { Story } from "./story";
import { Tour } from "./tour";

type TxState = {
  phase: "building" | "signing" | "sent" | "error";
  hash?: string;
  error?: { kind: ErrorKind; detail: string };
  partial?: string;
};

const failed = (e: unknown, stage: Stage): TxState => ({ phase: "error", error: explainError(e, stage) });

const lovelaceOf = (a: AgreementUtxo) =>
  BigInt(a.utxo.output.amount.find((x) => x.unit === "lovelace")?.quantity ?? 0);

export function Panel() {
  const { t } = useT();
  // Dates depend on the clock and time zone of the browser: render rows only there.
  const mounted = useMounted();
  const [now, setNow] = useState(() => Date.now());
  const [providerKey, setProviderKey] = useState("");
  const [draftKey, setDraftKey] = useState("");
  const [wallets, setWallets] = useState<{ id: string; name: string; icon: string }[]>([]);
  const [wallet, setWallet] = useState<Cip30 | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [agreements, setAgreements] = useState<AgreementUtxo[] | null>(null);
  const [tx, setTx] = useState<TxState | null>(null);
  const [protocol, setProtocol] = useState<ProtocolState | null>(null);
  const [cosignFor, setCosignFor] = useState<{ a: AgreementUtxo; action: RowAction } | null>(null);
  const [showOpen, setShowOpen] = useState(false);
  const [view, setView] = useState<"live" | "sample" | "story">("live");

  useEffect(() => {
    const k = initialProviderKey();
    setProviderKey(k);
    setDraftKey(k);
    setWallets(installedWallets());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  // Reading needs nothing; signing needs a wallet and a provider key.
  const live = isDeployed && view === "live";
  const canSign = live && providerKey !== "";

  const refresh = useCallback(async () => {
    if (!live) return;
    // The brake is shown on its own: if Settings cannot be read, the list still loads.
    readProtocol()
      .then(setProtocol)
      .catch(() => setProtocol(null));
    try {
      const c = await makeContract(providerKey, wallet);
      setAgreements(await c.listAgreements());
    } catch (e) {
      setTx(failed(e, "read"));
    }
  }, [live, providerKey, wallet]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const connect = async (id: string) => {
    try {
      const api = await enableWallet(id);
      await assertTestnet(api);
      setMe(paymentKeyHash(await api.getChangeAddress()));
      setWallet(api);
    } catch (e) {
      setTx(failed(e, "enable"));
    }
  };

  const saveKey = () => {
    window.localStorage.setItem(PROVIDER_STORAGE, draftKey.trim());
    setProviderKey(draftKey.trim());
  };

  /** Sign with the connected wallet and submit, or hand back a partial for a co-signer. */
  const run = async (build: () => Promise<BuiltTx>, opts: { partial?: boolean } = {}) => {
    if (!wallet) return;
    let stage: Stage = "build";
    try {
      setTx({ phase: "building" });
      // The user may have switched the wallet to mainnet after connecting.
      await assertTestnet(wallet);
      const built = await build();
      stage = "sign";
      setTx({ phase: "signing" });
      await built.sign({ signers: [wallet as never] });
      if (opts.partial) {
        setTx({ phase: "sent", partial: built.partialTx });
        return;
      }
      stage = "submit";
      await built.submit();
      setTx({ phase: "sent", hash: built.txHash });
      setTimeout(() => void refresh(), 20_000);
    } catch (e) {
      setTx(failed(e, stage));
    }
  };

  const onAction = async (a: AgreementUtxo, action: RowAction) => {
    if (action === "pause" || action === "resume" || action === "refund") {
      setCosignFor({ a, action });
      return;
    }
    await run(async () => {
      const c = await makeContract(providerKey, wallet);
      return action === "withdraw" ? c.withdraw(a) : c.expire(a);
    });
  };

  const rows = useMemo(() => {
    if (live) {
      return (agreements ?? []).map((a) => ({ key: a.tokenName, tokenName: a.tokenName, agreement: a.agreement, lovelace: lovelaceOf(a), utxo: a }));
    }
    return sampleAgreements(now).map((s) => ({ key: s.tokenName, ...s, utxo: null }));
  }, [live, agreements, now]);

  return (
    <main className="pb-21">
      <SiteNav />
      <div className="mx-auto max-w-6xl px-5">
        <header className="flex flex-col gap-8 py-13 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="label text-ink-soft">{live ? "preprod" : t.panel.sample}</p>
            <h1 className="display mt-3 text-[clamp(2.4rem,6vw,4.5rem)]">{t.panel.title}</h1>
          </div>
          <div data-tour="wallet" className="flex flex-wrap items-center gap-3">
            {me ? (
              <span className="label inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-ink-soft">
                <span className="size-1.5 rounded-full bg-accent" />
                {t.panel.yourKey} <span className="font-mono normal-case tracking-normal text-ink">{short(me, 6, 4)}</span>
              </span>
            ) : wallets.length > 0 ? (
              wallets.map((w) => (
                <Button key={w.id} variant="primary" onClick={() => void connect(w.id)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={w.icon} alt="" className="size-4" />
                  {t.panel.connect} · {w.name}
                </Button>
              ))
            ) : (
              <span className="inline-flex items-center gap-2 text-sm text-ink-soft">
                <Wallet className="size-4" aria-hidden />
                {t.panel.noWallet}
              </span>
            )}
          </div>
        </header>

        {/* Provider key: supplied by whoever runs the app. */}
        <section data-tour="provider" className="grid gap-3 border-y border-line py-5 md:grid-cols-[13rem_1fr] md:gap-8">
          <p className="label flex items-center gap-2 pt-3 text-ink-soft">
            <KeyRound className="size-3.5" aria-hidden />
            {t.panel.provider}
          </p>
          <div>
            <form
              className="flex flex-wrap gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                saveKey();
              }}
            >
              <input
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="preprod… / Koios token"
                type="password"
                autoComplete="off"
                className="min-h-11 flex-1 rounded-full border border-line bg-surface px-4 font-mono text-sm outline-none focus:border-accent"
              />
              <Button type="submit" variant="ghost">
                {t.panel.providerSave}
              </Button>
            </form>
            <p className="mt-2 text-xs text-ink-soft">{t.panel.providerNote}</p>
            {!isDeployed ? <p className="mt-3 border-l-2 border-pause pl-3 text-sm text-ink-soft">{t.panel.notDeployed}</p> : null}
          </div>
        </section>

        <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
          {isDeployed ? (
            <div data-tour="view" className="inline-flex rounded-full border border-line p-1" role="tablist">
              {(["live", "sample", "story"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={cn(
                    "label min-h-9 rounded-full px-4 transition-colors duration-200 ease-soft",
                    view === v ? "bg-ink text-canvas" : "text-ink-soft hover:text-ink",
                  )}
                >
                  {t.panel.view[v]}
                </button>
              ))}
            </div>
          ) : null}
          <p className="flex-1 text-sm text-ink-soft">{live ? t.panel.liveNote : view === "story" ? t.panel.storyNote : t.panel.sampleNote}</p>
          <Tour ready={mounted && rows.length > 0} />
        </div>


        {live && protocol ? <BrakeBanner protocol={protocol} /> : null}

        {tx ? <TxBanner tx={tx} onClose={() => setTx(null)} /> : null}

        {cosignFor && wallet && me ? (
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
                  const c = await makeContract(providerKey, wallet);
                  return action === "refund"
                    ? c.refund(a, signers)
                    : c.setStatus(a, action === "pause" ? "Paused" : "Active", signers);
                },
                { partial: true },
              );
            }}
          />
        ) : null}

        {view === "story" && mounted ? <Story now={now} /> : null}

        <ul className={cn("mt-5", view === "story" && "hidden")}>
          {mounted && live && agreements === null ? <li className="py-13 text-ink-soft">{t.panel.loading}</li> : null}
          {mounted && rows.length === 0 && !(live && agreements === null) ? <li className="py-13 text-ink-soft">{t.panel.empty}</li> : null}
          {(mounted ? rows : []).map((r) => (
            <AgreementRow
              key={r.key}
              tokenName={r.tokenName}
              agreement={r.agreement}
              lovelace={r.lovelace}
              me={me}
              now={now}
              busy={tx?.phase === "building" || tx?.phase === "signing"}
              live={live && Boolean(r.utxo)}
              protocolPaused={live && protocol?.paused === true}
              onAction={canSign && r.utxo ? (act) => void onAction(r.utxo!, act) : undefined}
            />
          ))}
        </ul>

        {canSign && wallet && me ? (
          <div className="mt-13 grid gap-13 lg:grid-cols-2">
            <div>
              {showOpen ? (
                <OpenForm
                  me={me}
                  onCancel={() => setShowOpen(false)}
                  onSubmit={async (input) => {
                    setShowOpen(false);
                    await run(async () => {
                      const c = await makeContract(providerKey, wallet);
                      return (await c.open(input)).built;
                    });
                  }}
                />
              ) : (
                <Button variant="ghost" onClick={() => setShowOpen(true)}>
                  <Plus className="size-4" aria-hidden />
                  {t.panel.open.title}
                </Button>
              )}
            </div>
            <CosignFinish
              onSign={async (partial) => {
                await run(async () => (await makeContract(providerKey, wallet)).fromPartial(partial));
              }}
            />
          </div>
        ) : null}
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
    <div className="mt-5 rounded-2xl border border-pause/50 p-5 text-sm" role="status">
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

function TxBanner({ tx, onClose }: { tx: TxState; onClose: () => void }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  return (
    <div
      className={cn(
        "mt-5 flex items-start justify-between gap-5 rounded-2xl border p-5 text-sm",
        tx.phase === "error" && tx.error?.kind !== "declined" ? "border-danger/50 text-danger" : "border-line",
      )}
      role="status"
    >
      <div className="min-w-0 flex-1">
        {tx.phase === "building" ? t.panel.tx.building : null}
        {tx.phase === "signing" ? t.panel.tx.signing : null}
        {tx.phase === "error" && tx.error ? (
          <div>
            <p>{t.panel.tx.errors[tx.error.kind]}</p>
            {tx.error.detail && tx.error.kind !== "declined" ? (
              <p className="mt-2 break-words font-mono text-xs opacity-80">{tx.error.detail}</p>
            ) : null}
          </div>
        ) : null}
        {tx.phase === "sent" && tx.hash ? (
          <a href={explorer.tx(tx.hash)} className="inline-flex items-center gap-2 text-accent">
            {t.panel.tx.sent} · <span className="font-mono">{short(tx.hash)}</span>
            <ArrowUpRight className="size-4" aria-hidden />
          </a>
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
      <button type="button" onClick={onClose} className="grid size-11 shrink-0 place-items-center text-ink-soft hover:text-ink" aria-label="Close">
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
    <div className="mt-5 rounded-2xl border border-pause/40 p-5">
      <p className="label text-pause">
        {t.panel.cosign.title} · {t.panel.actions[item.action]}
      </p>
      <p className="mt-3 text-sm text-ink-soft">{t.panel.cosign.start}</p>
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
      <p className="label text-ink-soft">{t.panel.cosign.pasteTitle}</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t.panel.cosign.paste}
        className="mt-3 h-28 w-full resize-none rounded-2xl border border-line bg-surface p-4 font-mono text-[11px] outline-none focus:border-accent"
      />
      <Button className="mt-3" variant="ghost" disabled={text.trim() === ""} onClick={() => onSign(text)}>
        {t.panel.cosign.sign}
      </Button>
    </div>
  );
}

type OpenInput = Parameters<Awaited<ReturnType<typeof makeContract>>["open"]>[0];

function OpenForm({ me, onCancel, onSubmit }: { me: string; onCancel: () => void; onSubmit: (i: OpenInput) => void }) {
  const { t } = useT();
  const toLocal = (ms: number) => new Date(ms - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  const [executor, setExecutor] = useState("");
  const [members, setMembers] = useState("");
  const [threshold, setThreshold] = useState(2);
  const [ms, setMs] = useState([
    { ada: "5", at: toLocal(Date.now() + 5 * 60_000) },
    { ada: "5", at: toLocal(Date.now() + 15 * 60_000) },
  ]);
  const [expires, setExpires] = useState(toLocal(Date.now() + 7 * 86_400_000));
  const field = "mt-2 block min-h-11 w-full rounded-full border border-line bg-surface px-4 font-mono text-sm outline-none focus:border-accent";

  return (
    <form
      className="rounded-2xl border border-line p-5"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          funder: me,
          executor: executor.trim(),
          members: members.split(",").map((m) => m.trim()).filter(Boolean),
          threshold,
          milestones: ms.map((m) => ({
            amount: BigInt(Math.round(Number(m.ada) * 1_000_000)),
            unlockAt: new Date(m.at).getTime(),
          })),
          expireAt: new Date(expires).getTime(),
        });
      }}
    >
      <p className="label text-ink-soft">{t.panel.open.title}</p>
      <label className="mt-5 block text-xs text-ink-soft">
        {t.panel.open.executor}
        <input required value={executor} onChange={(e) => setExecutor(e.target.value)} className={field} />
      </label>
      <label className="mt-4 block text-xs text-ink-soft">
        {t.panel.open.members}
        <input required value={members} onChange={(e) => setMembers(e.target.value)} className={field} />
      </label>
      <label className="mt-4 block text-xs text-ink-soft">
        {t.panel.open.threshold}
        <input type="number" min={1} max={3} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className={field} />
      </label>
      <ol className="mt-5 space-y-3">
        {ms.map((m, i) => (
          <li key={i} className="grid grid-cols-[5rem_1fr] gap-3">
            <label className="text-xs text-ink-soft">
              {t.panel.open.milestone} {i + 1} · {t.panel.open.amount}
              <input
                value={m.ada}
                inputMode="decimal"
                onChange={(e) => setMs(ms.map((x, j) => (j === i ? { ...x, ada: e.target.value } : x)))}
                className={field}
              />
            </label>
            <label className="text-xs text-ink-soft">
              {t.panel.open.date}
              <input
                type="datetime-local"
                value={m.at}
                onChange={(e) => setMs(ms.map((x, j) => (j === i ? { ...x, at: e.target.value } : x)))}
                className={field}
              />
            </label>
          </li>
        ))}
      </ol>
      <Button className="mt-3" variant="quiet" onClick={() => setMs([...ms, { ada: "5", at: ms[ms.length - 1].at }])}>
        <Plus className="size-4" aria-hidden />
        {t.panel.open.add}
      </Button>
      <label className="mt-4 block text-xs text-ink-soft">
        {t.panel.open.expires}
        <input type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} className={field} />
      </label>
      <div className="mt-5 flex gap-3">
        <Button type="submit" variant="primary">
          {t.panel.open.submit}
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          <X className="size-4" aria-hidden />
        </Button>
      </div>
    </form>
  );
}
