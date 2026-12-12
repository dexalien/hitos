"use client";

import { Ban, Check, Pause, Play, RotateCcw } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import type { Agreement } from "@/lib/chain";
import { agentKeys } from "@/lib/config";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { AgreementRow } from "./agreement-row";

const ADA = 1_000_000n;
const STEP_MS = 4500;
const ease = [0.16, 1, 0.3, 1] as const;

type Frame = { status: Agreement["status"]; left: number; event: "open" | "withdraw" | "pause" | "rejected" | "resume" | "closed" };

// The agent run recorded on preprod (`just agent-demo`), replayed frame by frame.
// The frame from which each tranche is unlocked: the first before the agent's first withdrawal,
// the second right when the agent tries while paused, the third before its last withdrawal.
const UNLOCKS_AT_FRAME = [1, 3, 5];
const FRAMES: Frame[] = [
  { status: "Active", left: 3, event: "open" },
  { status: "Active", left: 2, event: "withdraw" },
  { status: "Paused", left: 2, event: "pause" },
  { status: "Paused", left: 2, event: "rejected" },
  { status: "Active", left: 2, event: "resume" },
  { status: "Active", left: 1, event: "withdraw" },
  { status: "Active", left: 0, event: "closed" },
];

/** An animated replay of the agent story: collect, get paused, get rejected, resume, finish. */
export function Story({ now }: { now: number }) {
  const { t, fmt } = useT();
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(!reduce);
  const steps = t.panel.story.steps;
  const frame = FRAMES[i];

  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => {
      if (i < FRAMES.length - 1) setI(i + 1);
      else setPlaying(false);
    }, STEP_MS);
    return () => window.clearTimeout(id);
  }, [i, playing]);

  const agreement = useMemo<Agreement>(() => {
    const h = (c: string) => c.repeat(28);
    const day = 86_400_000;
    // A tranche shows as unlocked only from the frame where the story unlocks it.
    const all = UNLOCKS_AT_FRAME.map((from, k) => ({
      amount: 3n * ADA,
      unlockAt: i >= from ? now - (3 - k) * day : now + (k + 1) * 7 * day,
    }));
    return {
      funder: h("f0"),
      executor: agentKeys[0] ?? h("a6"),
      members: [h("c1"), h("c2"), h("c3")],
      threshold: 2,
      milestones: all.slice(3 - Math.max(frame.left, 1)),
      expireAt: now + 60 * day,
      status: frame.status,
    };
  }, [frame, i, now]);

  const paid = 3 - frame.left;
  const restart = () => {
    setI(0);
    setPlaying(true);
  };

  return (
    <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_18rem]">
      <div className="min-w-0">
        {/* Caption for the current frame. */}
        <div className="min-h-28 border-b border-line pb-5">
          {/* The caption changes with the card, in one quick fade: no exit animation to wait for. */}
          <AnimatePresence initial={false}>
            <motion.div
              key={i}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease }}
            >
              <p className={cn("label", frame.event === "rejected" ? "text-danger" : frame.event === "pause" ? "text-pause" : "text-accent")}>
                {i + 1}/{FRAMES.length} · {steps[i].title}
              </p>
              <p className="mt-2 max-w-2xl text-lg leading-7">{steps[i].text}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="relative">
          <AnimatePresence>
            {frame.event === "rejected" ? (
              <motion.div
                key="rejected"
                initial={reduce ? false : { opacity: 0, x: 0 }}
                animate={reduce ? { opacity: 1 } : { opacity: 1, x: [0, -10, 10, -6, 6, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease }}
                className="mt-5 flex items-center gap-3 rounded-2xl border border-danger/50 bg-danger/10 p-4 text-sm text-danger"
                role="status"
              >
                <Ban className="size-5 shrink-0" aria-hidden />
                {t.panel.story.rejected}
              </motion.div>
            ) : null}
          </AnimatePresence>

          {frame.event === "closed" ? (
            <motion.div
              initial={reduce ? false : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, ease }}
              className="mt-5 border-y border-accent/40 bg-accent/[0.04] p-10 text-center"
            >
              <Check className="mx-auto size-8 text-accent" aria-hidden />
              <p className="mt-3 font-display text-2xl font-bold">{fmt.ada(9n * ADA)}</p>
              <p className="mt-2 text-ink-soft">{t.panel.story.closed}</p>
            </motion.div>
          ) : (
            <ul className="border-b border-line">
              <AgreementRow tokenName={"c96ae7cf275b9090413f4ad237407617e5a5810f3feb636662fdb6a09665a53b"} agreement={agreement} lovelace={BigInt(frame.left) * 3n * ADA} me={null} now={now} />
            </ul>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => (i === FRAMES.length - 1 && !playing ? restart() : setPlaying(!playing))}
            className="label inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-canvas hover:bg-accent-deep"
          >
            {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
            {playing ? t.panel.story.pause : t.panel.story.play}
          </button>
          <button type="button" onClick={restart} className="label inline-flex min-h-11 items-center gap-2 px-3 text-ink-soft hover:text-ink">
            <RotateCcw className="size-4" aria-hidden />
            {t.panel.story.restart}
          </button>
          <span className="ml-auto font-mono text-xs text-ink-soft">
            {t.panel.story.paid}: {fmt.ada(BigInt(paid) * 3n * ADA)}
          </span>
        </div>
      </div>

      {/* The ledger: every step, the current one lit, each one clickable. */}
      <ol className="relative space-y-1 border-l border-line pl-5 lg:mt-1">
        {steps.map((s, k) => (
          <li key={k} className="relative">
            <span
              className={cn(
                "absolute top-3.5 -left-[1.6rem] size-2.5 rounded-full border-2 border-canvas transition-colors duration-300",
                k > i ? "bg-line" : FRAMES[k].event === "rejected" ? "bg-danger" : FRAMES[k].event === "pause" ? "bg-pause" : "bg-accent",
              )}
            />
            <button
              type="button"
              onClick={() => {
                setI(k);
                setPlaying(false);
              }}
              className={cn(
                "min-h-11 w-full text-left text-sm transition-colors duration-200",
                k === i ? "font-medium text-ink" : k < i ? "text-ink-soft" : "text-ink-soft/60 hover:text-ink-soft",
              )}
            >
              {s.title}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
