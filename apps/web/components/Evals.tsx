"use client";

import { useEffect, useState } from "react";
import { api, EvalResults, Row } from "@/lib/api";
import { Badge, Card } from "./ui";

const NOTES: Record<string, string> = {
  vector: "pgvector cosine search over hashed embeddings.",
  keyword: "Postgres full-text search, ranked with ts_rank_cd.",
  hybrid: "Vector and keyword results fused with Reciprocal Rank Fusion.",
  "hybrid + query rewrite": "Expands the query with synonyms first. Helped recall elsewhere, hurt ranking here.",
  "hybrid + rerank": "A local cross-encoder re-scores the top 30 hybrid results.",
};

export function Evals() {
  const [data, setData] = useState<EvalResults | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    api.evals().then(setData).catch(() => setErr(true));
  }, []);

  const hit = data ? `hit@${data.k}` : "";
  const best = data ? data.results.reduce((a, b) => (Number(b.mrr) > Number(a.mrr) ? b : a)) : null;
  const maxMs = data ? Math.max(...data.results.map((r) => Number(r.p50_ms))) : 1;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      <h1 className="text-2xl font-semibold tracking-tight">Eval lab</h1>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
        The same labelled questions, run through every retrieval setup. Every number is measured by{" "}
        <code className="rounded bg-raised px-1.5 py-0.5 font-mono text-xs">python -m atlas.evaluation.run</code>, nothing is typed in.
      </p>

      {err && <p className="mt-8 text-sm text-subtle">No results yet. Run the command above.</p>}

      {data && best && (
        <>
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat label="Questions" value={String(data.questions)} note="Hand-labelled with the right document" />
            <Stat label="Best MRR" value={Number(best.mrr).toFixed(3)} note={String(best.config)} />
            <Stat label="Cost per run" value="$0.00" note="Local models only" />
          </div>

          <div className="mt-6 space-y-2.5">
            {data.results.map((r) => (
              <ConfigRow key={String(r.config)} r={r} hit={hit} best={r === best} maxMs={maxMs} />
            ))}
          </div>

          <div className="mt-8 grid gap-6 text-sm leading-relaxed text-muted sm:grid-cols-2">
            <div>
              <div className="mb-1 font-medium text-fg">{hit}</div>
              Share of questions where the right document is in the top {data.k}. Measures recall.
            </div>
            <div>
              <div className="mb-1 font-medium text-fg">MRR</div>
              Mean reciprocal rank: 1.0 means the right document is always first. Measures ranking.
            </div>
          </div>
          <p className="mt-8 text-xs text-subtle">Measured {new Date(data.ran_at).toLocaleString("en-IE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}. Small corpus (15 internal documents): a baseline, not a claim about scale.</p>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <Card className="p-5">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{value}</div>
      <div className="mt-1 text-xs text-subtle">{note}</div>
    </Card>
  );
}

function Meter({ value, tone }: { value: number; tone: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-raised">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.max(value * 100, 1)}%` }} />
    </div>
  );
}

function ConfigRow({ r, hit, best, maxMs }: { r: Row; hit: string; best: boolean; maxMs: number }) {
  return (
    <Card className={`p-5 ${best ? "border-accent/40 bg-accent/[0.03]" : ""}`}>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] md:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-medium">{cap(String(r.config))}</span>
            {best && <Badge tone="accent">Best</Badge>}
          </div>
          <div className="mt-1 text-xs leading-relaxed text-subtle">{NOTES[String(r.config)]}</div>
        </div>
        <Metric label={hit} value={Number(r[hit]).toFixed(3)}>
          <Meter value={Number(r[hit])} tone="bg-good" />
        </Metric>
        <Metric label="MRR" value={Number(r.mrr).toFixed(3)}>
          <Meter value={Number(r.mrr)} tone="bg-accent" />
        </Metric>
        <Metric label="p50 latency" value={`${r.p50_ms} ms`}>
          <Meter value={Number(r.p50_ms) / maxMs} tone="bg-warn" />
        </Metric>
      </div>
    </Card>
  );
}

function Metric({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between text-xs">
        <span className="text-subtle">{label}</span>
        <span className="font-medium tabular-nums">{value}</span>
      </div>
      {children}
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
