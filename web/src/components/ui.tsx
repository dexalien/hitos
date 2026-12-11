import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "ghost" | "quiet" | "pause";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition-[background-color,color,border-color,transform] duration-200 ease-soft active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40";

const variants: Record<Variant, string> = {
  // Faded accent is unreadable on the dark canvas: a disabled primary turns neutral instead.
  primary: "bg-accent text-canvas hover:bg-accent-deep disabled:bg-wash disabled:text-ink-soft disabled:opacity-100",
  ghost: "border border-line text-ink hover:border-ink-soft",
  quiet: "text-ink-soft hover:text-ink",
  pause: "border border-pause/60 text-pause hover:bg-pause/10",
};

export function Button({
  variant = "ghost",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button type="button" className={cn(base, variants[variant], className)} {...props} />;
}

export function LinkButton({
  variant = "ghost",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cn(base, variants[variant], className)} {...props} />;
}

/** A section heading: label on the left, title on the right on wide screens. */
export function SectionTitle({ label, title, id }: { label: string; title: string; id?: string }) {
  return (
    <div id={id} className="scroll-mt-24 grid gap-3 md:grid-cols-[13rem_1fr] md:gap-8">
      <p className="label pt-3 text-ink-soft">{label}</p>
      <h2 className="display text-[clamp(2rem,5vw,3.6rem)]">{title}</h2>
    </div>
  );
}
