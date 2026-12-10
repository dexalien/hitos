"use client";

import { useT, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function LangToggle() {
  const { lang, setLang } = useT();
  return (
    <div className="label flex items-center rounded-full border border-line p-0.5" role="group" aria-label="Language">
      {(["en", "es"] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={cn(
            "min-h-9 min-w-11 rounded-full px-2 transition-colors duration-200 ease-soft",
            lang === l ? "bg-ink text-canvas" : "text-ink-soft hover:text-ink",
          )}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
