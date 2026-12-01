"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { api, EvalResults } from "@/lib/api";
import { CountUp, ease, Reveal, SectionHead } from "./motion";

const NOTES: Record<string, string> = {
  vector: "Embeddings in pgvector, cosine distance.",
  keyword: "Postgres full-text search.",
  hybrid: "Both, fused with Reciprocal Rank Fusion.",
  "hybrid + query rewrite": "Adds synonyms first. Hurt ranking here.",
  "hybrid + rerank": "A local cross-encoder re-scores the top 30.",
};

export function Evals() {
  const [data, setData] = useState<EvalResults | null>(null);
  useEffect(() => {
    api.evals().then(setData).catch(() => {});
  }, []);
  if (!data) return null;
  const best = data.results.reduce((a, b) => (Number(b.mrr) > Number(a.mrr) ? b : a));
  const base = data.results.find((r) => r.config === "hybrid");

  return (
    <section id="evals" className="border-t border-line px-5 py-28 md:py-36">
      <div className="mx-auto max-w-6xl">
        <SectionHead n="05" kicker="Measured, not claimed" title="How good is the search?">
          {data.questions} hand-labelled questions, run through five retrieval setups. MRR of 1.0 means the right document always comes first. Every number below is measured.
        </SectionHead>

        <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr] lg:items-center">
          <Reveal>
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-faint">Best ranking · {String(best.config)}</div>
              <div className="mt-2 font-serif text-[clamp(5rem,14vw,10rem)] leading-none tracking-tight text-clay">
                <CountUp value={Number(best.mrr)} format={(v) => v.toFixed(3)} />
              </div>
              {base && (
                <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-mute">
                  MRR, up from {Number(base.mrr).toFixed(3)} with plain hybrid search. The price: {best.p50_ms} ms per query instead of {base.p50_ms} ms.
                </p>
              )}
            </div>
          </Reveal>

          <ul className="border-t border-line">
            {data.results.map((r, i) => {
              const isBest = r === best;
              return (
                <Reveal key={String(r.config)} delay={i * 0.06}>
                  <li className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 border-b border-line py-5 md:grid-cols-[1.1fr_1.4fr_70px]">
                    <div>
                      <div className={`text-[16px] ${isBest ? "font-medium text-ink" : "text-ink"}`}>{cap(String(r.config))}</div>
                      <div className="text-[13px] text-faint">{NOTES[String(r.config)]}</div>
                    </div>
                    <span className="font-mono text-[13px] tabular-nums text-mute md:order-3 md:text-right">{r.p50_ms} ms</span>
                    <div className="col-span-2 flex items-center gap-3 md:col-span-1">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-card">
                        <motion.div
                          className={`h-full rounded-full ${isBest ? "bg-clay" : "bg-ink/70"}`}
                          initial={{ width: 0 }}
                          whileInView={{ width: `${Math.max(0, (Number(r.mrr) - 0.7) / 0.3) * 100}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 1.3, ease, delay: 0.1 + i * 0.08 }}
                        />
                      </div>
                      <span className={`w-12 text-right font-mono text-[13px] tabular-nums ${isBest ? "text-clay" : "text-mute"}`}>{Number(r.mrr).toFixed(3)}</span>
                    </div>
                  </li>
                </Reveal>
              );
            })}
          </ul>
        </div>
        <Reveal>
          <p className="mt-6 text-right font-mono text-[11px] text-faint">Bars start at MRR 0.70 · small corpus, a baseline not a claim about scale</p>
        </Reveal>
      </div>
    </section>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
