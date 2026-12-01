"use client";

import { useInView } from "motion/react";
import { ReactNode, useRef } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cap, Investigation } from "@/lib/api";
import { Reveal, SectionHead } from "./motion";

export const P = { ink: "#141413", clay: "#d97757", olive: "#788c5d", sky: "#6a9bcc", rose: "#c4645c", line: "#e3e1d7", card2: "#d5d2c8", faint: "#8f8d85" };
export const tip = {
  contentStyle: { background: "#faf9f5", border: "1px solid #e3e1d7", borderRadius: 12, fontSize: 12, boxShadow: "0 10px 30px -12px rgba(20,20,19,.2)" },
  labelStyle: { color: "#5e5d59", marginBottom: 4 },
};
export const ax = { stroke: "transparent", tickLine: false };
const month = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleString("en", { month: "short" });

export function ChartCard({ title, caption, children, className = "", delay = 0, h = "h-72" }: { title: string; caption: string; children: (inView: boolean) => ReactNode; className?: string; delay?: number; h?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-120px" });
  return (
    <Reveal delay={delay} className={className}>
      <figure ref={ref} className="h-full rounded-[24px] border border-line bg-white/60 p-6 transition-shadow duration-500 hover:shadow-[0_24px_60px_-30px_rgba(20,20,19,0.3)] md:p-8">
        <figcaption className="font-serif text-2xl leading-tight">{title}</figcaption>
        <div className={`mt-6 ${h}`}>{inView && children(inView)}</div>
        <p className="mt-5 text-[14px] leading-relaxed text-mute">{caption}</p>
      </figure>
    </Reveal>
  );
}

export function Evidence({ inv }: { inv: Investigation }) {
  const c = inv.report.charts;
  const supported = new Set(inv.report.causes.filter((x) => x.supported).map((x) => x.cause));

  const months = [...new Set(c.tickets_by_month.map((r) => String(r.month)))].sort();
  const tickets = months.map((m) => {
    const row = (cat: string) => Number(c.tickets_by_month.find((r) => r.month === m && r.category === cat)?.tickets ?? 0);
    const total = c.tickets_by_month.filter((r) => r.month === m).reduce((t, r) => t + Number(r.tickets), 0);
    return { month: m, Bugs: row("bug"), Billing: row("billing"), Other: total - row("bug") - row("billing") };
  });
  const releaseByMonth = new Map<string, string[]>();
  for (const r of c.releases ?? []) {
    const m = String(r.released_at).slice(0, 7);
    if (months.includes(m)) releaseByMonth.set(m, [...(releaseByMonth.get(m) ?? []), `v${r.version}`]);
  }
  const segments = [...new Set(c.churn_by_segment.map((r) => String(r.segment)))].map((s) => {
    const rate = (q: string) => {
      const r = c.churn_by_segment.find((x) => x.segment === s && String(x.quarter).startsWith(q))!;
      return Math.round((Number(r.churned) / Number(r.active_at_start)) * 1000) / 10;
    };
    return { segment: s, Q2: rate("Q2"), Q3: rate("Q3") };
  });
  const response = c.response_time.map((r) => ({ month: String(r.month), hours: Number(r.avg_first_response_hours) }));
  const reasons = c.churn_reasons.map((r) => ({ reason: cap(String(r.churn_reason)), customers: Number(r.customers), ok: supported.has(String(r.churn_reason)) }));

  return (
    <section id="evidence" className="border-t border-line px-5 py-28 md:py-36">
      <div className="mx-auto max-w-6xl">
        <SectionHead n="03" kicker="Show your work" title="The evidence, in four charts.">
          Pulled straight from the analyst&apos;s SQL. The story is visible before you read a word: a release, a price change and a slower support queue, all in the same summer.
        </SectionHead>

        <div className="grid gap-5 lg:grid-cols-2">
          <ChartCard
            className="lg:col-span-2"
            title="Support tickets per month"
            caption="Bug tickets jump the month release 4.2 shipped a new mobile sync engine. Billing tickets climb after the August price change."
          >
            {() => (
              <ResponsiveContainer>
                <AreaChart data={tickets} margin={{ top: 26, right: 24, left: 4, bottom: 0 }}>
                  <defs>
                    {[["Bugs", P.clay], ["Billing", P.sky], ["Other", P.card2]].map(([k, col]) => (
                      <linearGradient key={k} id={`g-${k}`} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor={col} stopOpacity={0.55} />
                        <stop offset="100%" stopColor={col} stopOpacity={0.05} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid vertical={false} stroke={P.line} />
                  <XAxis dataKey="month" tickFormatter={month} {...ax} />
                  <YAxis {...ax} />
                  <Tooltip {...tip} labelFormatter={month} />
                  {[...releaseByMonth].map(([m, v]) => (
                    <ReferenceLine key={m} x={m} stroke={P.ink} strokeDasharray="2 4" label={{ value: v.join(" · "), position: "top", fill: P.ink, fontSize: 11, fontFamily: "var(--font-mono)" }} />
                  ))}
                  <Area type="monotone" dataKey="Other" stackId="1" stroke={P.faint} fill="url(#g-Other)" strokeWidth={1.5} animationDuration={1600} />
                  <Area type="monotone" dataKey="Billing" stackId="1" stroke={P.sky} fill="url(#g-Billing)" strokeWidth={2} animationDuration={1600} />
                  <Area type="monotone" dataKey="Bugs" stackId="1" stroke={P.clay} fill="url(#g-Bugs)" strokeWidth={2} animationDuration={1600} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard delay={0.05} title="Churn rate by segment" caption="Small businesses, where mobile use and the Starter plan are most common, saw the biggest jump.">
            {() => (
              <ResponsiveContainer>
                <BarChart data={segments} margin={{ top: 8, right: 8, left: -14, bottom: 0 }} barGap={6}>
                  <CartesianGrid vertical={false} stroke={P.line} />
                  <XAxis dataKey="segment" {...ax} />
                  <YAxis {...ax} unit="%" />
                  <Tooltip {...tip} formatter={(v) => `${v}%`} />
                  <Bar dataKey="Q2" fill={P.card2} radius={[6, 6, 0, 0]} animationDuration={1400} />
                  <Bar dataKey="Q3" fill={P.clay} radius={[6, 6, 0, 0]} animationDuration={1400} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard delay={0.1} title="Hours to first reply" caption="Replies slowed past the 8 hour SLA after support moved to a single global queue in late June.">
            {() => (
              <ResponsiveContainer>
                <LineChart data={response} margin={{ top: 8, right: 16, left: -14, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={P.line} />
                  <XAxis dataKey="month" tickFormatter={month} {...ax} />
                  <YAxis {...ax} />
                  <Tooltip {...tip} labelFormatter={month} />
                  <ReferenceLine y={8} stroke={P.rose} strokeDasharray="4 4" label={{ value: "SLA · 8h", position: "insideTopLeft", fill: P.rose, fontSize: 11 }} />
                  <Line type="monotone" dataKey="hours" stroke={P.ink} strokeWidth={2.5} dot={{ r: 4, fill: "#faf9f5", stroke: P.ink, strokeWidth: 2 }} animationDuration={1800} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard className="lg:col-span-2" delay={0.05} h="h-80" title="Why customers said they left" caption="Clay bars are causes the verifier accepted. Grey ones are reasons no internal document explains, so they did not make the report.">
            {() => (
              <ResponsiveContainer>
                <BarChart data={reasons} layout="vertical" margin={{ top: 0, right: 24, left: 30, bottom: 0 }}>
                  <XAxis type="number" {...ax} />
                  <YAxis type="category" dataKey="reason" width={170} {...ax} tick={{ fill: "#141413", fontSize: 13 }} />
                  <Tooltip {...tip} />
                  <Bar dataKey="customers" radius={[0, 8, 8, 0]} barSize={18} animationDuration={1400}>
                    {reasons.map((r) => (
                      <Cell key={r.reason} fill={r.ok ? P.clay : P.card2} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        </div>
      </div>
    </section>
  );
}
