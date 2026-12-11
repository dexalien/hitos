"use client";

import { HelpCircle, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const SEEN = "hitos.tour.v2";
const GAP = 12;
const CARD_H = 190;

type Rect = { top: number; left: number; width: number; height: number };

/**
 * First-visit guided tour: each step spotlights a real element of the panel
 * (marked with `data-tour="…"`) and puts a short label next to it. It never
 * covers the panel on its own: the "How it works" button starts it, and shows
 * a dot until the tour has been seen once. Steps whose element is not on
 * screen (for example the provider key before a wallet is connected) are skipped.
 */
export function Tour({ ready }: { ready: boolean }) {
  const { t } = useT();
  const all = t.panel.tour;
  const [steps, setSteps] = useState(all);
  const [unseen, setUnseen] = useState(false);
  const [step, setStep] = useState<number | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [view, setView] = useState({ w: 0, h: 0 });

  useEffect(() => {
    // `?tour=0` hides the hint dot, for screenshots and embeds.
    const off = new URLSearchParams(window.location.search).get("tour") === "0";
    setUnseen(!off && window.localStorage.getItem(SEEN) !== "done");
  }, []);

  const start = () => {
    setSteps(all.filter((x) => document.querySelector(`[data-tour="${x.target}"]`)));
    setStep(0);
  };

  const close = useCallback(() => {
    window.localStorage.setItem(SEEN, "done");
    setUnseen(false);
    setStep(null);
    setRect(null);
  }, []);

  const target = step === null ? null : (steps[step]?.target ?? null);

  // Bring the target into view, then follow it while the page scrolls or resizes.
  useLayoutEffect(() => {
    if (!target) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
    if (!el) {
      setRect(null);
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    const measure = () => {
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
      setView({ w: window.innerWidth, h: window.innerHeight });
    };
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    const id = window.setInterval(measure, 200); // smooth scroll settles over time
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      window.clearInterval(id);
    };
  }, [target]);

  useEffect(() => {
    if (step === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") setStep((s) => (s !== null && s < steps.length - 1 ? s + 1 : s));
      if (e.key === "ArrowLeft") setStep((s) => (s ? s - 1 : s));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, steps.length, close]);

  const replay = (
    <button
      type="button"
      onClick={start}
      disabled={!ready}
      className={cn(
        "label relative inline-flex min-h-11 items-center gap-2 rounded-full border px-4 transition-colors duration-200 ease-soft hover:border-ink-soft hover:text-ink",
        unseen ? "border-accent/60 text-ink" : "border-line text-ink-soft",
      )}
    >
      {unseen ? (
        <span className="absolute -top-0.5 -right-0.5 flex size-2.5" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:hidden" />
          <span className="relative inline-flex size-2.5 rounded-full bg-accent" />
        </span>
      ) : null}
      <HelpCircle className="size-4" aria-hidden />
      {t.panel.tourReplay}
    </button>
  );

  if (step === null || !rect) return replay;

  const s = steps[step];
  const last = step === steps.length - 1;
  const pad = 8;
  const cardW = Math.min(352, view.w - 32);
  const below = rect.top + rect.height + pad + GAP + CARD_H < view.h;
  const cardTop = below ? rect.top + rect.height + pad + GAP : Math.max(16, rect.top - pad - GAP - CARD_H);
  const cardLeft = Math.min(Math.max(16, rect.left), view.w - cardW - 16);

  return (
    <>
      {replay}
      <div className="fixed inset-0 z-50" aria-hidden onClick={close} />
      {/* Spotlight: a frame around the target, everything else dimmed. */}
      <div
        className="pointer-events-none fixed z-50 rounded-2xl border-2 border-accent transition-all duration-300 ease-soft motion-reduce:transition-none"
        style={{
          top: rect.top - pad,
          left: rect.left - pad,
          width: rect.width + pad * 2,
          height: rect.height + pad * 2,
          boxShadow: "0 0 0 9999px oklch(0.12 0.01 260 / 0.72)",
        }}
      />
      <div
        role="dialog"
        aria-label={s.title}
        className="fixed z-50 rounded-2xl border border-line bg-surface p-5 shadow-2xl transition-all duration-300 ease-soft motion-reduce:transition-none"
        style={{ top: cardTop, left: cardLeft, width: cardW }}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="label text-accent">
            {step + 1}/{steps.length} · {s.title}
          </p>
          <button type="button" onClick={close} className="-mt-3 -mr-3 grid size-11 place-items-center text-ink-soft hover:text-ink" aria-label={t.panel.tourSkip}>
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <p className="mt-2 text-sm leading-6 text-ink">{s.text}</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex gap-1" aria-hidden>
            {steps.map((_, i) => (
              <span key={i} className={cn("size-1.5 rounded-full", i === step ? "bg-accent" : "bg-line")} />
            ))}
          </div>
          <div className="flex gap-2">
            {step > 0 ? (
              <button type="button" onClick={() => setStep(step - 1)} className="label min-h-11 px-3 text-ink-soft hover:text-ink">
                {t.panel.tourBack}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => (last ? close() : setStep(step + 1))}
              className="label min-h-11 rounded-full bg-accent px-5 text-canvas hover:bg-accent-deep"
            >
              {last ? t.panel.tourDone : t.panel.tourNext}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
