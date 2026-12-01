"use client";

import { FileText, MessageSquare, Rocket, Ticket, X } from "lucide-react";
import { useEffect } from "react";
import { cap, Cause, Citation, eur } from "@/lib/api";
import { Badge } from "./ui";

const KIND = {
  doc: { icon: FileText, label: "Internal doc" },
  release: { icon: Rocket, label: "Release" },
  ticket: { icon: Ticket, label: "Ticket" },
  feedback: { icon: MessageSquare, label: "Feedback" },
};

export function CauseDrawer({ cause, onClose }: { cause: Cause; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const internal = cause.citations.filter((c) => c.kind === "doc" || c.kind === "release");
  const voice = cause.citations.filter((c) => c.kind === "ticket" || c.kind === "feedback");

  return (
    <div className="fixed inset-0 z-50">
      <div onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
      <aside className="slide-in absolute inset-y-0 right-0 flex w-full max-w-lg flex-col border-l border-line bg-bg">
        <div className="flex items-start justify-between gap-4 border-b border-line p-6">
          <div>
            <div className="flex items-center gap-2">
              {cause.supported ? <Badge tone="good">Verified</Badge> : <Badge tone="bad">Rejected</Badge>}
              <span className="text-xs text-subtle">{cause.note}</span>
            </div>
            <h3 className="mt-3 text-xl font-semibold tracking-tight">{cap(cause.cause)}</h3>
            <div className="mt-1 text-sm text-muted">
              {cause.customers_lost} customers lost · {eur(cause.mrr_lost)} MRR in Q3
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-subtle hover:bg-raised hover:text-fg">
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 space-y-8 overflow-y-auto p-6">
          <Group title="Internal sources" items={internal} empty="No internal document mentions this cause." />
          <Group title="Customer voice" items={voice} empty="No tickets or feedback found." />
        </div>
      </aside>
    </div>
  );
}

function Group({ title, items, empty }: { title: string; items: Citation[]; empty: string }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between text-xs">
        <span className="font-medium text-muted">{title}</span>
        <span className="text-subtle">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-subtle">{empty}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((c) => {
            const K = KIND[c.kind];
            return (
              <li key={c.doc_id} className="rounded-xl border border-line bg-surface p-4">
                <div className="flex items-center gap-2 text-xs text-subtle">
                  <K.icon className="size-3.5" strokeWidth={1.75} />
                  {K.label}
                  <span>·</span>
                  {c.date}
                  <span className="ml-auto font-mono text-[10px]">{c.doc_id}</span>
                </div>
                <div className="mt-2 text-sm font-medium">{c.title}</div>
                <blockquote className="mt-2 border-l-2 border-accent/40 pl-3 text-sm leading-relaxed text-muted">{c.quote}</blockquote>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
