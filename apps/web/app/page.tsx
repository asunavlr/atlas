"use client";

import { useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API ?? "http://localhost:8000";
const DEFAULT_Q =
  "Why did customer churn increase in Q3? Compare complaints with product releases and recommend three actions.";

type Citation = { doc_id: string; title: string; kind: string; date: string; quote: string };
type Cause = { cause: string; customers_lost: number; mrr_lost: number; supported: boolean; note: string; citations: Citation[] };
type Step = { agent: string; detail: string; ms: number; status: string; input_tokens: number; output_tokens: number };
type Action = { id: number; payload: { cause: string; action: string }; status: string };
type Row = Record<string, string | number>;
type Result = {
  trace_id: string;
  report: { summary: string; causes: Cause[]; charts: Record<string, Row[]>; sql: Record<string, string> };
  steps: Step[];
  totals: { ms: number; input_tokens: number; output_tokens: number; cost_usd: number };
  actions: Action[];
};
type Eval = { ran_at: string; questions: number; k: number; results: Row[] };

const AGENT_COLOR: Record<string, string> = {
  supervisor: "#c4a7ff",
  analyst: "#7c9cff",
  researcher: "#5fd4b4",
  investigator: "#ffb86b",
  verifier: "#ff7a90",
  reporter: "#e8e9ed",
};

export default function Home() {
  const [tab, setTab] = useState<"investigate" | "evals">("investigate");
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">ATLAS</h1>
          <p className="text-sm text-[var(--muted)]">Multi-agent investigations over company data, with citations.</p>
        </div>
        <nav className="flex gap-1 rounded-full border border-[var(--line)] p-1 text-sm">
          {(["investigate", "evals"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-1.5 capitalize ${tab === t ? "bg-[var(--text)] text-black" : "text-[var(--muted)]"}`}
            >
              {t === "evals" ? "Eval lab" : t}
            </button>
          ))}
        </nav>
      </header>
      {tab === "investigate" ? <Investigate /> : <Evals />}
    </main>
  );
}

function Investigate() {
  const [q, setQ] = useState(DEFAULT_Q);
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function run() {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch(`${API}/investigate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      if (!r.ok) throw new Error(await r.text());
      setRes(await r.json());
    } catch (e) {
      setErr(`Could not reach the API at ${API}. Is it running? ${e}`);
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: number, decision: "approve" | "reject") {
    const r = await fetch(`${API}/actions/${id}/${decision}`, { method: "POST" });
    if (!r.ok || !res) return;
    const updated: Action = await r.json();
    setRes({ ...res, actions: res.actions.map((a) => (a.id === id ? updated : a)) });
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4">
        <textarea
          value={q}
          onChange={(e) => setQ(e.target.value)}
          rows={3}
          className="w-full resize-none bg-transparent text-[15px] outline-none"
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs text-[var(--muted)]">Fictional company: Fieldstack, a B2B SaaS. Mock LLM, $0.</span>
          <button
            onClick={run}
            disabled={busy}
            className="rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-medium text-black disabled:opacity-50"
          >
            {busy ? "Investigating..." : "Investigate"}
          </button>
        </div>
      </div>
      {err && <p className="text-sm text-[#ff7a90]">{err}</p>}
      {res && (
        <>
          <section>
            <Label>Report</Label>
            <p className="text-lg leading-relaxed">{res.report.summary}</p>
          </section>

          <section>
            <Label>Causes, checked by the verifier</Label>
            <div className="space-y-3">
              {res.report.causes.map((c) => (
                <CauseCard key={c.cause} c={c} />
              ))}
            </div>
          </section>

          <section className="grid gap-6 md:grid-cols-2">
            <Chart title="Churned customers by segment" rows={res.report.charts.churn_by_segment} label={(r) => `${r.segment} ${String(r.quarter).slice(0, 2)}`} value="churned" />
            <Chart title="Avg first response (hours)" rows={res.report.charts.response_time} label={(r) => String(r.month)} value="avg_first_response_hours" />
            <div className="md:col-span-2">
              <Chart
                title="Bug and billing tickets by month"
                rows={res.report.charts.tickets_by_month?.filter((r) => r.category === "bug" || r.category === "billing")}
                label={(r) => `${r.month} ${r.category}`}
                value="tickets"
              />
            </div>
          </section>

          <section>
            <Label>Proposed actions, waiting for a human</Label>
            <div className="space-y-2">
              {res.actions.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] p-4">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs uppercase tracking-wide text-[var(--muted)]">{a.payload.cause}</div>
                    <div className="text-sm">{a.payload.action}</div>
                  </div>
                  {a.status === "pending" ? (
                    <div className="flex gap-2">
                      <button onClick={() => decide(a.id, "approve")} className="rounded-full border border-[#5fd4b4] px-3 py-1 text-xs text-[#5fd4b4]">Approve</button>
                      <button onClick={() => decide(a.id, "reject")} className="rounded-full border border-[var(--line)] px-3 py-1 text-xs text-[var(--muted)]">Reject</button>
                    </div>
                  ) : (
                    <span className="text-xs capitalize text-[var(--muted)]">{a.status}</span>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section>
            <Label>
              Trace {res.trace_id} · {res.totals.ms} ms · {res.totals.input_tokens + res.totals.output_tokens} tokens · ${res.totals.cost_usd.toFixed(4)}
            </Label>
            <ol className="space-y-1 font-mono text-xs">
              {res.steps.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="w-24 shrink-0" style={{ color: AGENT_COLOR[s.agent] }}>{s.agent}</span>
                  <span className="min-w-0 flex-1 truncate text-[var(--muted)]">{s.detail}</span>
                  <span className="shrink-0 text-[var(--muted)]">{s.ms} ms</span>
                </li>
              ))}
            </ol>
          </section>

          <details className="text-xs">
            <summary className="cursor-pointer text-[var(--muted)]">SQL the analyst ran (validated, read-only)</summary>
            {Object.entries(res.report.sql).map(([k, v]) => (
              <pre key={k} className="mt-3 overflow-x-auto rounded-xl border border-[var(--line)] p-3 text-[var(--muted)]">
                -- {k}
                {"\n"}
                {v}
              </pre>
            ))}
          </details>
        </>
      )}
    </div>
  );
}

function CauseCard({ c }: { c: Cause }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`rounded-xl border p-4 ${c.supported ? "border-[var(--line)]" : "border-dashed border-[var(--line)] opacity-60"}`}>
      <button onClick={() => setOpen(!open)} className="flex w-full flex-wrap items-center justify-between gap-2 text-left">
        <span className="font-medium capitalize">{c.cause}</span>
        <span className="text-xs text-[var(--muted)]">
          {c.customers_lost} customers · {Number(c.mrr_lost).toLocaleString()} EUR MRR ·{" "}
          <span style={{ color: c.supported ? "#5fd4b4" : "#ff7a90" }}>{c.supported ? "supported" : "unsupported"}</span> ({c.note})
        </span>
      </button>
      {open && (
        <ul className="mt-3 space-y-2">
          {c.citations.map((x) => (
            <li key={x.doc_id} className="text-sm">
              <span className="mr-2 rounded bg-[var(--line)] px-1.5 py-0.5 font-mono text-[10px]">{x.kind}</span>
              <span className="font-medium">{x.title}</span> <span className="text-xs text-[var(--muted)]">{x.date}</span>
              <p className="mt-0.5 text-[var(--muted)]">&ldquo;{x.quote}&rdquo;</p>
            </li>
          ))}
          {c.citations.length === 0 && <li className="text-sm text-[var(--muted)]">No sources found.</li>}
        </ul>
      )}
    </div>
  );
}

function Chart({ title, rows, label, value }: { title: string; rows?: Row[]; label: (r: Row) => string; value: string }) {
  if (!rows?.length) return null;
  const max = Math.max(...rows.map((r) => Number(r[value])));
  return (
    <div className="rounded-xl border border-[var(--line)] p-4">
      <Label>{title}</Label>
      <div className="space-y-1.5">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-3 text-xs">
            <span className="w-32 shrink-0 truncate text-[var(--muted)]">{label(r)}</span>
            <div className="h-2 min-w-0 flex-1 rounded bg-[var(--line)]">
              <div className="h-2 rounded bg-[var(--accent)]" style={{ width: `${(Number(r[value]) / max) * 100}%` }} />
            </div>
            <span className="w-10 shrink-0 text-right">{r[value]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Evals() {
  const [data, setData] = useState<Eval | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    fetch(`${API}/evals`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.statusText)))
      .then(setData)
      .catch(() => setErr("No results yet. Run: uv run python -m atlas.evaluation.run"));
  }, []);
  if (err) return <p className="text-sm text-[var(--muted)]">{err}</p>;
  if (!data) return null;
  const hit = `hit@${data.k}`;
  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--muted)]">
        {data.questions} labelled questions, same corpus, four retrieval configurations. Measured {data.ran_at}.
      </p>
      <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-[var(--muted)]">
            <tr>
              {["Config", hit, "MRR", "p50 latency", "Cost"].map((h) => (
                <th key={h} className="px-4 py-3 font-normal">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.results.map((r) => (
              <tr key={String(r.config)} className="border-t border-[var(--line)]">
                <td className="px-4 py-3">{r.config}</td>
                <td className="px-4 py-3">{r[hit]}</td>
                <td className="px-4 py-3">{r.mrr}</td>
                <td className="px-4 py-3">{r.p50_ms} ms</td>
                <td className="px-4 py-3">${Number(r.cost_usd).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="mb-3 text-xs uppercase tracking-wider text-[var(--muted)]">{children}</div>;
}
