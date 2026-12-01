"use client";

import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { api, Investigation, TraceSummary } from "@/lib/api";

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-IE", { day: "numeric", month: "short" });
}

export function HistoryView({ onOpen }: { onOpen: (inv: Investigation) => void }) {
  const [items, setItems] = useState<TraceSummary[] | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    api.traces().then(setItems).catch(() => setErr(true));
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-8">
      <h1 className="text-2xl font-semibold tracking-tight">History</h1>
      <p className="mt-1 text-sm text-muted">Every investigation is stored with its full trace, report and decisions.</p>
      <div className="mt-8 overflow-hidden rounded-2xl border border-line">
        {err && <p className="p-6 text-sm text-bad">Could not load history. Is the API running?</p>}
        {items?.length === 0 && <p className="p-6 text-sm text-subtle">No investigations yet.</p>}
        {!items && !err && <p className="p-6 text-sm text-subtle">Loading...</p>}
        <ul className="divide-y divide-line">
          {items?.map((t) => (
            <li key={t.id}>
              <button onClick={() => api.trace(t.id).then(onOpen)} className="group flex w-full items-center gap-4 bg-surface px-5 py-4 text-left transition hover:bg-raised">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">{t.question}</div>
                  <div className="mt-1 flex gap-3 text-xs text-subtle">
                    <span>{ago(t.created_at)}</span>
                    <span className="font-mono">{t.id}</span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-subtle transition group-hover:translate-x-0.5 group-hover:text-fg" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
