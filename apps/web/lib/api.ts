export const API = process.env.NEXT_PUBLIC_API ?? "http://localhost:8000";

export type Citation = { doc_id: string; title: string; kind: "doc" | "release" | "ticket" | "feedback"; date: string; quote: string };
export type Cause = {
  cause: string;
  customers_lost: number;
  mrr_lost: number;
  supported: boolean;
  note: string;
  citations: Citation[];
};
export type Step = { agent: string; detail: string; ms: number; status: string; input_tokens: number; output_tokens: number; cost_usd: number };
export type Action = { id: number; payload: { cause: string; action: string }; status: "pending" | "approved" | "rejected" };
export type Row = Record<string, string | number>;
export type Report = {
  summary: string;
  headline: { q2_rate: number; q3_rate: number; q2_churned: number; q3_churned: number; q3_mrr_lost: number };
  causes: Cause[];
  actions: { cause: string; action: string }[];
  charts: Record<string, Row[]>;
  sql: Record<string, string>;
};
export type Investigation = {
  trace_id: string;
  question: string;
  report: Report;
  steps: Step[];
  totals: { ms: number; input_tokens: number; output_tokens: number; cost_usd: number };
  actions: Action[];
  created_at?: string;
};
export type TraceSummary = { id: string; created_at: string; question: string };
export type EvalResults = { ran_at: string; questions: number; k: number; results: Row[] };
export type Health = { ok: boolean; llm: string; chunks: number };

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${API}${path}`, init);
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json();
}

export const api = {
  health: () => call<Health>("/health"),
  investigate: (question: string) =>
    call<Investigation>("/investigate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question }),
    }).then((r) => ({ ...r, question })),
  traces: () => call<TraceSummary[]>("/traces?limit=50"),
  trace: async (id: string): Promise<Investigation> => {
    const t = await call<{ id: string; question: string; created_at: string; steps: Step[]; report: Report; actions: Action[] }>(`/traces/${id}`);
    const sum = (k: "ms" | "input_tokens" | "output_tokens" | "cost_usd") => t.steps.reduce((a, s) => a + s[k], 0);
    return {
      trace_id: t.id,
      question: t.question,
      created_at: t.created_at,
      report: t.report,
      steps: t.steps,
      actions: t.actions,
      totals: { ms: Math.round(sum("ms") * 10) / 10, input_tokens: sum("input_tokens"), output_tokens: sum("output_tokens"), cost_usd: sum("cost_usd") },
    };
  },
  decide: (id: number, decision: "approve" | "reject") => call<Action>(`/actions/${id}/${decision}`, { method: "POST" }),
  evals: () => call<EvalResults>("/evals"),
};

export const AGENTS = [
  { id: "supervisor", label: "Supervisor", role: "Plans the investigation" },
  { id: "analyst", label: "Analyst", role: "Queries the data with safe SQL" },
  { id: "researcher", label: "Researcher", role: "Searches docs and tickets" },
  { id: "investigator", label: "Investigator", role: "Links causes to evidence" },
  { id: "verifier", label: "Verifier", role: "Rejects unsupported claims" },
  { id: "reporter", label: "Reporter", role: "Writes the report" },
] as const;

export const pct = (v: number, digits = 1) => `${(v * 100).toFixed(digits)}%`;
export const eur = (v: number) => `€${Math.round(v).toLocaleString("en-IE")}`;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export type Stats = {
  investigations: number;
  p50_ms: number;
  p95_ms: number;
  tokens: number;
  cost_usd: number;
  sql_blocked: number;
  actions: Record<string, number>;
  agents: Record<string, number>;
  recent_ms: number[];
};

export const extra = {
  stats: () => call<Stats>("/stats"),
  sql: async (sql: string): Promise<{ ok: true; sql: string; rows: Row[] } | { ok: false; reason: string }> => {
    const r = await fetch(`${API}/sql`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sql }) });
    const body = await r.json();
    if (r.ok) return { ok: true, ...body };
    return { ok: false, reason: String(body.detail ?? r.statusText).replace(/^rejected: /, "") };
  },
};

export type GraphDef = {
  nodes: { id: string; source: string | null }[];
  edges: { source: string; target: string; conditional: boolean }[];
  build: string;
};
export type Span = { id: string; parent: string | null; name: string; start_us: number; duration_us: number; attributes: Record<string, string | number> };

export const hood = {
  graph: () => call<GraphDef>("/graph"),
  spans: (id: string) => call<{ otel_trace_id: string; spans: Span[] }>(`/traces/${id}/spans`),
  openapi: () => call<{ paths: Record<string, Record<string, { summary?: string; description?: string; parameters?: { name: string; in: string; required?: boolean }[] }>> }>("/openapi.json"),
  raw: async (method: string, path: string, body?: unknown) => {
    const t = performance.now();
    const r = await fetch(`${API}${path}`, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text();
    return { status: r.status, ms: Math.round(performance.now() - t), text };
  },
};

/** True when the UI talks to a local API, where Jaeger and Grafana also run. */
export const LOCAL = API.includes("localhost") || API.includes("127.0.0.1");
