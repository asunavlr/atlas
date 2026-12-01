"use client";

import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cap, Row } from "@/lib/api";
import { Card, SectionTitle } from "./ui";

const C = { grid: "#1f1f23", accent: "#8b9cff", bad: "#fb7185", warn: "#fbbf24", good: "#4ade80", muted: "#52525b", violet: "#c4b5fd" };
const CATEGORY_COLOR: Record<string, string> = { bug: C.bad, billing: C.warn, "how-to": C.muted, "feature-request": "#3f3f46", performance: C.violet };

const tooltip = {
  contentStyle: { background: "#17171a", border: "1px solid #2e2e33", borderRadius: 10, fontSize: 12, padding: "8px 10px" },
  labelStyle: { color: "#a1a1aa", marginBottom: 4 },
  itemStyle: { padding: 0 },
};
const axis = { stroke: "transparent", tickLine: false, tick: { fill: "#6b6b74", fontSize: 11 } };
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleString("en", { month: "short" });

function Panel({ title, note, children, className = "" }: { title: string; note: string; children: React.ReactNode; className?: string }) {
  return (
    <Card className={`p-5 ${className}`}>
      <SectionTitle>{title}</SectionTitle>
      <div className="h-64">{children}</div>
      <p className="mt-4 text-xs leading-relaxed text-subtle">{note}</p>
    </Card>
  );
}

export function EvidenceCharts({ charts, supported }: { charts: Record<string, Row[]>; supported: string[] }) {
  // one marker per month, so releases shipped in the same month share a label
  const releaseMonths = new Map<string, string[]>();
  for (const r of charts.releases ?? []) {
    if (String(r.released_at) < "2026-04-01") continue;
    const m = String(r.released_at).slice(0, 7);
    releaseMonths.set(m, [...(releaseMonths.get(m) ?? []), `v${r.version}`]);
  }

  const months = [...new Set((charts.tickets_by_month ?? []).map((r) => String(r.month)))].sort();
  const categories = [...new Set((charts.tickets_by_month ?? []).map((r) => String(r.category)))];
  const tickets = months.map((m) => ({
    month: m,
    ...Object.fromEntries(categories.map((c) => [c, Number(charts.tickets_by_month.find((r) => r.month === m && r.category === c)?.tickets ?? 0)])),
  }));

  const segments = [...new Set((charts.churn_by_segment ?? []).map((r) => String(r.segment)))];
  const bySegment = segments.map((s) => {
    const rate = (q: string) => {
      const r = charts.churn_by_segment.find((x) => x.segment === s && String(x.quarter).startsWith(q));
      return r ? Math.round((Number(r.churned) / Number(r.active_at_start)) * 1000) / 10 : 0;
    };
    return { segment: s, Q2: rate("Q2"), Q3: rate("Q3") };
  });

  const response = (charts.response_time ?? []).map((r) => ({ month: String(r.month), hours: Number(r.avg_first_response_hours), breaches: Number(r.sla_breaches) }));
  const reasons = (charts.churn_reasons ?? []).map((r) => ({
    reason: cap(String(r.churn_reason)),
    customers: Number(r.customers),
    verified: supported.includes(String(r.churn_reason)),
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel
        className="lg:col-span-2"
        title="Support tickets per month, with releases"
        note="Bug tickets jump right after release 4.2 shipped the new mobile sync engine. Billing tickets rise after the August price change."
      >
        <ResponsiveContainer>
          <BarChart data={tickets} margin={{ top: 18, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={C.grid} />
            <XAxis dataKey="month" tickFormatter={monthLabel} {...axis} />
            <YAxis {...axis} />
            <Tooltip {...tooltip} labelFormatter={monthLabel} />
            <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 12, color: "#a1a1aa", paddingTop: 8 }} />
            {categories.map((c) => (
              <Bar key={c} dataKey={c} stackId="t" fill={CATEGORY_COLOR[c] ?? C.muted} name={cap(c)} />
            ))}
            {[...releaseMonths].map(([m, versions]) => (
              <ReferenceLine key={m} x={m} stroke={C.accent} strokeDasharray="3 3" label={{ value: versions.join(" · "), position: "top", fill: C.accent, fontSize: 10 }} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      <Panel title="Churn rate by segment (%)" note="SMB, the segment with the most mobile users and Starter plans, more than doubled its churn rate.">
        <ResponsiveContainer>
          <BarChart data={bySegment} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barGap={4}>
            <CartesianGrid vertical={false} stroke={C.grid} />
            <XAxis dataKey="segment" {...axis} />
            <YAxis {...axis} unit="%" />
            <Tooltip {...tooltip} formatter={(v) => `${v}%`} />
            <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
            <Bar dataKey="Q2" fill={C.muted} radius={[4, 4, 0, 0]} />
            <Bar dataKey="Q3" fill={C.accent} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      <Panel title="Average first response time (hours)" note="Response times crossed the 8 hour SLA after the support team moved to a single global queue in late June.">
        <ResponsiveContainer>
          <LineChart data={response} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={C.grid} />
            <XAxis dataKey="month" tickFormatter={monthLabel} {...axis} />
            <YAxis {...axis} />
            <Tooltip {...tooltip} labelFormatter={monthLabel} />
            <ReferenceLine y={8} stroke={C.bad} strokeDasharray="4 4" label={{ value: "SLA 8h", position: "insideTopLeft", fill: C.bad, fontSize: 10 }} />
            <Line dataKey="hours" name="Avg hours" stroke={C.accent} strokeWidth={2} dot={{ r: 3, fill: C.accent }} />
          </LineChart>
        </ResponsiveContainer>
      </Panel>

      <Panel className="lg:col-span-2" title="Why customers left in Q3" note="Reasons recorded at cancellation. Highlighted: verified causes. Grey: reasons no internal document explains, so the verifier rejected them.">
        <ResponsiveContainer>
          <BarChart data={reasons} layout="vertical" margin={{ top: 0, right: 16, left: 40, bottom: 0 }}>
            <CartesianGrid horizontal={false} stroke={C.grid} />
            <XAxis type="number" {...axis} />
            <YAxis type="category" dataKey="reason" width={150} {...axis} tick={{ fill: "#a1a1aa", fontSize: 12 }} />
            <Tooltip {...tooltip} />
            <Bar dataKey="customers" name="Customers" radius={[0, 4, 4, 0]} barSize={14}>
              {reasons.map((r) => (
                <Cell key={r.reason} fill={r.verified ? C.accent : "#3f3f46"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Panel>
    </div>
  );
}
