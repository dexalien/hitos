"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { en, type Dict } from "./dict-en";
import { es } from "./dict-es";

export type Lang = "en" | "es";
const dicts: Record<Lang, Dict> = { en, es };

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Dict;
  fmt: {
    ada: (lovelace: bigint | number) => string;
    date: (ms: number) => string;
    day: (ms: number) => string;
    dayTime: (ms: number) => string;
    num: (n: number) => string;
  };
};

const I18n = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem("hitos.lang");
    if (saved === "en" || saved === "es") setLangState(saved);
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    window.localStorage.setItem("hitos.lang", l);
    document.documentElement.lang = l;
  }, []);

  const value = useMemo<Ctx>(() => {
    const locale = lang === "es" ? "es-AR" : "en-US";
    const num = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
    const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
    const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
    const dayTime = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    return {
      lang,
      setLang,
      t: dicts[lang],
      fmt: {
        ada: (l) => `${num.format(Number(l) / 1_000_000)} ADA`,
        date: (ms) => date.format(new Date(ms)),
        day: (ms) => day.format(new Date(ms)),
        dayTime: (ms) => dayTime.format(new Date(ms)),
        num: (n) => num.format(n),
      },
    };
  }, [lang, setLang]);

  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

export function useT() {
  const ctx = useContext(I18n);
  if (!ctx) throw new Error("useT must be used inside I18nProvider");
  return ctx;
}
