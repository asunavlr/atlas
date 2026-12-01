"use client";

import Lenis from "lenis";
import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import { ReactNode, useEffect, useRef } from "react";

export const ease = [0.22, 1, 0.36, 1] as const;

export function SmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({ lerp: 0.1 });
    (window as unknown as { lenis: Lenis }).lenis = lenis;
    let id = 0;
    const raf = (t: number) => {
      lenis.raf(t);
      id = requestAnimationFrame(raf);
    };
    id = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(id);
      lenis.destroy();
    };
  }, []);
  return null;
}

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  const lenis = (window as unknown as { lenis?: Lenis }).lenis;
  if (el && lenis) lenis.scrollTo(el, { offset: -24, duration: 1.2 });
  else el?.scrollIntoView({ behavior: "smooth" });
}

export function Reveal({ children, delay = 0, y = 24, className = "" }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.9, ease, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Splits a headline into words that rise in one after another. */
export function RiseText({ text, className = "", delay = 0 }: { text: string; className?: string; delay?: number }) {
  return (
    <span className={className}>
      {text.split(" ").map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.12em] align-bottom">
          <motion.span
            className="inline-block"
            initial={{ y: "105%" }}
            whileInView={{ y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, ease, delay: delay + i * 0.045 }}
          >
            {w}&nbsp;
          </motion.span>
        </span>
      ))}
    </span>
  );
}

export function CountUp({ value, format = (v) => Math.round(v).toLocaleString("en-IE"), className = "" }: { value: number; format?: (v: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const text = useTransform(mv, format);
  useEffect(() => {
    if (inView) {
      const c = animate(mv, value, { duration: 1.6, ease });
      return () => c.stop();
    }
  }, [inView, value, mv]);
  return <motion.span ref={ref} className={className}>{text}</motion.span>;
}

export function SectionHead({ n, kicker, title, children }: { n: string; kicker: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-12 grid gap-6 md:mb-16 md:grid-cols-[1fr_1.1fr] md:items-end">
      <div>
        <Reveal>
          <div className="mb-5 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.18em] text-faint">
            <span className="text-clay">{n}</span>
            <span className="h-px w-8 bg-line" />
            {kicker}
          </div>
        </Reveal>
        <h2 className="font-serif text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.02]">
          <RiseText text={title} />
        </h2>
      </div>
      {children && (
        <Reveal delay={0.15}>
          <div className="max-w-md text-[15px] leading-relaxed text-mute md:justify-self-end">{children}</div>
        </Reveal>
      )}
    </div>
  );
}

/** Freezes the page behind an overlay: no background scroll, no second scrollbar, no layout jump. */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const html = document.documentElement;
    const lenis = (window as unknown as { lenis?: Lenis }).lenis;
    const gap = window.innerWidth - html.clientWidth;
    const prev = { overflow: html.style.overflow, pad: document.body.style.paddingRight };
    lenis?.stop();
    html.style.overflow = "hidden";
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;
    return () => {
      html.style.overflow = prev.overflow;
      document.body.style.paddingRight = prev.pad;
      lenis?.start();
    };
  }, [active]);
}
