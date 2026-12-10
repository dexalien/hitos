import Link from "next/link";

/** The name with three milestone dots: two passed, one next. */
export function Wordmark() {
  return (
    <Link href="/" className="inline-flex min-h-11 items-center gap-2.5" aria-label="Hitos">
      <span className="flex items-center gap-1" aria-hidden>
        <span className="size-2 rounded-full bg-accent" />
        <span className="size-2 rounded-full bg-accent" />
        <span className="size-2 rounded-full border border-accent" />
      </span>
      <span className="font-display text-xl font-extrabold tracking-tight">hitos</span>
    </Link>
  );
}
