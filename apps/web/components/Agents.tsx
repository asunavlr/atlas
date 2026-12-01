"use client";

import { AnimatePresence, motion } from "motion/react";
import { Investigation } from "@/lib/api";
import { AgentGraph, messages, STAGES } from "./AgentGraph";
import { ease, Reveal, SectionHead } from "./motion";

export function Agents({ inv, stage, running, onReplay }: { inv: Investigation | null; stage: number; running: boolean; onReplay: () => void }) {
  const feed = inv ? messages(inv).filter((m) => m.stage <= stage) : [];
  return (
    <section id="agents" className="px-5 py-28 md:py-36">
      <div className="mx-auto max-w-6xl">
        <SectionHead n="01" kicker="How it thinks" title="Six agents, one conversation.">
          Each agent does one job and passes a message to the next. Watch the plan, the SQL, the searches and the verdicts move through the graph. Hover any node to see who it talks to.
        </SectionHead>

        <Reveal>
          <div className="relative rounded-[28px] border border-line bg-white/60 p-4 md:p-8">
            <div className="mb-4 flex items-center justify-between gap-4 px-1">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-faint">
                <span className={`size-1.5 rounded-full ${running ? "animate-pulse bg-clay" : "bg-olive"}`} />
                {running ? "Running" : inv ? `Trace ${inv.trace_id}` : "Waiting for a question"}
              </div>
              {inv && !running && (
                <button onClick={onReplay} className="rounded-full border border-line px-3 py-1 text-[12px] text-mute transition hover:border-ink/25 hover:text-ink">
                  ↻ Replay
                </button>
              )}
            </div>
            <div className="hidden md:block">
              <AgentGraph inv={inv} stage={stage} />
            </div>

            <div className="mt-2 grid gap-2 md:mt-6 md:grid-cols-[180px_1fr] md:gap-8">
              <div className="hidden pt-3 font-mono text-[11px] uppercase tracking-[0.16em] text-faint md:block">Message log</div>
              <ol className="space-y-1">
                <AnimatePresence initial={false}>
                  {feed.map((m) => (
                    <motion.li
                      key={`${inv?.trace_id}-${m.stage}`}
                      layout
                      initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      transition={{ duration: 0.5, ease }}
                      className={`grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl px-3 py-2.5 text-[14px] sm:grid-cols-[200px_1fr] ${m.stage === stage ? "bg-card" : ""}`}
                    >
                      <span className="whitespace-nowrap font-mono text-[12px] text-mute">
                        {m.from} <span className="text-clay">→</span> {m.to}
                      </span>
                      <span className="col-span-2 leading-relaxed sm:col-span-1">{m.text}</span>
                    </motion.li>
                  ))}
                </AnimatePresence>
                {!inv && <li className="px-3 py-2.5 text-[14px] text-faint">Ask a question above to start.</li>}
              </ol>
            </div>
            {running && (
              <motion.div className="absolute inset-x-8 bottom-0 h-[2px] origin-left bg-clay" animate={{ scaleX: (stage + 1) / STAGES }} transition={{ duration: 0.5 }} />
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
