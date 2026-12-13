"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { SiteNav } from "@/components/site-nav";
import { Footer } from "@/components/landing/sections";
import { explorer, hitosDeployments, isDeployed, preprod, preprodV2, preprodV3, preprodV4, preprodV5, site } from "@/lib/config";
import { useT } from "@/lib/i18n";

/** Inline `code` inside a translated sentence. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("`").map((part, i) =>
        i % 2 === 1 ? (
          <code key={i} className="rounded bg-wash px-1.5 py-0.5 font-mono text-[0.85em] text-ink">
            {part}
          </code>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

function Table({ head, rows, mono }: { head: readonly string[]; rows: readonly (readonly string[])[]; mono?: number }) {
  return (
    <div className="mt-8 overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line">
            {head.map((h) => (
              <th key={h} className="label py-3 pr-5 font-normal text-ink-soft">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line odd:bg-surface/50">
              {r.map((c, j) => (
                <td key={j} className={`py-4 pr-5 align-top ${j === 0 ? "font-medium" : "text-ink-soft"} ${j === mono ? "font-mono text-xs" : ""}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Section({ id, n, title, children }: { id: string; n: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-line py-13">
      <div className="grid gap-3 md:grid-cols-[13rem_1fr] md:gap-8">
        <p className="label pt-2 text-ink-soft">{n}</p>
        <div className="min-w-0">
          <h2 className="display text-[clamp(1.75rem,3.6vw,2.6rem)]">{title}</h2>
          {children}
        </div>
      </div>
    </section>
  );
}

export function Docs() {
  const { t } = useT();
  const d = t.docs;
  const ids = ["actions", "security", "agent", "library", "deployment", "scope", "run"] as const;

  const deployRows: string[][] = [];
  if (isDeployed && preprod.hitos && preprod.settings) {
    deployRows.push(
      ["Hitos script address", preprod.hitos.address],
      ["Thread-token policy ID", preprod.hitos.policyId],
      ...hitosDeployments.filter((d) => d.version !== 5).map((d) => [`Hitos script address (v${d.version}, still served)`, d.hitos.address]),
      ["Settings address", preprod.settings.address],
      ["Settings NFT policy ID", preprod.settings.policyId],
    );
    if (preprod.agent) deployRows.push(["Agent wallet", preprod.agent.address]);
    for (const [k, v] of Object.entries(preprod.transactions)) deployRows.push([k, v]);
    for (const [k, v] of Object.entries(preprodV2.transactions)) deployRows.push([`${k} (v2)`, v]);
    for (const [k, v] of Object.entries(preprodV3.transactions)) deployRows.push([`${k} (v3)`, v]);
    for (const [k, v] of Object.entries(preprodV4.transactions)) deployRows.push([`${k} (v4)`, v]);
    for (const [k, v] of Object.entries(preprodV5.transactions)) deployRows.push([`${k} (v5)`, v]);
  }
  const link = (v: string) =>
    v.startsWith("addr") ? explorer.address(v) : v.length === 64 ? explorer.tx(v) : explorer.policy(v);

  return (
    <main>
      <SiteNav />
      <div className="mx-auto max-w-6xl px-5">
        <header className="py-13 md:py-21">
          <h1 className="display text-[clamp(2.6rem,7vw,5.5rem)]">{d.title}</h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-soft">{d.lead}</p>
        </header>

        <nav className="sticky top-0 z-20 -mx-5 border-y border-line bg-canvas/85 px-5 backdrop-blur" aria-label={d.title}>
          <ul className="flex gap-1 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {ids.map((id, i) => (
              <li key={id}>
                <a href={`#${id}`} className="label inline-flex min-h-11 items-center whitespace-nowrap px-3 text-ink-soft hover:text-ink">
                  <span className="mr-2 text-accent">{String(i + 1).padStart(2, "0")}</span>
                  {d.toc[id]}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <Section id="actions" n="01" title={d.toc.actions}>
          <Table head={d.actionsHead} rows={d.actions} />
        </Section>

        <Section id="security" n="02" title={d.toc.security}>
          <Table head={d.securityHead} rows={d.security} mono={2} />
          <p className="mt-6 max-w-3xl text-sm text-ink-soft">
            <Rich text={d.securityNote} />
          </p>
        </Section>

        <Section id="agent" n="03" title={d.toc.agent}>
          <p className="mt-6 max-w-3xl text-ink-soft">
            <Rich text={d.agentLead} />
          </p>
          <div className="mt-8 overflow-x-auto">
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line">
                  {d.agentHead.map((h) => (
                    <th key={h} className="label py-3 pr-5 font-normal text-ink-soft">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.agentSteps.map(([step, who, key]) => {
                  const hash = key ? preprod.transactions[key] : undefined;
                  return (
                    <tr key={step} className="border-b border-line odd:bg-surface/50">
                      <td className="py-4 pr-5 align-top font-medium">{step}</td>
                      <td className="py-4 pr-5 align-top text-ink-soft">{who}</td>
                      <td className="py-4 pr-5 align-top font-mono text-xs">
                        {hash ? (
                          <a href={explorer.tx(hash)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-ink-soft hover:text-accent">
                            {hash.slice(0, 12)}…
                            <ArrowUpRight className="size-3 shrink-0" aria-hidden />
                          </a>
                        ) : (
                          <span className="text-pause">{d.agentRejected}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-6 max-w-3xl text-sm text-ink-soft">
            {d.agentShowcase}{" "}
            <Link href="/app" className="text-accent hover:text-ink">{t.nav.app} →</Link>
          </p>
        </Section>

        <Section id="library" n="04" title={d.toc.library}>
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {d.library.map((l) => (
              <li key={l.k} className="grid gap-2 py-5 md:grid-cols-[10rem_1fr] md:gap-6">
                <span className="font-display text-lg font-bold text-accent">{l.k}</span>
                <span className="text-ink-soft">
                  <Rich text={l.text} />
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="deployment" n="05" title={d.toc.deployment}>
          {deployRows.length > 0 ? (
            <div className="mt-8 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line">
                    {d.deploymentHead.map((h) => (
                      <th key={h} className="label py-3 pr-5 font-normal text-ink-soft">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {deployRows.map(([k, v]) => (
                    <tr key={k} className="border-b border-line odd:bg-surface/50">
                      <td className="py-4 pr-5 font-medium">{k}</td>
                      <td className="py-4 pr-5 font-mono text-xs break-all">
                        <a href={link(v)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-ink-soft hover:text-accent">
                          {v}
                          <ArrowUpRight className="size-3 shrink-0" aria-hidden />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-8 border-l-2 border-pause pl-4 text-ink-soft">{d.deploymentPending}</p>
          )}
        </Section>

        <Section id="scope" n="06" title={d.toc.scope}>
          <Table head={d.scopeHead} rows={d.scope} />
        </Section>

        <Section id="run" n="07" title={d.toc.run}>
          <pre className="mt-8 overflow-x-auto rounded-2xl border border-line bg-surface p-5 font-mono text-sm leading-7 text-ink">
            {d.run.join("\n")}
          </pre>
          <p className="mt-5 text-sm text-ink-soft">
            <a href={site.repo} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-accent">
              {site.repo.replace("https://", "")}
              <ArrowUpRight className="size-3" aria-hidden />
            </a>
            <span className="mx-3 text-line">·</span>
            <a href={`${site.repo}/blob/main/spec/hitos.md`} target="_blank" rel="noopener noreferrer" className="hover:text-accent">{d.more.spec}</a>
            <span className="mx-3 text-line">·</span>
            <a href={`${site.repo}/blob/main/docs/devex-notes.md`} target="_blank" rel="noopener noreferrer" className="hover:text-accent">{d.more.devex}</a>
            <span className="mx-3 text-line">·</span>
            <Link href="/app" className="hover:text-accent">{t.nav.app}</Link>
          </p>
        </Section>
      </div>
      <Footer />
    </main>
  );
}
