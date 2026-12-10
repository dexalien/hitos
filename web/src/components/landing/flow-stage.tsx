"use client";

import { Gavel, Landmark, Scroll, SlidersHorizontal, UserRound, type LucideIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/lib/dict-en";
import { useMdUp, useMounted } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type NodeId = keyof Dict["flow"]["nodes"];
type Chip = keyof Dict["flow"]["chips"];

const nodes: { id: NodeId; icon: LucideIcon; pos: [[number, number], [number, number]] }[] = [
  { id: "funder", icon: Landmark, pos: [[14, 26], [25, 12]] },
  { id: "hitos", icon: Scroll, pos: [[50, 50], [50, 46]] },
  { id: "executor", icon: UserRound, pos: [[86, 26], [75, 12]] },
  { id: "committee", icon: Gavel, pos: [[26, 80], [25, 84]] },
  { id: "settings", icon: SlidersHorizontal, pos: [[74, 80], [75, 84]] },
];

type Send = { from: NodeId; to: NodeId; chip: Chip; wait?: number };

const steps: { code: string; sends: Send[] }[] = [
  {
    code: "mint Open · lock",
    sends: [
      { from: "funder", to: "hitos", chip: "budget" },
      { from: "funder", to: "hitos", chip: "token", wait: 0.35 },
    ],
  },
  {
    code: "spend Withdraw",
    sends: [
      { from: "settings", to: "hitos", chip: "read" },
      { from: "hitos", to: "executor", chip: "tranche", wait: 0.4 },
    ],
  },
  { code: "spend Pause · 2/3", sends: [{ from: "committee", to: "hitos", chip: "pause" }] },
  { code: "pause_protocol = true", sends: [{ from: "settings", to: "hitos", chip: "brake" }] },
  {
    code: "spend Resume | Refund",
    sends: [
      { from: "committee", to: "hitos", chip: "resume" },
      { from: "hitos", to: "funder", chip: "refund", wait: 0.45 },
    ],
  },
];

const links: [NodeId, NodeId][] = [
  ["funder", "hitos"],
  ["hitos", "executor"],
  ["committee", "hitos"],
  ["settings", "hitos"],
];

const TRAVEL = 1;
const stepMs = (i: number) => (Math.max(...steps[i].sends.map((s) => s.wait ?? 0)) + TRAVEL + 0.3) * 1000;

const amberChips: Chip[] = ["pause", "brake"];

/**
 * The whole protocol in one diagram: who takes part, how they connect and what
 * travels at each step. It advances on its own; any step can be tapped.
 */
export function FlowStage() {
  const { t } = useT();
  const mounted = useMounted();
  const mdUp = useMdUp();
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [onScreen, setOnScreen] = useState(false);
  const still = useReducedMotion() ?? false;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const running = mounted && onScreen && !still;

  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => setStep((s) => (s + 1) % steps.length), stepMs(step));
    return () => clearTimeout(id);
  }, [running, step]);

  const view = mdUp ? 0 : 1;
  const center = (id: NodeId) => nodes.find((n) => n.id === id)!.pos[view];
  const [halfW, halfH] = mdUp ? [11, 9] : [21, 6];
  const segment = (a: NodeId, b: NodeId) => {
    const [x1, y1] = center(a);
    const [x2, y2] = center(b);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const k = Math.min(dx === 0 ? Infinity : halfW / Math.abs(dx), dy === 0 ? Infinity : halfH / Math.abs(dy), 0.45);
    return [x1 + dx * k, y1 + dy * k, x2 - dx * k, y2 - dy * k] as const;
  };

  const current = steps[step];
  const active = new Set(current.sends.flatMap((s) => [s.from, s.to]));
  const inUse = (a: NodeId, b: NodeId) =>
    current.sends.some((s) => (s.from === a && s.to === b) || (s.from === b && s.to === a));
  const amber = current.sends.some((s) => amberChips.includes(s.chip));

  return (
    <div ref={ref}>
      <div className="dots relative aspect-[3/4] overflow-hidden rounded-3xl border border-line md:aspect-[16/7]">
        <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {links.map(([a, b]) => {
            const [x1, y1] = center(a);
            const [x2, y2] = center(b);
            const on = inUse(a, b);
            return (
              <line
                key={`${a}-${b}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                vectorEffect="non-scaling-stroke"
                className={cn(
                  "transition-[stroke] duration-500 ease-soft",
                  on ? (amber ? "stroke-pause" : "stroke-accent") : "stroke-line",
                )}
                strokeWidth={on ? 1.5 : 1}
                strokeDasharray={on ? "0" : "4 5"}
              />
            );
          })}
        </svg>

        {mounted
          ? current.sends.map((s) => {
              const [x1, y1, x2, y2] = segment(s.from, s.to);
              const isAmber = amberChips.includes(s.chip);
              return (
                <motion.span
                  key={`${step}-${s.from}-${s.to}-${s.chip}-${view}`}
                  className={cn(
                    "absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full px-2.5 py-1 font-mono text-[11px] font-medium whitespace-nowrap text-canvas shadow-lg shadow-black/40",
                    isAmber ? "bg-pause" : "bg-accent",
                  )}
                  initial={{ left: `${x1}%`, top: `${y1}%`, opacity: 0 }}
                  animate={
                    still
                      ? { left: `${(x1 + x2) / 2}%`, top: `${(y1 + y2) / 2}%`, opacity: 1 }
                      : { left: [`${x1}%`, `${x2}%`], top: [`${y1}%`, `${y2}%`], opacity: [0, 1, 1, 0] }
                  }
                  transition={
                    still
                      ? { duration: 0 }
                      : {
                          duration: TRAVEL,
                          delay: s.wait ?? 0,
                          ease: [0.45, 0, 0.2, 1],
                          opacity: { duration: TRAVEL, delay: s.wait ?? 0, times: [0, 0.12, 0.85, 1] },
                        }
                  }
                >
                  {t.flow.chips[s.chip]}
                </motion.span>
              );
            })
          : null}

        {nodes.map((n) => {
          const [x, y] = n.pos[view];
          const on = active.has(n.id);
          const Icon = n.icon;
          const hue = on && amber && n.id !== "funder" && n.id !== "executor";
          return (
            <div
              key={n.id}
              className={cn(
                "absolute flex w-[44%] -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-2xl border bg-canvas p-2 sm:gap-3 sm:p-3 transition-[border-color,box-shadow] duration-500 ease-soft md:w-[20%] md:p-4",
                on
                  ? hue
                    ? "border-pause shadow-[0_0_32px_-6px_oklch(0.82_0.14_75/0.55)]"
                    : "border-accent shadow-[0_0_32px_-6px_oklch(0.86_0.13_168/0.5)]"
                  : "border-line",
              )}
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-lg sm:size-9 sm:rounded-xl transition-colors duration-500 ease-soft",
                  on ? (hue ? "bg-pause text-canvas" : "bg-accent text-canvas") : "bg-wash text-ink-soft",
                )}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold sm:text-sm">{t.flow.nodes[n.id].name}</span>
                <span className="hidden truncate text-xs text-ink-soft sm:block">{t.flow.nodes[n.id].role}</span>
              </span>
            </div>
          );
        })}
      </div>

      <ol className="mt-3 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((s, i) => {
          const on = i === step;
          return (
            <li key={s.code}>
              <button
                type="button"
                onClick={() => setStep(i)}
                aria-current={on ? "step" : undefined}
                className={cn(
                  "relative flex h-full min-h-20 w-full items-start gap-3 bg-canvas p-4 text-left transition-colors duration-300 ease-soft",
                  on ? "text-ink" : "text-ink-soft hover:text-ink",
                )}
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full font-mono text-xs transition-colors duration-300 ease-soft",
                    on ? "bg-ink text-canvas" : "bg-wash",
                  )}
                >
                  {i + 1}
                </span>
                <span>
                  <span className="block text-sm font-medium">{t.flow.steps[i]}</span>
                  <span className="mt-1 block font-mono text-[11px] text-ink-soft">{s.code}</span>
                </span>
                {on ? (
                  <span
                    key={`${step}-${running}`}
                    className={cn("absolute bottom-0 left-0 h-0.5", amber ? "bg-pause" : "bg-accent")}
                    style={running ? { animation: `fill ${stepMs(step)}ms linear forwards` } : { width: "100%" }}
                  />
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
