"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { API, GraphDef, hood, Investigation, LOCAL, Span } from "@/lib/api";
import { Code } from "./Code";
import { ease, Reveal, SectionHead } from "./motion";

export function Hood({ inv }: { inv: Investigation }) {
  return (
    <section id="hood" className="border-t border-line px-5 py-28 md:py-36">
      <div className="mx-auto max-w-6xl">
        <SectionHead n="06" kicker="Under the hood" title="Open the hood.">
          The real LangGraph definition, the real OpenTelemetry trace of the run above, and the live API. Nothing here is a screenshot.
        </SectionHead>
        <div className="space-y-24">
          <LangGraphView />
          <TraceView inv={inv} />
          <ApiView traceId={inv.trace_id} />
        </div>
      </div>
    </section>
  );
}

function Sub({ k, title, text }: { k: string; title: string; text: string }) {
  return (
    <Reveal>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-clay">{k}</div>
          <h3 className="mt-2 font-serif text-4xl">{title}</h3>
        </div>
        <p className="max-w-md text-[14px] leading-relaxed text-mute">{text}</p>
      </div>
    </Reveal>
  );
}

/* ---------------- LangGraph ---------------- */

const ORDER = ["__start__", "supervisor", "analyst", "researcher", "investigator", "verifier", "reporter", "__end__"];

function LangGraphView() {
  const [g, setG] = useState<GraphDef | null>(null);
  const [sel, setSel] = useState<string>("build_graph");
  useEffect(() => {
    hood.graph().then(setG).catch(() => {});
  }, []);
  if (!g) return null;

  const order = ORDER.filter((id) => g.nodes.some((n) => n.id === id));
  const y = (id: string) => 36 + order.indexOf(id) * 66;
  const code = sel === "build_graph" ? g.build : g.nodes.find((n) => n.id === sel)?.source ?? "";
  const buildHighlight = sel === "build_graph" ? code.split("\n").flatMap((l, i) => (/add_(conditional_)?edge|set_entry_point/.test(l) ? [i + 1] : [])) : [];

  return (
    <div>
      <Sub k="LangGraph" title="The graph, as LangGraph compiles it." text="Nodes and edges below come from GRAPH.get_graph() at runtime. Click a node to read its code. The dashed edge is the supervisor's conditional route." />
      <Reveal>
        <div className="grid overflow-hidden rounded-[24px] border border-line lg:grid-cols-[300px_1fr]">
          <div className="border-b border-line bg-white/60 p-6 lg:border-b-0 lg:border-r">
            <svg viewBox={`0 0 300 ${y("__end__") + 36}`} className="mx-auto w-full max-w-[280px]">
              {g.edges.map((e) => {
                const y1 = y(e.source) + 16;
                const y2 = y(e.target) - 16;
                const skip = order.indexOf(e.target) - order.indexOf(e.source) > 1;
                const d = skip ? `M 175 ${y(e.source)} C 245 ${y(e.source)}, 245 ${y(e.target)}, 175 ${y(e.target)}` : `M 110 ${y1} L 110 ${y2}`;
                return (
                  <g key={`${e.source}-${e.target}`}>
                    <motion.path
                      d={d}
                      fill="none"
                      stroke={e.conditional ? "var(--color-clay)" : "var(--color-ink)"}
                      strokeWidth={1.3}
                      strokeDasharray={e.conditional ? "4 4" : undefined}
                      initial={{ pathLength: 0 }}
                      whileInView={{ pathLength: 1 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.9, ease, delay: 0.2 + order.indexOf(e.source) * 0.08 }}
                    />
                    {!skip && <path d={`M 106 ${y2 - 5} L 110 ${y2} L 114 ${y2 - 5}`} fill="none" stroke={e.conditional ? "var(--color-clay)" : "var(--color-ink)"} strokeWidth={1.3} />}
                    {skip && (
                      <text x={236} y={(y(e.source) + y(e.target)) / 2 + 4} textAnchor="start" fontSize={10} fontFamily="var(--font-mono)" fill="var(--color-clay)">
                        if no data
                      </text>
                    )}
                  </g>
                );
              })}
              {order.map((id) => {
                const terminal = id.startsWith("__");
                const active = sel === id;
                return (
                  <g key={id} transform={`translate(${terminal ? 70 : 45} ${y(id) - 16})`} onClick={() => !terminal && setSel(id)} className={terminal ? "" : "cursor-pointer"}>
                    <rect
                      width={terminal ? 80 : 130}
                      height={32}
                      rx={16}
                      fill={active ? "var(--color-ink)" : terminal ? "var(--color-card)" : "#fff"}
                      stroke={active ? "var(--color-ink)" : "var(--color-line)"}
                      className="transition-colors"
                    />
                    <text x={terminal ? 40 : 65} y={20.5} textAnchor="middle" fontSize={terminal ? 10 : 13} fontFamily={terminal ? "var(--font-mono)" : "var(--font-sans)"} fill={active ? "var(--color-bg)" : terminal ? "var(--color-faint)" : "var(--color-ink)"}>
                      {terminal ? id.replaceAll("_", "") : id}
                    </text>
                  </g>
                );
              })}
            </svg>
            <button
              onClick={() => setSel("build_graph")}
              className={`mt-4 w-full rounded-full border px-4 py-2 font-mono text-[12px] transition ${sel === "build_graph" ? "border-ink bg-ink text-bg" : "border-line text-mute hover:border-ink/30 hover:text-ink"}`}
            >
              build_graph()
            </button>
          </div>
          <div className="min-w-0 bg-ink">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3 font-mono text-[12px] text-[#8f8d85]">
              <span>apps/api/atlas/agents/graph.py</span>
              <span className="text-clay">{sel === "build_graph" ? "build_graph()" : `${sel}(state)`}</span>
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={sel} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                <Code code={code} highlight={buildHighlight} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </Reveal>
    </div>
  );
}

/* ---------------- Trace ---------------- */

const AGENT_COLOR: Record<string, string> = { supervisor: "#8f8d85", analyst: "#6a9bcc", researcher: "#788c5d", investigator: "#d97757", verifier: "#c4645c", reporter: "#141413" };

function spanColor(name: string) {
  if (name.startsWith("agent.")) return AGENT_COLOR[name.slice(6)] ?? "#141413";
  if (/^(SELECT|WITH|SET|INSERT|UPDATE|BEGIN|COMMIT)/.test(name)) return "#b5b2a7";
  return "#141413";
}

type Row = Span & { depth: number; children: number };

function TraceView({ inv }: { inv: Investigation }) {
  const [spans, setSpans] = useState<Span[] | null>(null);
  const [otelId, setOtelId] = useState("");
  const [err, setErr] = useState("");
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState<Row | null>(null);

  useEffect(() => {
    setSpans(null);
    setErr("");
    // spans reach Jaeger in batches, so retry for a few seconds after a fresh run
    if (!LOCAL) {
      setErr("serverless");
      return;
    }
    let tries = 0;
    let t: ReturnType<typeof setTimeout>;
    const attempt = () =>
      hood
        .spans(inv.trace_id)
        .then((r) => {
          setSpans(r.spans);
          setOtelId(r.otel_trace_id);
        })
        .catch((e: Error) => {
          if (++tries < 5 && e.message.startsWith("404")) t = setTimeout(attempt, 1500);
          else
            setErr(
              e.message.startsWith("404")
                ? "This run has no spans in Jaeger (it ran before tracing was on). Ask a new question above to see a live trace."
                : "Jaeger is not running. Start it with: docker compose up -d jaeger",
            );
        });
    t = setTimeout(attempt, 1200);
    return () => clearTimeout(t);
  }, [inv.trace_id]);

  const rows = useMemo(() => {
    if (!spans) return [];
    const kids = new Map<string | null, Span[]>();
    for (const s of spans) kids.set(s.parent, [...(kids.get(s.parent) ?? []), s]);
    const ids = new Set(spans.map((s) => s.id));
    const roots = spans.filter((s) => !s.parent || !ids.has(s.parent));
    const out: Row[] = [];
    const walk = (s: Span, depth: number) => {
      const ch = kids.get(s.id) ?? [];
      out.push({ ...s, depth, children: ch.length });
      if (!closed.has(s.id)) ch.forEach((c) => walk(c, depth + 1));
    };
    roots.forEach((r) => walk(r, 0));
    return out;
  }, [spans, closed]);

  const total = spans ? Math.max(...spans.map((s) => s.start_us + s.duration_us)) : 1;
  const toggle = (id: string) => setClosed((c) => {
    const n = new Set(c);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });

  return (
    <div>
      <Sub k="OpenTelemetry" title="The trace of the run above." text="Read back from Jaeger. The HTTP request, each agent span and every SQL query it issued, nested the way OpenTelemetry recorded them. Click a span for its attributes." />
      <Reveal>
        <div className="overflow-hidden rounded-[24px] border border-line bg-white/60">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4 font-mono text-[12px] text-faint">
            <span>trace {otelId ? `${otelId.slice(0, 16)}…` : inv.trace_id}</span>
            {spans && (
              <span>
                {spans.length} spans · {(total / 1000).toFixed(1)} ms
              </span>
            )}
          </div>
          {!spans && !err && <div className="px-6 py-10 text-[14px] text-faint">Fetching spans from Jaeger…</div>}
          {err && !LOCAL && (
            <div className="p-6">
              <p className="mb-5 max-w-2xl text-[14px] leading-relaxed text-mute">
                Live traces need Jaeger, which runs next to the API with <code className="rounded bg-card px-1.5 py-0.5 font-mono text-[12px]">docker compose up</code>. This public demo
                runs serverless, so here is a real trace from a local run: one request, every agent, every SQL query.
              </p>
              <img src="/jaeger-trace.png" alt="One /investigate request in Jaeger" className="w-full rounded-xl border border-line" />
            </div>
          )}
          {err && LOCAL && <div className="px-6 py-10 text-[14px] text-mute">{err}</div>}
          {spans && (
            <div className="grid lg:grid-cols-[1fr_340px]">
              <ol data-lenis-prevent className="max-h-[560px] overflow-auto py-2">
                {rows.map((r) => (
                  <li key={r.id}>
                    <button
                      onClick={() => setSel(r)}
                      className={`grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_64px] items-center gap-3 px-6 py-1.5 text-left text-[12px] transition hover:bg-card ${sel?.id === r.id ? "bg-card" : ""}`}
                    >
                      <span className="flex min-w-0 items-center" style={{ paddingLeft: r.depth * 16 }}>
                        {r.children > 0 ? (
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              toggle(r.id);
                            }}
                            className="mr-1.5 inline-block w-3 text-faint transition hover:text-ink"
                          >
                            {closed.has(r.id) ? "▸" : "▾"}
                          </span>
                        ) : (
                          <span className="mr-1.5 inline-block w-3" />
                        )}
                        <span className="mr-2 size-1.5 shrink-0 rounded-full" style={{ background: spanColor(r.name) }} />
                        <span className={`truncate ${r.name.startsWith("agent.") ? "font-medium" : "text-mute"}`}>
                          {r.name.startsWith("agent.") ? `${r.name.slice(6)} · ${r.attributes["atlas.detail"] ?? ""}` : r.name}
                        </span>
                      </span>
                      <span className="relative h-2 rounded-full bg-card">
                        <span
                          className="absolute h-full rounded-full"
                          style={{ left: `${(r.start_us / total) * 100}%`, width: `${Math.max((r.duration_us / total) * 100, 0.5)}%`, background: spanColor(r.name) }}
                        />
                      </span>
                      <span className="text-right font-mono tabular-nums text-faint">{(r.duration_us / 1000).toFixed(2)}</span>
                    </button>
                  </li>
                ))}
              </ol>
              <div className="border-t border-line p-6 lg:border-l lg:border-t-0">
                {sel ? (
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-faint">Span</div>
                    <div className="mt-2 break-words text-[15px] font-medium">{sel.name}</div>
                    <dl className="mt-5 space-y-3 text-[12px]">
                      <Attr k="duration" v={`${(sel.duration_us / 1000).toFixed(2)} ms`} />
                      <Attr k="start" v={`+${(sel.start_us / 1000).toFixed(2)} ms`} />
                      {Object.entries(sel.attributes).map(([k, v]) => (
                        <Attr key={k} k={k} v={String(v)} code={k === "db.statement"} />
                      ))}
                    </dl>
                  </div>
                ) : (
                  <p className="text-[14px] leading-relaxed text-faint">Select a span. SQL spans carry the exact statement Postgres ran; agent spans carry tokens and cost.</p>
                )}
              </div>
            </div>
          )}
        </div>
      </Reveal>
    </div>
  );
}

function Attr({ k, v, code }: { k: string; v: string; code?: boolean }) {
  return (
    <div>
      <dt className="font-mono text-faint">{k}</dt>
      <dd className={`mt-1 break-words ${code ? "max-h-48 overflow-auto rounded-lg bg-ink p-3 font-mono text-[11px] leading-relaxed text-[#d5d2c8]" : "text-ink"}`} data-lenis-prevent>
        {v}
      </dd>
    </div>
  );
}

/* ---------------- API ---------------- */

function examples(traceId: string): Record<string, { method: string; path: string; body?: unknown }> {
  return {
    "GET /health": { method: "GET", path: "/health" },
    "GET /stats": { method: "GET", path: "/stats" },
    "GET /evals": { method: "GET", path: "/evals" },
    "GET /graph": { method: "GET", path: "/graph" },
    "GET /search": { method: "GET", path: "/search?q=clock%20skew&k=3" },
    "POST /sql": { method: "POST", path: "/sql", body: { sql: "SELECT plan, count(*) AS customers FROM customers GROUP BY plan" } },
    "GET /sql/templates": { method: "GET", path: "/sql/templates" },
    "GET /traces": { method: "GET", path: "/traces?limit=3" },
    "GET /traces/{trace_id}": { method: "GET", path: `/traces/${traceId}` },
    "GET /traces/{trace_id}/spans": { method: "GET", path: `/traces/${traceId}/spans` },
    "POST /investigate": { method: "POST", path: "/investigate", body: { question: "Did the support reorganization affect retention?" } },
  };
}

const METHOD_STYLE: Record<string, string> = { get: "bg-olive/12 text-olive", post: "bg-clay/12 text-clay" };

function ApiView({ traceId }: { traceId: string }) {
  const [paths, setPaths] = useState<{ method: string; path: string; summary: string }[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [res, setRes] = useState<Record<string, { status: number; ms: number; text: string }>>({});
  const ex = examples(traceId);

  useEffect(() => {
    hood
      .openapi()
      .then((spec) =>
        setPaths(
          Object.entries(spec.paths).flatMap(([p, ops]) =>
            Object.entries(ops).map(([m, op]) => ({ method: m, path: p, summary: op.description?.split("\n")[0] || op.summary || "" })),
          ),
        ),
      )
      .catch(() => {});
  }, []);

  async function run(key: string) {
    const e = ex[key];
    const r = await hood.raw(e.method, e.path, e.body);
    setRes((x) => ({ ...x, [key]: r }));
  }

  return (
    <div>
      <Sub k="FastAPI" title="The API, live." text="Generated from the OpenAPI spec the server publishes. Every endpoint with a ▶ runs for real against the local API." />
      <Reveal>
        <ul className="overflow-hidden rounded-[24px] border border-line bg-white/60">
          {paths.map((p) => {
            const key = `${p.method.toUpperCase()} ${p.path}`;
            const example = ex[key];
            const r = res[key];
            const isOpen = open === key;
            return (
              <li key={key} className="border-b border-line last:border-b-0">
                <button onClick={() => setOpen(isOpen ? null : key)} className="grid w-full grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-4 px-6 py-4 text-left transition hover:bg-card">
                  <span className={`rounded-full px-2 py-1 text-center font-mono text-[11px] font-medium uppercase ${METHOD_STYLE[p.method] ?? "bg-card text-mute"}`}>{p.method}</span>
                  <span className="min-w-0">
                    <span className="font-mono text-[13px]">{p.path}</span>
                    <span className="ml-3 hidden text-[13px] text-faint sm:inline">{p.summary}</span>
                  </span>
                  <span className={`text-faint transition ${isOpen ? "rotate-90" : ""}`}>›</span>
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease }} className="overflow-hidden">
                      <div className="px-6 pb-6">
                        <p className="text-[14px] text-mute">{p.summary || "No description."}</p>
                        {example ? (
                          <>
                            <div className="mt-4 flex flex-wrap items-center gap-3">
                              <code className="rounded-lg bg-card px-3 py-2 font-mono text-[12px]">
                                curl -X {example.method} {API}
                                {example.path}
                                {example.body ? ` -d '${JSON.stringify(example.body)}'` : ""}
                              </code>
                              <button onClick={() => run(key)} className="rounded-full bg-ink px-4 py-2 text-[13px] text-bg transition hover:bg-clay">
                                ▶ Run
                              </button>
                            </div>
                            {r && (
                              <div className="mt-4 overflow-hidden rounded-xl bg-ink">
                                <div className="flex justify-between border-b border-white/10 px-4 py-2 font-mono text-[11px] text-[#8f8d85]">
                                  <span className={r.status < 400 ? "text-[#a3b98a]" : "text-[#f0a49c]"}>HTTP {r.status}</span>
                                  <span>{r.ms} ms</span>
                                </div>
                                <pre data-lenis-prevent className="max-h-72 overflow-auto p-4 font-mono text-[11.5px] leading-relaxed text-[#d5d2c8]">{pretty(r.text)}</pre>
                              </div>
                            )}
                          </>
                        ) : (
                          <p className="mt-3 font-mono text-[12px] text-faint">Changes data, so it runs from the approval buttons above, not from here.</p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </Reveal>
    </div>
  );
}

function pretty(text: string) {
  try {
    const s = JSON.stringify(JSON.parse(text), null, 2);
    const lines = s.split("\n");
    return lines.length > 120 ? lines.slice(0, 120).join("\n") + `\n… ${lines.length - 120} more lines` : s;
  } catch {
    return text;
  }
}
