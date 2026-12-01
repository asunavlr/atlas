"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from "recharts";
import { extra, Investigation, LOCAL, Row, Stats } from "@/lib/api";
import { P, tip } from "./Evidence";
import { CountUp, ease, Reveal, SectionHead } from "./motion";

const AGENT_COLOR: Record<string, string> = { supervisor: "#8f8d85", analyst: P.sky, researcher: P.olive, investigator: P.clay, verifier: P.rose, reporter: P.ink };

const PRESETS = [
  { label: "Count customers by segment", sql: "SELECT segment, count(*) AS customers FROM customers GROUP BY segment" },
  { label: "Drop a table", sql: "DROP TABLE customers" },
  { label: "Sneak a delete in", sql: "SELECT 1; DELETE FROM tickets" },
  { label: "Read internal tables", sql: "SELECT * FROM traces" },
];

export function Observability({ inv }: { inv: Investigation }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const load = () => extra.stats().then(setStats).catch(() => {});
  useEffect(() => {
    load();
  }, [inv.trace_id]);

  const total = inv.steps.reduce((t, s) => t + s.ms, 0) || 1;
  let offset = 0;

  return (
    <section id="observability" className="border-t border-line px-5 py-28 md:py-36">
      <div className="mx-auto max-w-6xl">
        <SectionHead n="04" kicker="Observability" title="Nothing is a black box.">
          Every step is traced with its latency, tokens and cost, and exported through OpenTelemetry and Prometheus. Here is the same data, live, without leaving the page.
        </SectionHead>

        {stats && (
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[24px] border border-line bg-line md:grid-cols-4">
            {[
              { k: "Investigations", v: <CountUp value={stats.investigations} /> },
              { k: "Median run", v: <CountUp value={stats.p50_ms} format={(x) => `${x.toFixed(0)} ms`} /> },
              { k: "p95 run", v: <CountUp value={stats.p95_ms} format={(x) => `${x.toFixed(0)} ms`} /> },
              { k: "Spent on LLMs", v: <span>$0.00</span> },
            ].map((s, i) => (
              <Reveal key={s.k} delay={i * 0.06} className="bg-bg p-6 md:p-7">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-faint">{s.k}</div>
                <div className="mt-3 font-serif text-4xl tabular-nums">{s.v}</div>
              </Reveal>
            ))}
          </div>
        )}

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <Reveal>
            <div className="h-full rounded-[24px] border border-line bg-white/60 p-6 md:p-8">
              <div className="flex items-baseline justify-between">
                <h3 className="font-serif text-2xl">This run, span by span</h3>
                <span className="font-mono text-[12px] text-faint">{total.toFixed(1)} ms</span>
              </div>
              <ol className="mt-6 space-y-1.5" data-lenis-prevent>
                {inv.steps.map((s, i) => {
                  const left = (offset / total) * 100;
                  const width = Math.max((s.ms / total) * 100, 0.8);
                  offset += s.ms;
                  return (
                    <li key={i} className="group grid grid-cols-[92px_minmax(0,1fr)] items-center gap-3 text-[12px] sm:grid-cols-[100px_minmax(0,1fr)_minmax(0,1.2fr)_56px]">
                      <span className="flex items-center gap-2 capitalize text-mute">
                        <span className="size-2 rounded-full" style={{ background: AGENT_COLOR[s.agent] }} />
                        {s.agent}
                      </span>
                      <span className="truncate text-faint transition group-hover:text-ink">{s.detail}</span>
                      <div className="relative hidden h-2 rounded-full bg-card sm:block">
                        <motion.div
                          className="absolute h-full rounded-full"
                          style={{ left: `${left}%`, background: AGENT_COLOR[s.agent] }}
                          initial={{ width: 0 }}
                          whileInView={{ width: `${width}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.8, ease, delay: i * 0.03 }}
                        />
                      </div>
                      <span className="hidden text-right font-mono tabular-nums text-faint sm:block">{s.ms.toFixed(1)}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </Reveal>

          <div className="grid gap-5">
            <Reveal delay={0.08}>
              <div className="rounded-[24px] border border-line bg-white/60 p-6 md:p-8">
                <h3 className="font-serif text-2xl">Latency, last runs</h3>
                <div className="mt-4 h-28">
                  {stats && (
                    <ResponsiveContainer>
                      <AreaChart data={stats.recent_ms.map((ms, i) => ({ i, ms }))} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="lat" x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0%" stopColor={P.clay} stopOpacity={0.35} />
                            <stop offset="100%" stopColor={P.clay} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <YAxis hide domain={[0, "dataMax"]} />
                        <Tooltip {...tip} formatter={(v) => [`${v} ms`, "run"]} labelFormatter={() => ""} />
                        <Area type="monotone" dataKey="ms" stroke={P.clay} strokeWidth={2} fill="url(#lat)" animationDuration={1400} />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </Reveal>
            <Reveal delay={0.12}>
              <div className="rounded-[24px] border border-line bg-white/60 p-6 md:p-8">
                <h3 className="font-serif text-2xl">Average time per agent</h3>
                <ul className="mt-5 space-y-3">
                  {stats &&
                    Object.entries(stats.agents)
                      .sort((a, b) => b[1] - a[1])
                      .map(([a, ms], i, arr) => (
                        <li key={a} className="grid grid-cols-[90px_1fr_60px] items-center gap-3 text-[13px]">
                          <span className="capitalize text-mute">{a}</span>
                          <div className="h-1.5 rounded-full bg-card">
                            <motion.div
                              className="h-full rounded-full"
                              style={{ background: AGENT_COLOR[a] }}
                              initial={{ width: 0 }}
                              whileInView={{ width: `${(ms / arr[0][1]) * 100}%` }}
                              viewport={{ once: true }}
                              transition={{ duration: 1, ease, delay: i * 0.06 }}
                            />
                          </div>
                          <span className="text-right font-mono text-[12px] tabular-nums text-faint">{ms.toFixed(1)} ms</span>
                        </li>
                      ))}
                </ul>
              </div>
            </Reveal>
          </div>
        </div>

        <Guardrail onBlocked={load} blocked={stats?.sql_blocked ?? 0} />

        {LOCAL && <Reveal>
          <p className="mt-8 text-center text-[13px] text-faint">
            Also exported to{" "}
            <a className="underline decoration-line underline-offset-4 hover:text-ink" href="http://localhost:16686" target="_blank">Jaeger</a>,{" "}
            <a className="underline decoration-line underline-offset-4 hover:text-ink" href="http://localhost:3001" target="_blank">Grafana</a> and the{" "}
            <a className="underline decoration-line underline-offset-4 hover:text-ink" href="http://localhost:8000/docs" target="_blank">API docs</a>, when running locally.
          </p>
        </Reveal>}
      </div>
    </section>
  );
}

function Guardrail({ onBlocked, blocked }: { onBlocked: () => void; blocked: number }) {
  const [sql, setSql] = useState(PRESETS[1].sql);
  const [res, setRes] = useState<Awaited<ReturnType<typeof extra.sql>> | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(q = sql) {
    setSql(q);
    setBusy(true);
    const r = await extra.sql(q).catch(() => ({ ok: false as const, reason: "API offline" }));
    setRes(r);
    setBusy(false);
    if (!r.ok) onBlocked();
  }

  return (
    <Reveal>
      <div className="mt-5 overflow-hidden rounded-[24px] bg-ink text-bg">
        <div className="grid gap-8 p-6 md:grid-cols-[1fr_1.3fr] md:p-10">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-clay">Try to break it</div>
            <h3 className="mt-3 font-serif text-4xl leading-tight">The analyst can only read.</h3>
            <p className="mt-4 text-[15px] leading-relaxed text-[#b9b7ae]">
              Every query an agent writes is parsed into a syntax tree first. One SELECT, allowed tables only, run inside a read-only transaction with a timeout. Go on, try something nasty.
            </p>
            <div className="mt-6 font-mono text-[12px] text-[#8f8d85]">
              Blocked so far: <span className="text-bg">{blocked}</span>
            </div>
          </div>
          <div>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button key={p.label} onClick={() => run(p.sql)} className="rounded-full border border-white/15 px-3 py-1.5 text-[12px] text-[#d5d2c8] transition hover:border-clay hover:text-bg">
                  {p.label}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run();
              }}
              className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-2 focus-within:border-white/25"
            >
              <textarea
                value={sql}
                onChange={(e) => setSql(e.target.value)}
                rows={3}
                spellCheck={false}
                className="w-full resize-none bg-transparent p-3 font-mono text-[13px] text-bg outline-none"
              />
              <div className="flex justify-end">
                <button disabled={busy} className="rounded-xl bg-bg px-4 py-2 text-[13px] text-ink transition hover:bg-clay hover:text-bg">
                  {busy ? "Running…" : "Run query"}
                </button>
              </div>
            </form>
            <AnimatePresence mode="wait">
              {res && (
                <motion.div key={JSON.stringify(res).slice(0, 80)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} className="mt-4 font-mono text-[12px]">
                  {res.ok ? (
                    <div>
                      <div className="text-[#a3b98a]">✓ Allowed · read-only · {res.rows.length} rows</div>
                      <Table rows={res.rows.slice(0, 5)} />
                    </div>
                  ) : (
                    <div className="rounded-xl bg-rose/15 px-4 py-3 text-[#f0a49c]">✕ Blocked: {res.reason}</div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

function Table({ rows }: { rows: Row[] }) {
  if (!rows.length) return null;
  const cols = Object.keys(rows[0]);
  return (
    <table className="mt-3 w-full text-left text-[#d5d2c8]">
      <thead>
        <tr>{cols.map((c) => <th key={c} className="border-b border-white/10 py-1.5 pr-4 font-normal text-[#8f8d85]">{c}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>{cols.map((c) => <td key={c} className="py-1.5 pr-4">{String(r[c])}</td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}
