"use client";

import { ArrowRight } from "lucide-react";
import { motion, useScroll, useTransform } from "motion/react";
import { SiteNav } from "@/components/site-nav";
import { LinkButton } from "@/components/ui";
import { explorer, facts, isDeployed, preprod } from "@/lib/config";
import { useMounted } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { short } from "@/lib/utils";
import { MilestoneCanvas } from "./milestone-canvas";

/**
 * Pinned cover: the milestone line stays in place and the rest of the page
 * scrolls up over it. Meanwhile the title drifts away and the line comes closer.
 */
export function Hero() {
  const mounted = useMounted();
  const { t, fmt } = useT();
  const { scrollY } = useScroll();
  const opacity = useTransform(scrollY, [0, 520], [1, 0]);
  const y = useTransform(scrollY, [0, 700], [0, -90]);
  const scale = useTransform(scrollY, [0, 700], [1, 0.94]);
  const art = useTransform(scrollY, [0, 900], [1, 1.18]);

  const ribbon: { k: string; v: string; href?: string }[] = [
    { k: t.ribbon.checks, v: fmt.num(facts.onChainChecks) },
    { k: t.ribbon.e2e, v: `${facts.e2eBranches}/${facts.e2eBranches}` },
    { k: t.ribbon.actions, v: fmt.num(facts.actions) },
    ...(isDeployed && preprod.hitos
      ? [
          { k: t.ribbon.validator, v: short(preprod.hitos.address, 12, 6), href: explorer.address(preprod.hitos.address) },
          { k: t.ribbon.policy, v: short(preprod.hitos.policyId), href: explorer.policy(preprod.hitos.policyId) },
        ]
      : [{ k: "preprod", v: t.ribbon.pending }]),
  ];

  return (
    <section className="sky sticky top-0 z-0 flex h-svh min-h-[40rem] flex-col overflow-hidden">
      <motion.div className="absolute inset-0 origin-bottom" style={mounted ? { scale: art } : undefined}>
        <MilestoneCanvas />
      </motion.div>

      <SiteNav />

      <motion.div
        className="relative mx-auto w-full max-w-6xl flex-1 px-5 pt-[8svh] sm:pt-[10svh]"
        style={mounted ? { opacity, y, scale } : undefined}
      >
        <p className="label animate-rise text-accent">{t.hero.eyebrow}</p>
        <h1
          className="display mt-5 animate-rise text-[clamp(2rem,min(9.4vw,15svh),8rem)]"
          style={{ animationDelay: "80ms" }}
        >
          {t.hero.line1}
          <br />
          <span className="text-accent">{t.hero.line2}</span>
        </h1>
        <div
          data-hero-copy
          className="mt-8 flex max-w-md animate-rise flex-col gap-5 md:max-w-none md:flex-row md:items-center md:gap-13"
          style={{ animationDelay: "180ms" }}
        >
          <p className="text-lg text-ink/80 md:max-w-md">{t.hero.body}</p>
          <div>
            <div className="flex flex-wrap items-center gap-5">
              <LinkButton href="/app" variant="primary" className="px-6">
                {t.hero.cta}
                <ArrowRight className="size-4" aria-hidden />
              </LinkButton>
              <a
                href="#how"
                className="inline-flex min-h-11 items-center text-sm text-ink/70 underline-offset-4 hover:text-ink hover:underline"
              >
                {t.hero.how}
              </a>
            </div>
            <p className="mt-3 max-w-sm text-xs text-ink/70">{t.hero.note}</p>
          </div>
        </div>
      </motion.div>

      {/* Facts ribbon: keeps running while the cover stays pinned. */}
      <div className="relative overflow-hidden border-t border-ink/10 bg-canvas/50 py-3 backdrop-blur-sm">
        <div className="flex w-max animate-marquee gap-13 pr-13">
          {[0, 1, 2, 3].flatMap((copy) =>
            ribbon.map((r) => (
              <span key={`${copy}-${r.k}`} className="label flex items-center gap-3 text-ink/60" aria-hidden={copy > 0}>
                {r.k}
                {r.href ? (
                  <a href={r.href} {...(r.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="text-ink hover:text-accent" tabIndex={copy > 0 ? -1 : undefined}>
                    {r.v}
                  </a>
                ) : (
                  <span className="text-ink">{r.v}</span>
                )}
                <span className="size-1 rounded-full bg-accent/60" />
              </span>
            )),
          )}
        </div>
      </div>
    </section>
  );
}
