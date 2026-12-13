"use client";

import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { LinkButton, SectionTitle } from "@/components/ui";
import { site } from "@/lib/config";
import { useT } from "@/lib/i18n";
import { FlowStage } from "./flow-stage";

export function HowItWorks() {
  const { t } = useT();
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-8 px-5 pt-21">
      <SectionTitle label="01" title={t.flow.title} />
      <p className="mt-4 text-ink-soft md:ml-[15rem]">{t.flow.lead}</p>
      <div className="mt-13">
        <FlowStage />
      </div>
    </section>
  );
}

/** Four words with a line each, linking to where the docs explain them. */
export function Keywords() {
  const { t } = useT();
  return (
    <section className="mt-21 border-y border-line bg-surface">
      <div className="mx-auto max-w-6xl px-5 py-13">
        <p className="label text-ink-soft">{t.keywords.title}</p>
        <ul className="mt-8 grid gap-px overflow-hidden bg-line md:grid-cols-4">
          {t.keywords.items.map((item) => (
            <li key={item.k} className="bg-surface">
              <Link
                href={item.href}
                className="group flex h-full flex-col gap-3 py-5 pr-5 md:px-5 md:first:pl-0"
              >
                <span className="flex items-center justify-between font-display text-xl font-bold tracking-tight text-accent">
                  {item.k}
                  <ArrowUpRight className="size-4 text-ink-soft transition-transform duration-200 ease-soft group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden />
                </span>
                <span className="text-sm text-ink-soft">{item.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Roles() {
  const { t } = useT();
  return (
    <section className="mx-auto max-w-6xl px-5 py-21">
      <SectionTitle label="02" title={t.roles.title} />
      <ul className="mt-13 divide-y divide-line border-y border-line">
        {t.roles.items.map((r) => (
          <li key={r.name} className="grid gap-2 py-6 md:grid-cols-[13rem_1fr] md:gap-8">
            <span className="display text-[clamp(1.75rem,3.6vw,2.6rem)]">{r.name}</span>
            <span className="self-center text-lg text-ink-soft md:text-xl">{r.line}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Footer() {
  const { t } = useT();
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-13 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="display text-[clamp(2.2rem,6vw,4.5rem)]">
            {t.hero.line1}
            <br />
            <span className="text-accent">{t.hero.line2}</span>
          </p>
          <p className="mt-5 text-sm text-ink-soft">{t.footer.line}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a href={site.repo} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 px-3 text-sm text-ink-soft hover:text-ink">
            {t.footer.repo}
            <ArrowUpRight className="size-4" aria-hidden />
          </a>
          <a href={site.x} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 px-3 text-sm text-ink-soft hover:text-ink">
            @hitos_2026
            <ArrowUpRight className="size-4" aria-hidden />
          </a>
          <LinkButton href="/docs" variant="ghost">
            {t.footer.docs}
            <ArrowRight className="size-4" aria-hidden />
          </LinkButton>
        </div>
      </div>
    </footer>
  );
}
