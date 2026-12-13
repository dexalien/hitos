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
export function actionsFor(
  a: Agreement,
  me: string | null,
  now: number,
  protocolPaused = false,
  version: 1 | 2 | 3 | 4 | 5 = 5,
): RowAction[] {
  if (!me) return [];
  const out: RowAction[] = [];
  const next = a.milestones[0];
  // From v4 on withdrawals close at the expiry.
  const open = version < 4 || now < a.expireAt;
  if (me === a.executor && a.status === "Active" && next && next.unlockAt <= now && open && !protocolPaused && !awaitingApproval(a)) out.push("withdraw");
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
  version = 5,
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
  /** Which deployment holds it: 1 to 4 are earlier ones, 5 the current. */
  version?: 1 | 2 | 3 | 4 | 5;
}) {
  const { t, fmt } = useT();
  const paused = a.status === "Paused";
  const actions = onAction ? actionsFor(a, me, now, protocolPaused, version) : [];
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

  // "30 ADA" → a big figure and a quiet unit.
  const [amountNum, amountUnit] = (() => {
    const str = fmt.ada(lovelace);
    const i = str.lastIndexOf(" ");
    return i > 0 ? [str.slice(0, i), str.slice(i + 1)] : [str, ""];
  })();
  // The status rail on the left edge: mint while it flows, amber while paused,
  // dashed mint while it waits for an approval.
  const rail = paused ? "pause" : needsApproval ? "approval" : "active";
  const tag = "label inline-flex items-center gap-1.5 text-ink-soft";

  return (
    <li
      ref={ref}
      className={cn(
        "relative scroll-mt-24 border-t border-line py-8 pl-5 transition-colors duration-700 ease-soft sm:py-10 sm:pl-8",
        fresh && "bg-accent/[0.04]",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-8 bottom-8 left-0 w-[3px] rounded-full sm:top-10 sm:bottom-10",
          rail === "pause" ? "bg-pause" : rail === "active" ? "bg-accent" : "",
          fresh && "shadow-[0_0_14px_var(--color-accent)]",
        )}
        style={
          rail === "approval"
            ? { backgroundImage: "repeating-linear-gradient(180deg, var(--color-accent) 0 6px, transparent 6px 11px)" }
            : undefined
        }
      />
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_16rem] md:gap-12">
        {/* What it is: state, money and the milestone line. */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span
              data-tour="status"
              className={cn("label inline-flex items-center gap-2 font-medium", paused ? "text-pause" : "text-accent")}
            >
              {/* The shape says the state too, not only the colour. */}
              {paused ? (
                <span aria-hidden className="inline-flex gap-[3px]">
                  <span className="h-2.5 w-[3px] bg-pause" />
                  <span className="h-2.5 w-[3px] bg-pause" />
                </span>
              ) : (
                <span aria-hidden className="size-2 rounded-full bg-accent" />
              )}
              {t.panel.status[a.status]}
            </span>
            {fresh ? <span className="label rounded-sm bg-accent px-1.5 py-0.5 text-canvas">{t.panel.new}</span> : null}
            {isAgent ? (
              <span className={cn(tag, "text-ink")}>
                <Bot className="size-3.5" aria-hidden />
                {t.panel.agent.badge}
              </span>
            ) : null}
            {a.requireApproval ? <span className={cn(tag, "text-accent")}>◇ {t.panel.approval.chip}</span> : null}
            {demo ? (
              <span title={t.panel.demoWallet} className={cn(tag, "cursor-help underline decoration-dashed decoration-line underline-offset-4")}>
                {t.panel.demoChip}
              </span>
            ) : null}
            {roles.length > 0 ? (
              <span className="label text-ink-soft md:ml-auto">
                {t.panel.youAre} <span className="text-ink">{roles.join(" · ")}</span>
              </span>
            ) : null}
          </div>

          <p className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-mono text-[clamp(2.6rem,7vw,3.6rem)] leading-none tracking-tight text-ink tabular-nums">
              {amountNum}
            </span>
            {amountUnit ? <span className="font-mono text-lg text-ink-soft">{amountUnit}</span> : null}
            <span className="label basis-full pt-2 text-ink-soft sm:basis-auto sm:pt-0 sm:pl-2">
              {t.panel.fields.locked} · {(a.milestones.length === 1 ? t.panel.leftOne : t.panel.leftMany).replace("{n}", String(a.milestones.length))}
            </span>
          </p>

          {/* Milestone line: the gates still ahead, the next one lit. */}
          <ol
            data-tour="milestones"
            className="mt-9 grid gap-0"
            style={{ gridTemplateColumns: `repeat(${Math.max(a.milestones.length, 1)}, minmax(0, 1fr))` }}
            aria-label={t.panel.fields.milestones}
          >
            {a.milestones.map((m, i) => {
              const isNext = i === 0;
              const unlocked = m.unlockAt <= now;
              const held = paused || protocolPaused;
              const last = i === a.milestones.length - 1;
              return (
                <li key={i} className="relative min-w-0 pr-3">
                  <div className="relative flex h-7 items-center">
                    {/* The track to the next gate: solid once this gate is open, dashed while it waits. */}
                    {!last ? (
                      <span
                        aria-hidden
                        className={cn(
                          "absolute top-1/2 right-0 left-7 -translate-y-1/2 border-t",
                          unlocked && !held && !(isNext && needsApproval) ? "border-accent/50" : "border-dashed border-line",
                        )}
                      />
                    ) : null}
                    {isNext && paused ? (
                      <span className="relative grid size-7 place-items-center rounded-full border-2 border-pause bg-pause/15">
                        <span aria-hidden className="inline-flex gap-[3px]">
                          <span className="h-2.5 w-[3px] bg-pause" />
                          <span className="h-2.5 w-[3px] bg-pause" />
                        </span>
                      </span>
                    ) : isNext && needsApproval ? (
                      <span className="relative grid size-7 place-items-center rounded-full border-2 border-dashed border-accent">
                        <span aria-hidden className="size-2 rotate-45 border border-accent" />
                      </span>
                    ) : isNext && unlocked ? (
                      <span
                        className={cn(
                          "relative size-7 rounded-full border-2",
                          held ? "border-pause bg-pause/80" : "border-accent bg-accent shadow-[0_0_0_6px_oklch(0.86_0.13_168/0.14)]",
                        )}
                      />
                    ) : isNext ? (
                      <span className="relative grid size-7 place-items-center rounded-full border-2 border-accent">
                        <span aria-hidden className="size-2 rounded-full bg-accent/60" />
                      </span>
                    ) : (
                      <span
                        className={cn(
                          "relative ml-1.5 size-4 rounded-full border-2",
                          unlocked ? (held ? "border-pause/70 bg-pause/40" : "border-accent/70 bg-accent/40") : "border-line bg-canvas",
                        )}
                      />
                    )}
                  </div>
                  <p className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className={cn("font-mono tabular-nums", isNext ? "text-base text-ink" : "text-sm text-ink-soft")}>{fmt.ada(m.amount)}</span>
                    {/* Every unlocked tranche says so in words, not only by the gate's fill. */}
                    {isNext && needsApproval && unlocked ? (
                      <span className="label text-[10px] text-accent">{t.panel.approval.short}</span>
                    ) : unlocked ? (
                      <span className={cn("label text-[10px]", held ? "text-pause" : "text-accent")}>{t.panel.dueShort}</span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-soft" title={fmt.date(m.unlockAt)}>
                    {/* Within two days the hour matters: two tranches on the same day must not read alike. */}
                    <span className="sm:hidden">
                      {Math.abs(m.unlockAt - now) < 2 * 86_400_000 ? fmt.dayTime(m.unlockAt) : fmt.day(m.unlockAt)}
                    </span>
                    <span className="hidden sm:inline">{fmt.date(m.unlockAt)}</span>
                  </p>
                </li>
              );
            })}
          </ol>
        </div>

        {/* What you can do: the main action first and large, the rest below it. */}
        <aside className="flex flex-col gap-4 border-t border-line pt-6 md:border-t-0 md:border-l md:pt-1 md:pl-8">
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
            <div>
              <p className="label text-ink-soft">{nextAmount}</p>
              <p className="mt-2 font-mono text-2xl leading-tight text-accent">{t.panel.withdrawIn.replace("{t}", left(next.unlockAt - now))}</p>
            </div>
          ) : null}
          {!waitingToWithdraw && primary.length === 0 && next && !paused && next.unlockAt > now ? (
            <div>
              <p className="label text-ink-soft">{t.panel.fields.next}</p>
              <p className="mt-2 font-mono text-2xl leading-tight text-ink">{t.panel.unlocksIn.replace("{t}", left(next.unlockAt - now))}</p>
            </div>
          ) : null}
          {!waitingToWithdraw && primary.length === 0 && next && !paused && next.unlockAt <= now && !heldByBrake && !needsApproval && me !== a.executor ? (
            <div>
              <p className="label text-accent">{t.panel.dueNow}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t.panel.dueNowNote.replace("{ada}", nextAmount)}</p>
            </div>
          ) : null}
          {needsApproval ? (
            <p className="border-l-2 border-dashed border-accent pl-3 text-sm leading-relaxed text-ink-soft">
              {t.panel.approval.waiting}
              {me === a.funder ? <span className="mt-1 block text-accent">{t.panel.approval.byFunder}</span> : null}
            </p>
          ) : null}
          {a.requireApproval && a.nextApproved && !paused ? <p className="text-sm text-accent">{t.panel.approval.approved}</p> : null}
          {paused && primary.length === 0 ? <p className="border-l-2 border-pause pl-3 text-sm leading-relaxed text-pause">{t.panel.pausedNote}</p> : null}
          {heldByBrake ? <p className="border-l-2 border-pause pl-3 text-sm leading-relaxed text-pause">{t.panel.brake.held}</p> : null}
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
        <p className={cn("mt-7 flex items-center gap-2 text-sm", paused ? "text-pause" : "text-ink-soft")}>
          <Bot className="size-4 shrink-0" aria-hidden />
          {paused ? t.panel.agent.paused : t.panel.agent.active}
        </p>
      ) : null}

      {/* Everything else, one click away. */}
      <button
        type="button"
        onClick={() => setDetails(!details)}
        aria-expanded={details}
        className="label mt-5 inline-flex min-h-11 items-center gap-2 text-ink-soft transition-colors duration-200 ease-soft hover:text-ink"
      >
        <ChevronDown className={cn("size-4 transition-transform duration-200 ease-soft", details && "rotate-180")} aria-hidden />
        {t.panel.details}
      </button>
      {details ? (
        <div className="mt-2 border-t border-dashed border-line pt-5">
          <dl data-tour="parties" className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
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
function History({ tokenName, version }: { tokenName: string; version: 1 | 2 | 3 | 4 | 5 }) {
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
        <div className="mt-2 rounded-xl bg-surface/50 p-4 sm:p-5">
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
