"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";

/** Three short hints on first visit; dismissed for good once closed. */
export function Tour() {
  const { t } = useT();
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    if (window.localStorage.getItem("hitos.tour") !== "done") setStep(0);
  }, []);

  if (step === null) return null;
  const done = () => {
    window.localStorage.setItem("hitos.tour", "done");
    setStep(null);
  };
  const last = step === t.panel.tour.length - 1;

  return (
    <div className="mt-5 flex flex-wrap items-start gap-x-5 gap-y-2 rounded-2xl border border-accent/40 bg-accent/5 p-5" role="note">
      <span className="label pt-1 text-accent">
        {step + 1}/{t.panel.tour.length}
      </span>
      <p className="min-w-[12rem] flex-1 text-sm">{t.panel.tour[step]}</p>
      <button
        type="button"
        onClick={() => (last ? done() : setStep(step + 1))}
        className="label min-h-11 px-3 text-accent hover:text-ink"
      >
        {last ? t.panel.tourDone : t.panel.tourNext}
      </button>
      <button type="button" onClick={done} className="grid size-11 place-items-center text-ink-soft hover:text-ink" aria-label="Close">
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
