"use client";

import { LangToggle } from "@/components/lang-toggle";
import { Wordmark } from "@/components/wordmark";
import { useT } from "@/lib/i18n";
import { site } from "@/lib/config";
import Link from "next/link";

export function SiteNav() {
  const { t } = useT();
  return (
    <div className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-5">
      <Wordmark />
      <nav className="flex items-center gap-0.5 sm:gap-4">
        <Link href="/docs" className="label inline-flex min-h-11 items-center px-1.5 sm:px-2 text-ink-soft hover:text-ink">
          {t.nav.docs}
        </Link>
        <a
          href={site.repo}
          target="_blank"
          rel="noopener noreferrer"
          className="label inline-flex min-h-11 items-center px-1.5 sm:px-2 text-ink-soft hover:text-ink"
        >
          {t.nav.repo}
        </a>
        <LangToggle />
      </nav>
    </div>
  );
}
