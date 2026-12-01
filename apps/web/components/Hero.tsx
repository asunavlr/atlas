"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { ease } from "./motion";

const SUGGESTIONS = [
  "Why did customer churn increase in Q3? Compare complaints with product releases and recommend three actions.",
  "Which customer segments churned the most last quarter, and why?",
  "Did the support reorganization affect retention?",
];

export function Hero({ onAsk, busy }: { onAsk: (q: string) => void; busy: boolean }) {
  const [q, setQ] = useState(SUGGESTIONS[0]);
  const words = ["Ask", "why.", "Get", "proof."];

  return (
    <section className="relative flex min-h-[100svh] flex-col justify-center overflow-hidden px-5 pb-16 pt-32">
      <div className="grain pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
      <div className="relative mx-auto w-full max-w-4xl text-center">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease, delay: 0.1 }}
          className="mx-auto mb-8 inline-flex items-center gap-2 rounded-full border border-line bg-bg/70 px-3.5 py-1.5 text-[12px] text-mute backdrop-blur"
        >
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-clay opacity-60" />
            <span className="relative inline-flex size-1.5 rounded-full bg-clay" />
          </span>
          Six AI agents · one database · every claim cited
        </motion.div>

        <h1 className="font-serif text-[clamp(3.4rem,11vw,8.5rem)] leading-[0.92]">
          {words.map((w, i) => (
            <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
              <motion.span
                className={`inline-block ${i === 3 ? "italic text-clay" : ""}`}
                initial={{ y: "110%" }}
                animate={{ y: 0 }}
                transition={{ duration: 1.1, ease, delay: 0.25 + i * 0.08 }}
              >
                {w}&nbsp;
              </motion.span>
            </span>
          ))}
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease, delay: 0.7 }}
          className="mx-auto mt-7 max-w-xl text-[17px] leading-relaxed text-mute"
        >
          Atlas investigates a company&apos;s data like an analyst would. It queries the database, reads documents and tickets, throws out anything it cannot back up,
          and hands you a report you can check line by line.
        </motion.p>

        <motion.form
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease, delay: 0.85 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim()) onAsk(q);
          }}
          className="group mx-auto mt-10 flex max-w-2xl items-end gap-2 rounded-[22px] border border-line bg-white/80 p-2 pl-5 text-left shadow-[0_20px_60px_-30px_rgba(20,20,19,0.35)] backdrop-blur transition focus-within:border-ink/30"
        >
          <textarea
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (q.trim()) onAsk(q);
              }
            }}
            rows={2}
            style={{ fieldSizing: "content" } as React.CSSProperties}
            className="max-h-36 min-h-12 flex-1 resize-none bg-transparent py-2.5 text-[15px] leading-relaxed outline-none placeholder:text-faint"
            placeholder="Ask about churn, revenue, support..."
          />
          <button
            disabled={busy}
            className="group/b relative h-12 shrink-0 overflow-hidden rounded-2xl bg-ink px-5 text-[14px] font-medium text-bg transition disabled:opacity-60"
          >
            <span className="absolute inset-0 translate-y-full bg-clay transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] group-hover/b:translate-y-0" />
            <span className="relative">{busy ? "Investigating…" : "Investigate →"}</span>
          </button>
        </motion.form>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 1.1 }}
          className="mx-auto mt-5 flex max-w-2xl flex-wrap justify-center gap-2"
        >
          {SUGGESTIONS.slice(1).map((s) => (
            <button
              key={s}
              onClick={() => {
                setQ(s);
                onAsk(s);
              }}
              className="rounded-full border border-line px-3.5 py-1.5 text-[13px] text-mute transition hover:border-ink/25 hover:bg-card hover:text-ink"
            >
              {s}
            </button>
          ))}
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6, duration: 1 }}
        className="absolute bottom-8 left-1/2 -translate-x-1/2 font-mono text-[11px] uppercase tracking-[0.2em] text-faint"
      >
        <motion.span animate={{ y: [0, 5, 0] }} transition={{ duration: 2, repeat: Infinity }} className="inline-block">
          Scroll ↓
        </motion.span>
      </motion.div>
    </section>
  );
}
