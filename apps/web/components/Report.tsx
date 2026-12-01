"use client";

import { ArrowUpRight, Check, ChevronDown, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import { Action, api, cap, Cause, eur, Investigation, pct } from "@/lib/api";
import { CauseDrawer } from "./CauseDrawer";
import { EvidenceCharts } from "./Charts";
import { UnderTheHood } from "./UnderTheHood";
import { Badge, Card, SectionTitle } from "./ui";

type Tab = "overview" | "evidence" | "hood";

export function Report({ inv, onActions }: { inv: Investigation; onActions: (a: Action[]) => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [open, setOpen] = useState<Cause | null>(null);
  const { report, totals } = inv;
  const h = report.headline;
  const supported = report.causes.filter((c) => c.supported);
  const rejected = report.causes.filter((c) => !c.supported);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-subtle">
        <span className="font-mono">trace {inv.trace_id}</span>
        <span>·</span>
        <span>{(totals.ms / 1000).toFixed(2)}s</span>
        <span>·</span>
        <span>{(totals.input_tokens + totals.output_tokens).toLocaleString()} tokens</span>
        <span>·</span>
        <span>${totals.cost_usd.toFixed(4)}</span>
      </div>

      <p className="mt-3 max-w-4xl text-xl leading-relaxed tracking-tight text-balance sm:text-2xl">{report.summary}</p>

      {h?.q3_rate != null && (
        <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="Churn rate, Q3" value={pct(h.q3_rate)} delta={`+${((h.q3_rate - h.q2_rate) * 100).toFixed(1)} pts vs Q2 (${pct(h.q2_rate)})`} tone="bad" />
          <Kpi label="Customers lost, Q3" value={String(h.q3_churned)} delta={`${(h.q3_churned / h.q2_churned).toFixed(1)}x Q2 (${h.q2_churned})`} tone="bad" />
          <Kpi label="MRR lost, Q3" value={eur(h.q3_mrr_lost)} delta="Monthly recurring revenue" />
          <Kpi label="Causes verified" value={`${supported.length} of ${report.causes.length}`} delta={`${rejected.length} rejected for lack of evidence`} tone="good" />
        </div>
      )}

      <div className="sticky top-[57px] z-20 -mx-4 mt-10 border-b border-line bg-bg/85 px-4 backdrop-blur sm:-mx-8 sm:px-8 lg:top-0">
        <div className="flex gap-6">
          {(
            [
              ["overview", "Overview"],
              ["evidence", "Evidence"],
              ["hood", "Under the hood"],
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`relative py-3.5 text-sm transition ${tab === id ? "text-fg" : "text-subtle hover:text-muted"}`}
            >
              {label}
              {tab === id && <span className="absolute inset-x-0 -bottom-px h-px bg-fg" />}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8">
        {tab === "overview" && (
          <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_380px]">
            <section>
              <SectionTitle aside="Click a cause to see its sources">Root causes</SectionTitle>
              <div className="space-y-2.5">
                {supported.map((c, i) => (
                  <CauseRow key={c.cause} c={c} rank={i + 1} total={h?.q3_churned ?? 1} onOpen={() => setOpen(c)} />
                ))}
              </div>
              {rejected.length > 0 && <Rejected causes={rejected} onOpen={setOpen} />}
            </section>
            <section>
              <SectionTitle aside="Nothing runs without approval">Recommended actions</SectionTitle>
              <Actions actions={inv.actions} onChange={onActions} />
            </section>
          </div>
        )}
        {tab === "evidence" && <EvidenceCharts charts={report.charts} supported={supported.map((c) => c.cause)} />}
        {tab === "hood" && <UnderTheHood inv={inv} />}
      </div>

      {open && <CauseDrawer cause={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Kpi({ label, value, delta, tone }: { label: string; value: string; delta: string; tone?: "good" | "bad" }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</div>
      <div className={`mt-1.5 text-xs ${tone === "bad" ? "text-bad" : tone === "good" ? "text-good" : "text-subtle"}`}>{delta}</div>
    </Card>
  );
}

function CauseRow({ c, rank, total, onOpen }: { c: Cause; rank: number; total: number; onOpen: () => void }) {
  const share = c.customers_lost / total;
  const internal = c.citations.filter((x) => x.kind === "doc" || x.kind === "release").length;
  const voice = c.citations.length - internal;
  return (
    <button onClick={onOpen} className="group block w-full text-left">
      <Card className="p-5 transition group-hover:border-line-strong group-hover:bg-raised">
        <div className="flex items-start gap-4">
          <span className="mt-0.5 font-mono text-sm text-subtle">{rank}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[15px] font-medium">{cap(c.cause)}</span>
              <Badge tone="good">
                <ShieldCheck className="size-3" /> Verified
              </Badge>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
                <div className="h-full rounded-full bg-accent" style={{ width: `${share * 100}%` }} />
              </div>
              <span className="w-24 text-right text-xs tabular-nums text-muted">{pct(share, 0)} of churn</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-subtle">
              <span>
                <span className="text-muted tabular-nums">{c.customers_lost}</span> customers
              </span>
              <span>
                <span className="text-muted tabular-nums">{eur(c.mrr_lost)}</span> MRR
              </span>
              <span>
                <span className="text-muted">{internal}</span> internal {internal === 1 ? "source" : "sources"} · <span className="text-muted">{voice}</span> customer {voice === 1 ? "voice" : "voices"}
              </span>
            </div>
          </div>
          <ArrowUpRight className="size-4 shrink-0 text-subtle transition group-hover:text-fg" />
        </div>
      </Card>
    </button>
  );
}

function Rejected({ causes, onOpen }: { causes: Cause[]; onOpen: (c: Cause) => void }) {
  const [show, setShow] = useState(false);
  return (
    <div className="mt-6">
      <button onClick={() => setShow(!show)} className="flex items-center gap-2 text-sm text-subtle transition hover:text-muted">
        <ChevronDown className={`size-4 transition ${show ? "rotate-180" : ""}`} />
        {causes.length} reasons rejected by the verifier
      </button>
      {show && (
        <div className="rise mt-3 divide-y divide-line rounded-2xl border border-dashed border-line">
          {causes.map((c) => (
            <button key={c.cause} onClick={() => onOpen(c)} className="flex w-full flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-left text-sm hover:bg-surface">
              <span className="text-muted">{cap(c.cause)}</span>
              <span className="text-xs text-subtle">
                {c.customers_lost} customers · {c.note}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Actions({ actions, onChange }: { actions: Action[]; onChange: (a: Action[]) => void }) {
  async function decide(id: number, d: "approve" | "reject") {
    try {
      const updated = await api.decide(id, d);
      onChange(actions.map((a) => (a.id === id ? updated : a)));
    } catch {
      /* already decided elsewhere */
    }
  }
  return (
    <div className="space-y-2.5">
      {actions.map((a) => (
        <Card key={a.id} className={`p-4 transition ${a.status !== "pending" ? "opacity-70" : ""}`}>
          <div className="text-[11px] font-medium uppercase tracking-wider text-subtle">{a.payload.cause}</div>
          <p className="mt-1.5 text-sm leading-relaxed">{a.payload.action}</p>
          <div className="mt-3.5 flex items-center gap-2">
            {a.status === "pending" ? (
              <>
                <button onClick={() => decide(a.id, "approve")} className="inline-flex items-center gap-1.5 rounded-lg bg-fg px-3 py-1.5 text-xs font-medium text-black transition hover:bg-white">
                  <Check className="size-3.5" strokeWidth={2.5} /> Approve
                </button>
                <button onClick={() => decide(a.id, "reject")} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs text-muted ring-1 ring-line-strong transition hover:text-fg">
                  <X className="size-3.5" /> Reject
                </button>
              </>
            ) : (
              <Badge tone={a.status === "approved" ? "good" : "neutral"}>{cap(a.status)}</Badge>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}
