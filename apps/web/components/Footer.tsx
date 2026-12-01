"use client";

import { Mark } from "./Logo";
import { Reveal, RiseText } from "./motion";

const STACK = ["LangGraph", "FastAPI", "PostgreSQL", "pgvector", "sqlglot", "fastembed", "OpenTelemetry", "Prometheus", "Grafana", "Next.js", "Tailwind", "Motion"];

export function Footer() {
  return (
    <footer className="overflow-hidden bg-ink px-5 pb-10 pt-28 text-bg">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-serif text-[clamp(3rem,9vw,7rem)] leading-[0.95]">
          <RiseText text="Built to be" />
          <br />
          <RiseText text="checked." className="italic text-clay" delay={0.15} />
        </h2>
        <Reveal delay={0.2}>
          <div className="mt-12 flex flex-wrap gap-2">
            {STACK.map((s) => (
              <span key={s} className="rounded-full border border-white/15 px-3.5 py-1.5 text-[13px] text-[#d5d2c8] transition hover:border-clay hover:text-bg">
                {s}
              </span>
            ))}
          </div>
        </Reveal>
        <div className="mt-24 flex flex-wrap items-center justify-between gap-6 border-t border-white/10 pt-8 text-[13px] text-[#8f8d85]">
          <span className="flex items-center gap-2.5 text-bg">
            <Mark className="size-6 text-bg [&_rect]:fill-bg [&_circle:not(:last-child)]:stroke-ink [&_ellipse]:stroke-ink" />
            Atlas
          </span>
          <span>Fieldstack is fictional. The agents, numbers and code are real.</span>
          <div className="flex gap-5">
            <a href="https://github.com/asunavlr/atlas" target="_blank" className="transition hover:text-bg">GitHub</a>
            <a href="https://comply.website/kevin" target="_blank" className="transition hover:text-bg">Kevin Matos</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
