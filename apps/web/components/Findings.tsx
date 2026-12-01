"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Action, api, cap, Cause, Citation, eur, Investigation } from "@/lib/api";
import { CountUp, ease, Reveal, SectionHead } from "./motion";

export function Findings({ inv, onActions }: { inv: Investigation; onActions: (a: Action[]) => void }) {
  const [open, setOpen] = useState<Cause | null>(null);
  const [showRejected, setShowRejected] = useState(false);
  const h = inv.report.headline;
  const supported = inv.report.causes.filter((c) => c.supported);
  const rejected = inv.report.causes.filter((c) => !c.supported);

  return (
    <section id="findings" className="border-t border-line px-5 py-28 md:py-36">
      <div className="mx-auto max-w-6xl">
        <SectionHead n="02" kicker="What it found" title="The answer, with receipts.">
          Every number comes from a SQL query. Every cause links to the documents and tickets behind it. Causes the verifier could not back up are shown, not hidden.
        </SectionHead>

        <Reveal>
          <p className="max-w-4xl font-serif text-[clamp(1.5rem,3vw,2.25rem)] leading-[1.3] text-ink">{inv.report.summary}</p>
        </Reveal>

        <div className="mt-16 grid grid-cols-2 border-y border-line md:grid-cols-4">
          {[
            { label: "Churn rate in Q3", node: <CountUp value={h.q3_rate * 100} format={(v) => `${v.toFixed(1)}%`} />, note: `from ${(h.q2_rate * 100).toFixed(1)}% in Q2` },
            { label: "Customers lost", node: <CountUp value={h.q3_churned} />, note: `${(h.q3_churned / h.q2_churned).toFixed(1)}× the previous quarter` },
            { label: "Monthly revenue lost", node: <CountUp value={h.q3_mrr_lost} format={(v) => eur(v)} />, note: "MRR of churned accounts" },
            { label: "Causes verified", node: <><CountUp value={supported.length} /><span className="text-faint">/{inv.report.causes.length}</span></>, note: `${rejected.length} rejected by the verifier` },
          ].map((k, i) => (
            <Reveal key={k.label} delay={i * 0.08} className={`px-1 py-8 md:px-6 ${i % 2 ? "pl-5 md:pl-6" : ""} ${i > 0 ? "md:border-l" : ""} ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t md:border-t-0" : ""} border-line`}>
              <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-faint">{k.label}</div>
              <div className="mt-3 font-serif text-[clamp(2.4rem,5vw,3.6rem)] leading-none tabular-nums">{k.node}</div>
              <div className="mt-3 text-[13px] text-mute">{k.note}</div>
            </Reveal>
          ))}
        </div>

        <div className="mt-20 grid gap-16 lg:grid-cols-[1.45fr_1fr]">
          <div>
            <Reveal>
              <div className="mb-6 flex items-baseline justify-between">
                <h3 className="font-serif text-3xl">Root causes</h3>
                <span className="text-[13px] text-faint">Open one to see its sources</span>
              </div>
            </Reveal>
            <ul className="border-t border-line">
              {supported.map((c, i) => (
                <CauseRow key={c.cause} c={c} i={i} total={h.q3_churned} onOpen={() => setOpen(c)} />
              ))}
            </ul>
            {rejected.length > 0 && (
              <div className="mt-6">
                <button onClick={() => setShowRejected(!showRejected)} className="text-[14px] text-mute underline decoration-line underline-offset-4 transition hover:text-ink hover:decoration-ink">
                  {showRejected ? "Hide" : "Show"} {rejected.length} reasons the verifier rejected
                </button>
                <AnimatePresence>
                  {showRejected && (
                    <motion.ul
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.5, ease }}
                      className="overflow-hidden"
                    >
                      {rejected.map((c) => (
                        <li key={c.cause}>
                          <button onClick={() => setOpen(c)} className="flex w-full flex-wrap items-baseline justify-between gap-2 border-b border-dashed border-line py-4 text-left">
                            <span className="text-mute line-through decoration-faint/60">{cap(c.cause)}</span>
                            <span className="text-[13px] text-faint">{c.customers_lost} customers · {c.note}</span>
                          </button>
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>

          <div>
            <Reveal>
              <div className="mb-6 flex items-baseline justify-between">
                <h3 className="font-serif text-3xl">Your call</h3>
                <span className="text-[13px] text-faint">Nothing runs without approval</span>
              </div>
            </Reveal>
            <Actions actions={inv.actions} onChange={onActions} />
          </div>
        </div>
      </div>
      <AnimatePresence>{open && <Drawer cause={open} onClose={() => setOpen(null)} />}</AnimatePresence>
    </section>
  );
}

function CauseRow({ c, i, total, onOpen }: { c: Cause; i: number; total: number; onOpen: () => void }) {
  const share = c.customers_lost / total;
  const internal = c.citations.filter((x) => x.kind === "doc" || x.kind === "release").length;
  return (
    <Reveal delay={i * 0.08}>
      <li>
        <button onClick={onOpen} className="group relative block w-full border-b border-line py-7 text-left">
          <span className="absolute inset-0 -mx-4 origin-bottom scale-y-0 rounded-2xl bg-card transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-y-100" />
          <div className="relative grid grid-cols-[48px_1fr_auto] items-start gap-x-4">
            <span className="pt-1.5 font-mono text-[13px] text-faint">0{i + 1}</span>
            <div>
              <div className="font-serif text-[clamp(1.5rem,3vw,2rem)] leading-tight">{cap(c.cause)}</div>
              <div className="mt-4 flex items-center gap-4">
                <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-card2">
                  <motion.div
                    className="h-full rounded-full bg-clay"
                    initial={{ width: 0 }}
                    whileInView={{ width: `${share * 100}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.4, ease, delay: 0.2 + i * 0.1 }}
                  />
                </div>
                <span className="font-mono text-[12px] tabular-nums text-mute">{Math.round(share * 100)}% of churn</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-mute">
                <span>{c.customers_lost} customers</span>
                <span>{eur(c.mrr_lost)} MRR</span>
                <span>
                  {internal} internal {internal === 1 ? "source" : "sources"} · {c.citations.length - internal} customer {c.citations.length - internal === 1 ? "voice" : "voices"}
                </span>
              </div>
            </div>
            <span className="mt-1 grid size-9 place-items-center rounded-full border border-line text-mute transition-all duration-500 group-hover:rotate-[-45deg] group-hover:border-ink group-hover:bg-ink group-hover:text-bg">→</span>
          </div>
        </button>
      </li>
    </Reveal>
  );
}

function Actions({ actions, onChange }: { actions: Action[]; onChange: (a: Action[]) => void }) {
  async function decide(id: number, d: "approve" | "reject") {
    try {
      const updated = await api.decide(id, d);
      onChange(actions.map((a) => (a.id === id ? updated : a)));
    } catch {
      /* already decided */
    }
  }
  return (
    <ul className="space-y-3">
      {actions.map((a, i) => (
        <Reveal key={a.id} delay={i * 0.08}>
          <motion.li layout className={`rounded-2xl border p-5 transition-colors ${a.status === "approved" ? "border-olive/40 bg-olive/5" : a.status === "rejected" ? "border-line opacity-60" : "border-line bg-white/60"}`}>
            <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-faint">{a.payload.cause}</div>
            <p className="mt-2 text-[15px] leading-relaxed">{a.payload.action}</p>
            <div className="mt-4 flex items-center gap-2">
              <AnimatePresence mode="wait">
                {a.status === "pending" ? (
                  <motion.div key="btns" exit={{ opacity: 0, y: -6 }} className="flex gap-2">
                    <button onClick={() => decide(a.id, "approve")} className="rounded-full bg-ink px-4 py-2 text-[13px] text-bg transition hover:bg-olive">
                      Approve
                    </button>
                    <button onClick={() => decide(a.id, "reject")} className="rounded-full border border-line px-4 py-2 text-[13px] text-mute transition hover:border-ink/30 hover:text-ink">
                      Reject
                    </button>
                  </motion.div>
                ) : (
                  <motion.span key="done" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`text-[13px] ${a.status === "approved" ? "text-olive" : "text-faint"}`}>
                    {a.status === "approved" ? "✓ Approved, task created" : "Rejected"}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </motion.li>
        </Reveal>
      ))}
    </ul>
  );
}

const KIND: Record<Citation["kind"], string> = { doc: "Internal doc", release: "Release note", ticket: "Support ticket", feedback: "Survey" };

function Drawer({ cause, onClose }: { cause: Cause; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const lenis = (window as unknown as { lenis?: { stop: () => void; start: () => void } }).lenis;
    lenis?.stop();
    return () => {
      window.removeEventListener("keydown", k);
      lenis?.start();
    };
  }, [onClose]);
  const internal = cause.citations.filter((c) => c.kind === "doc" || c.kind === "release");
  const voice = cause.citations.filter((c) => c.kind === "ticket" || c.kind === "feedback");
  return (
    <motion.div className="fixed inset-0 z-[60]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div onClick={onClose} className="absolute inset-0 bg-ink/25 backdrop-blur-[3px]" />
      <motion.aside
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ duration: 0.6, ease }}
        data-lenis-prevent
        className="absolute inset-y-0 right-0 w-full max-w-xl overflow-y-auto bg-bg shadow-2xl"
      >
        <div className="sticky top-0 border-b border-line bg-bg/90 p-7 backdrop-blur">
          <div className="flex items-start justify-between gap-6">
            <div>
              <div className={`font-mono text-[11px] uppercase tracking-[0.14em] ${cause.supported ? "text-olive" : "text-rose"}`}>
                {cause.supported ? "Verified" : "Rejected"} · {cause.note}
              </div>
              <h3 className="mt-3 font-serif text-4xl leading-tight">{cap(cause.cause)}</h3>
              <p className="mt-2 text-[14px] text-mute">
                {cause.customers_lost} customers · {eur(cause.mrr_lost)} MRR lost in Q3
              </p>
            </div>
            <button onClick={onClose} className="grid size-10 shrink-0 place-items-center rounded-full border border-line transition hover:rotate-90 hover:bg-ink hover:text-bg" aria-label="Close">
              ✕
            </button>
          </div>
        </div>
        <div className="space-y-12 p-7">
          {[
            ["What the company knew", internal],
            ["What customers said", voice],
          ].map(([title, items]) => (
            <section key={title as string}>
              <h4 className="mb-5 font-mono text-[11px] uppercase tracking-[0.14em] text-faint">
                {title as string} · {(items as Citation[]).length}
              </h4>
              {(items as Citation[]).length === 0 && <p className="text-[14px] text-faint">Nothing found. That is why the verifier rejected it.</p>}
              <ul className="space-y-6">
                {(items as Citation[]).map((c, i) => (
                  <motion.li key={c.doc_id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.05, duration: 0.5, ease }}>
                    <div className="flex items-center gap-2 text-[12px] text-faint">
                      <span>{KIND[c.kind]}</span>·<span>{c.date}</span>
                      <span className="ml-auto font-mono text-[11px]">{c.doc_id}</span>
                    </div>
                    <div className="mt-1.5 text-[15px] font-medium">{c.title}</div>
                    <blockquote className="mt-2 border-l-2 border-clay/60 pl-4 font-serif text-[17px] italic leading-relaxed text-mute">{c.quote}</blockquote>
                  </motion.li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </motion.aside>
    </motion.div>
  );
}
