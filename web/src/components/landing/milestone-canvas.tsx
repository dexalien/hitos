"use client";

import { useEffect, useRef } from "react";

/**
 * The product in one picture: ADA flows from the vault on the left towards the
 * executor on the right, along a line of milestone gates. Gates open one by one
 * as their dates pass; one of them turns amber (a dispute pause), the flow piles
 * up behind it, then it resumes. Dependency-free canvas 2D, DPR-capped, and a
 * single static frame under prefers-reduced-motion.
 */

const MINT = [108, 232, 196] as const;
const AMBER = [242, 184, 75] as const;
const INK = [236, 232, 222] as const;

const GATES = [0.24, 0.41, 0.58, 0.75, 0.9];
/** Seconds into the cycle at which each gate opens. */
const OPEN_AT = [1.2, 3.2, 5.2, 9.4, 11.4];
/** The disputed gate (M4): amber from PAUSE_FROM until it opens again. */
const PAUSED_GATE = 3;
const PAUSE_FROM = 6.4;
const CYCLE = 15;

type Particle = { x: number; lane: number; speed: number; phase: number; size: number };

const rgba = (c: readonly number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

export function MilestoneCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let copyBottom = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Bottom of the hero copy in the section's coordinates (offsets ignore the entrance transforms).
      const copy = document.querySelector<HTMLElement>("[data-hero-copy]");
      let bottom = 0;
      for (let el: HTMLElement | null = copy; el && el.tagName !== "SECTION"; el = el.offsetParent as HTMLElement | null) {
        bottom += el.offsetTop;
      }
      copyBottom = copy ? bottom + copy.offsetHeight : 0;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const copyEl = document.querySelector("[data-hero-copy]");
    if (copyEl) ro.observe(copyEl);

    const count = w < 640 ? 70 : 140;
    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * 0.2 - 0.2,
      lane: (Math.random() - 0.5) * 2,
      speed: 0.1 + Math.random() * 0.08,
      phase: Math.random() * Math.PI * 2,
      size: 0.8 + Math.random() * 1.6,
    }));

    const dust = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.55,
      a: 0.04 + Math.random() * 0.12,
    }));

    const gateState = (i: number, t: number) => {
      const open = t >= OPEN_AT[i];
      const paused = i === PAUSED_GATE && t >= PAUSE_FROM && t < OPEN_AT[i];
      return { open, paused };
    };

    const draw = (t: number, dt: number) => {
      ctx.clearRect(0, 0, w, h);
      // The rail sits low; when the hero copy runs long it moves down to stay clear of it.
      const base = h - Math.max(112, h * 0.17);
      const lineY = Math.min(h - 95, Math.max(base, copyBottom + 70));
      const spread = Math.min(18, h * 0.025);

      // Dust above the line.
      for (const d of dust) {
        ctx.fillStyle = rgba(INK, d.a);
        ctx.fillRect(d.x * w, d.y * h, 1, 1);
      }

      // The rail.
      ctx.strokeStyle = rgba(INK, 0.14);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, lineY);
      ctx.lineTo(w, lineY);
      ctx.stroke();

      // Progress already released, glowing behind the last open gate.
      let lastOpen = 0.04;
      GATES.forEach((g, i) => {
        if (gateState(i, t).open) lastOpen = g;
      });
      const grad = ctx.createLinearGradient(0, 0, lastOpen * w, 0);
      grad.addColorStop(0, rgba(MINT, 0));
      grad.addColorStop(1, rgba(MINT, 0.55));
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, lineY);
      ctx.lineTo(lastOpen * w, lineY);
      ctx.stroke();

      // First closed gate: the barrier the flow piles up against.
      let barrier = 1.2;
      for (let i = 0; i < GATES.length; i++) {
        if (!gateState(i, t).open) {
          barrier = GATES[i];
          break;
        }
      }

      // Particles.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const p of particles) {
        if (!still) {
          const limit = barrier - 0.006 - Math.abs(p.lane) * 0.012;
          p.x = Math.min(p.x + p.speed * dt, limit);
          if (p.x > 1.05) {
            p.x = Math.random() * 0.1 - 0.12;
          }
        }
        const y = lineY + p.lane * spread + Math.sin(t * 1.6 + p.phase) * 2.2;
        const x = p.x * w;
        const pile = barrier - p.x < 0.03;
        const c = pile && gateState(GATES.indexOf(barrier), t).paused ? AMBER : MINT;
        ctx.fillStyle = rgba(c, 0.85);
        ctx.shadowColor = rgba(c, 0.9);
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Gates.
      ctx.font = "500 11px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      GATES.forEach((g, i) => {
        const { open, paused } = gateState(i, t);
        const x = g * w;
        const c = paused ? AMBER : open ? MINT : INK;
        const a = paused ? 1 : open ? 0.9 : 0.35;
        const half = spread + 14;
        ctx.strokeStyle = rgba(c, a);
        ctx.lineWidth = paused ? 2 : 1.5;
        ctx.beginPath();
        if (open) {
          // An open gate: two short posts with a gap.
          ctx.moveTo(x, lineY - half);
          ctx.lineTo(x, lineY - spread - 4);
          ctx.moveTo(x, lineY + spread + 4);
          ctx.lineTo(x, lineY + half);
        } else {
          ctx.moveTo(x, lineY - half);
          ctx.lineTo(x, lineY + half);
        }
        ctx.stroke();

        if (paused) {
          const pulse = (Math.sin(t * 5) + 1) / 2;
          ctx.strokeStyle = rgba(AMBER, 0.25 + pulse * 0.35);
          ctx.beginPath();
          ctx.arc(x, lineY, half + 6 + pulse * 6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = rgba(AMBER, 1);
          ctx.fillText("II", x, lineY - half - 12);
        }

        ctx.fillStyle = rgba(c, open || paused ? 0.9 : 0.4);
        ctx.fillText(`M${i + 1}`, x, lineY + half + 18);
      });
    };

    let raf = 0;
    let last = performance.now();
    let start = last;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let t = (now - start) / 1000;
      if (t > CYCLE) {
        start = now;
        t = 0;
        for (const p of particles) p.x = Math.random() * 0.2 - 0.25;
      }
      draw(t, dt);
      raf = requestAnimationFrame(loop);
    };

    if (still) {
      // One frame mid-story: two milestones paid, the third disputed.
      for (const p of particles) p.x = Math.random() * 0.55;
      draw(7, 0);
    } else {
      raf = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} className="absolute inset-0 size-full" aria-hidden />;
}
