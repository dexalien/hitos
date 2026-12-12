"use client";

import { ArrowUpRight, Bot, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Agreement } from "@/lib/chain";
import { agentKeys, demoKeys, explorer, hitosDeployments } from "@/lib/config";
import { useT } from "@/lib/i18n";
import { cn, short } from "@/lib/utils";

export type RowAction = "withdraw" | "approve" | "pause" | "resume" | "refund" | "expire";

/** Approval mode is on and the next milestone has not been approved yet. */
export const awaitingApproval = (a: Agreement) => Boolean(a.requireApproval) && !a.nextApproved;

/** Time left as a short label: "45 s", "4 min 10 s", "3 h", "2 d". */
function left(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  if (s < 600) return `${Math.floor(s / 60)} min ${s % 60} s`;
  if (s < 3600) return `${Math.round(s / 60)} min`;
  if (s < 86_400) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86_400)} d`;
}

/**
 * Which actions the connected key can take on this agreement right now.
 * `protocolPaused` is the global Settings brake: the validator refuses every
 * Withdraw while it is on, so the button is not offered.
 */
export function actionsFor(a: Agreement, me: string | null, now: number, protocolPaused = false): RowAction[] {
  if (!me) return [];
  const out: RowAction[] = [];
  const next = a.milestones[0];
  if (me === a.executor && a.status === "Active" && next && next.unlockAt <= now && !protocolPaused && !awaitingApproval(a)) out.push("withdraw");
  if (next && a.status === "Active" && awaitingApproval(a) && (me === a.funder || a.members.includes(me))) out.push("approve");
  if (a.members.includes(me)) out.push(...(a.status === "Active" ? (["pause"] as const) : (["resume", "refund"] as const)));
  if (me === a.funder && a.expireAt < now) out.push("expire");
  return out;
}

/** One agreement: status, its milestone line, the parties and what the viewer can do. */
export function AgreementRow({
  tokenName,
  agreement: a,
  lovelace,
  me,
  now,
  onAction,
  fresh,
  busy,
  live,
  protocolPaused = false,
  version = 3,
}: {
  tokenName: string;
  agreement: Agreement;
  lovelace: bigint;
  me: string | null;
  now: number;
  onAction?: (action: RowAction) => void;
  busy?: boolean;
  /** Real on-chain agreement: its history can be read. */
  live?: boolean;
  /** Changed by the transaction just submitted: highlighted and scrolled to. */
  fresh?: boolean;
  /** The global Settings brake is on: nobody can withdraw. */
  protocolPaused?: boolean;
  /** Which deployment holds it: 1 and 2 are earlier ones, 3 the current. */
  version?: 1 | 2 | 3;
}) {
  const { t, fmt } = useT();
  const paused = a.status === "Paused";
  const actions = onAction ? actionsFor(a, me, now, protocolPaused) : [];
  const isAgent = agentKeys.includes(a.executor);
  // Every role on the demo committee's test wallet: say so, so nobody reads it as three people.
  const demo = a.members.every((k) => demoKeys.includes(k)) && demoKeys.includes(a.funder);
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (fresh) ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [fresh]);
  const roles = me
    ? [
        me === a.funder && t.panel.roles.funder,
        me === a.executor && t.panel.roles.executor,
        a.members.includes(me) && t.panel.roles.member,
      ].filter(Boolean)
    : [];
  const next = a.milestones[0];
  // A tranche is due but the global brake holds it: say so to everyone, not only the executor,
  // so nobody reads the card as collectable.
  const heldByBrake = protocolPaused && !paused && next !== undefined && next.unlockAt <= now;
  const waitingToWithdraw = Boolean(onAction) && me === a.executor && a.status === "Active" && next && next.unlockAt > now;
  const policy = hitosDeployments.find((d) => d.version === version)?.hitos.policyId ?? null;
  const unit = policy ? policy + tokenName : null;
  const needsApproval = awaitingApproval(a) && next !== undefined && !paused;

  const who = (key: string) => (
    <span className={cn("font-mono text-xs", key === me ? "text-accent" : "text-ink-soft")}>
      {short(key, 6, 4)}
      {key === me ? ` · ${t.panel.you}` : ""}
    </span>
  );

  const [details, setDetails] = useState(false);
  const primary = actions.filter((x) => x === "withdraw" || x === "resume" || x === "approve");
  const secondary = actions.filter((x) => x !== "withdraw" && x !== "resume" && x !== "approve");
  const nextAmount = next ? fmt.ada(next.amount) : "";

  return (
    <li
      ref={ref}
      className={cn(
        "scroll-mt-24 rounded-2xl border bg-surface/40 p-5 transition-colors duration-700 sm:p-6",
        fresh ? "border-accent/60 bg-accent/5" : "border-line",
      )}
    >
      <div className="grid gap-6 md:grid-cols-[1fr_15rem] md:gap-8">
        {/* What it is: state, money and the milestone line. */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              data-tour="status"
              className={cn("label rounded-full px-2.5 py-1", paused ? "bg-pause/15 text-pause" : "bg-accent/15 text-accent")}
            >
              {t.panel.status[a.status]}
            </span>
            {fresh ? <span className="label rounded-full bg-accent px-2.5 py-1 text-canvas">{t.panel.new}</span> : null}
            {isAgent ? (
              <span className="label inline-flex items-center gap-1 rounded-full bg-wash px-2.5 py-1 text-ink">
                <Bot className="size-3" aria-hidden />
                {t.panel.agent.badge}
              </span>
            ) : null}
            {demo ? (
              <span title={t.panel.demoWallet} className="label cursor-help rounded-full border border-dashed border-line px-2.5 py-1 text-ink-soft">
                {t.panel.demoChip}
              </span>
            ) : null}
            {a.requireApproval ? (
              <span className="label rounded-full border border-accent/50 px-2.5 py-1 text-accent">{t.panel.approval.chip}</span>
            ) : null}
            {roles.length > 0 ? (
              <span className="label rounded-full border border-line px-2.5 py-1 text-ink-soft">
                {t.panel.youAre} {roles.join(" · ")}
              </span>
            ) : null}
          </div>

          <p className="mt-4 flex items-baseline gap-3">
            <span className="font-mono text-3xl text-ink">{fmt.ada(lovelace)}</span>
            <span className="text-sm text-ink-soft">
              {t.panel.fields.locked} · {(a.milestones.length === 1 ? t.panel.leftOne : t.panel.leftMany).replace("{n}", String(a.milestones.length))}
            </span>
          </p>

          {/* Milestone line: what is left, the next one highlighted. */}
          <ol data-tour="milestones" className="mt-6 flex items-center gap-0" aria-label={t.panel.fields.milestones}>
            {a.milestones.map((m, i) => {
              const isNext = i === 0;
              const unlocked = m.unlockAt <= now;
              return (
                <li key={i} className="flex min-w-0 flex-1 items-center">
                  <div className="flex min-w-0 flex-col items-start gap-2">
                    <span
                      className={cn(
                        "size-3.5 rounded-full border-2",
                        isNext && paused
                          ? "border-pause bg-pause"
                          : isNext && unlocked
                            ? "border-accent bg-accent"
                            : isNext
                              ? "border-accent"
                              : unlocked
                                ? "border-accent bg-accent/30"
                                : "border-line",
                      )}
                    />
                    <span className="flex items-baseline gap-2">
                      <span className={cn("font-mono text-xs", isNext ? "text-ink" : "text-ink-soft")}>{fmt.ada(m.amount)}</span>
                      {/* Every unlocked tranche says so in words, not only by the dot's fill. */}
                      {unlocked ? (
                        <span className={cn("label text-[10px]", paused || protocolPaused ? "text-pause" : "text-accent")}>
                          · {t.panel.dueShort}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-[11px] text-ink-soft" title={fmt.date(m.unlockAt)}>
                      {/* Within two days the hour matters: two tranches on the same day must not read alike. */}
                      <span className="sm:hidden">
                        {Math.abs(m.unlockAt - now) < 2 * 86_400_000 ? fmt.dayTime(m.unlockAt) : fmt.day(m.unlockAt)}
                      </span>
                      <span className="hidden sm:inline">{fmt.date(m.unlockAt)}</span>
                    </span>
                  </div>
                  {i < a.milestones.length - 1 ? <span className="mx-3 mb-10 h-px flex-1 bg-line" /> : null}
                </li>
              );
            })}
          </ol>
        </div>

        {/* What you can do: the main action first and large, the rest below it. */}
        <aside className="flex flex-col gap-3 md:border-l md:border-line md:pl-8">
          {primary.map((act) => (
            <button
              key={act}
              type="button"
              disabled={busy}
              onClick={() => onAction?.(act)}
              className="inline-flex min-h-13 w-full items-center justify-center rounded-full bg-accent px-5 text-base font-medium text-canvas transition-colors duration-200 ease-soft hover:bg-accent-deep disabled:bg-wash disabled:text-ink-soft"
            >
              {act === "withdraw" ? t.panel.withdrawAmount.replace("{ada}", nextAmount) : t.panel.actions[act]}
            </button>
          ))}
          {waitingToWithdraw ? (
            <div className="rounded-2xl border border-dashed border-accent/50 px-4 py-3 text-center">
              <p className="text-sm text-accent">{t.panel.withdrawIn.replace("{t}", left(next.unlockAt - now))}</p>
              <p className="mt-1 text-xs text-ink-soft">{nextAmount}</p>
            </div>
          ) : null}
          {!waitingToWithdraw && primary.length === 0 && next && !paused && next.unlockAt > now ? (
            <p className="text-sm text-ink-soft">
              {t.panel.fields.next}
              <span className="mt-1 block text-accent">{t.panel.unlocksIn.replace("{t}", left(next.unlockAt - now))}</span>
            </p>
          ) : null}
          {!waitingToWithdraw && primary.length === 0 && next && !paused && next.unlockAt <= now && !heldByBrake && !needsApproval && me !== a.executor ? (
            <p className="text-sm text-ink-soft">
              {t.panel.dueNow}
              <span className="mt-1 block text-accent">{t.panel.dueNowNote.replace("{ada}", nextAmount)}</span>
            </p>
          ) : null}
          {needsApproval ? (
            <p className="border-l-2 border-accent pl-3 text-sm text-ink-soft">
              {t.panel.approval.waiting}
              {me === a.funder ? <span className="mt-1 block text-accent">{t.panel.approval.byFunder}</span> : null}
            </p>
          ) : null}
          {a.requireApproval && a.nextApproved && !paused ? <p className="text-sm text-accent">{t.panel.approval.approved}</p> : null}
          {paused && primary.length === 0 ? <p className="text-sm text-pause">{t.panel.pausedNote}</p> : null}
          {heldByBrake ? <p className="border-l-2 border-pause pl-3 text-sm text-pause">{t.panel.brake.held}</p> : null}
          {secondary.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {secondary.map((act) => (
                <button
                  key={act}
                  type="button"
                  disabled={busy}
                  onClick={() => onAction?.(act)}
                  className={cn(
                    "inline-flex min-h-11 flex-1 items-center justify-center rounded-full px-4 text-sm transition-colors duration-200 ease-soft disabled:opacity-40",
                    act === "pause" ? "border border-pause/60 text-pause hover:bg-pause/10" : "border border-line text-ink hover:border-ink-soft",
                  )}
                >
                  {t.panel.actions[act]}
                </button>
              ))}
            </div>
          ) : null}
        </aside>
      </div>

      {isAgent ? (
        <p className={cn("mt-5 flex items-center gap-2 text-sm", paused ? "text-pause" : "text-ink-soft")}>
          <Bot className="size-4 shrink-0" aria-hidden />
          {paused ? t.panel.agent.paused : t.panel.agent.active}
        </p>
      ) : null}

      {/* Everything else, one click away. */}
      <button
        type="button"
        onClick={() => setDetails(!details)}
        aria-expanded={details}
        className="label mt-4 inline-flex min-h-11 items-center gap-2 text-ink-soft transition-colors duration-200 ease-soft hover:text-ink"
      >
        <ChevronDown className={cn("size-4 transition-transform duration-200 ease-soft", details && "rotate-180")} aria-hidden />
        {t.panel.details}
      </button>
      {details ? (
        <div className="mt-2 border-t border-line pt-4">
          <dl data-tour="parties" className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex justify-between gap-3 sm:block">
              <dt className="label text-ink-soft">{t.panel.fields.funder}</dt>
              <dd className="sm:mt-1">{who(a.funder)}</dd>
            </div>
            <div className="flex justify-between gap-3 sm:block">
              <dt className="label text-ink-soft">{t.panel.fields.executor}</dt>
              <dd className="sm:mt-1">{who(a.executor)}</dd>
            </div>
            <div className="flex justify-between gap-3 sm:block">
              <dt className="label text-ink-soft">
                {t.panel.fields.committee} · {a.threshold}/{a.members.length}
              </dt>
              <dd className="flex flex-wrap gap-x-2 sm:mt-1">{a.members.map((m) => <span key={m}>{who(m)}</span>)}</dd>
            </div>
            <div className="flex justify-between gap-3 sm:block">
              <dt className="label text-ink-soft">{t.panel.fields.expires}</dt>
              <dd className="font-mono text-xs text-ink-soft sm:mt-1">{fmt.date(a.expireAt)}</dd>
            </div>
            <div className="flex justify-between gap-3 sm:col-span-2 sm:block lg:col-span-4">
              <dt className="label text-ink-soft">{t.panel.fields.token}</dt>
              <dd className="font-mono text-xs sm:mt-1">
                {unit ? (
                  <a href={explorer.policy(policy!)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-ink hover:text-accent">
                    {short(tokenName)}
                    <ArrowUpRight className="size-3" aria-hidden />
                  </a>
                ) : (
                  <span className="text-ink">{short(tokenName)}</span>
                )}
              </dd>
            </div>
          </dl>
          {demo ? (
            <p className="mt-4 text-xs text-ink-soft">{t.panel.demoWallet}</p>
          ) : null}
          {live ? <History tokenName={tokenName} version={version} /> : null}
        </div>
      ) : null}
    </li>
  );
}

type HistoryRow = { hash: string; time: number; action: string; mem: number; steps: number };

/** Every transaction that moved this agreement, decoded from the redeemer the validator ran. */
function History({ tokenName, version }: { tokenName: string; version: 1 | 2 | 3 }) {
  const { t, fmt } = useT();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  const [error, setError] = useState(false);

  const toggle = async () => {
    setOpen(!open);
    if (rows || open) return;
    try {
      const res = await fetch(`/api/history?token=${tokenName}&v=${version}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      setRows(await res.json());
    } catch {
      setError(true);
    }
  };

  const tone = (action: string) =>
    action === "Pause" ? "text-pause" : action === "Withdraw" || action === "Resume" ? "text-accent" : "text-ink";

  return (
    <div className="mt-5">
      <button
        type="button"
        onClick={() => void toggle()}
        aria-expanded={open}
        className="label inline-flex min-h-11 items-center gap-2 text-ink-soft transition-colors duration-200 ease-soft hover:text-ink"
      >
        <ChevronDown className={cn("size-4 transition-transform duration-200 ease-soft", open && "rotate-180")} aria-hidden />
        {t.panel.history.title}
      </button>
      {open ? (
        <div className="mt-2 rounded-2xl border border-line bg-surface/60 p-4 sm:p-5">
          {error ? <p className="text-sm text-danger">{t.panel.history.error}</p> : null}
          {!rows && !error ? <p className="text-sm text-ink-soft">{t.panel.history.loading}</p> : null}
          {rows ? (
            <ol className="relative space-y-4 border-l border-line pl-5">
              {rows.map((r) => (
                <li key={r.hash} className="relative">
                  <span className={cn("absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full border-2 border-canvas", r.action === "Pause" ? "bg-pause" : "bg-accent")} />
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className={cn("font-medium", tone(r.action))}>
                      {t.panel.history.actions[r.action as keyof typeof t.panel.history.actions] ?? r.action}
                    </span>
                    <span className="text-xs text-ink-soft">{fmt.date(r.time)}</span>
                    <a href={explorer.tx(r.hash)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-mono text-xs text-ink-soft hover:text-accent">
                      {short(r.hash)}
                      <ArrowUpRight className="size-3" aria-hidden />
                    </a>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-ink-soft">
                    {t.panel.history.budget} · {fmt.num(r.mem)} mem · {fmt.num(r.steps)} steps
                  </p>
                </li>
              ))}
            </ol>
          ) : null}
          <p className="mt-4 text-xs text-ink-soft">{t.panel.history.note}</p>
        </div>
      ) : null}
    </div>
  );
}
