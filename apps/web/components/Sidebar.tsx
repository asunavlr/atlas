"use client";

import { Activity, BarChart3, BookOpen, Github, History, Network, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { api, Health } from "@/lib/api";

export type View = "investigate" | "history" | "evals";

const NAV: { id: View; label: string; icon: typeof Search }[] = [
  { id: "investigate", label: "Investigate", icon: Search },
  { id: "history", label: "History", icon: History },
  { id: "evals", label: "Eval lab", icon: BarChart3 },
];

const LINKS = [
  { label: "Grafana", href: "http://localhost:3001", icon: Activity },
  { label: "Jaeger traces", href: "http://localhost:16686", icon: Network },
  { label: "API docs", href: "http://localhost:8000/docs", icon: BookOpen },
  { label: "GitHub", href: "https://github.com/asunavlr/atlas", icon: Github },
];

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-accent to-[#c4b5fd] text-[13px] font-bold text-black">A</div>
      <span className="text-[15px] font-semibold tracking-tight">ATLAS</span>
    </div>
  );
}

function Status() {
  const [h, setH] = useState<Health | null>(null);
  const [down, setDown] = useState(false);
  useEffect(() => {
    api.health().then(setH).catch(() => setDown(true));
  }, []);
  return (
    <div className="flex items-center gap-2 text-xs text-muted">
      <span className={`size-1.5 rounded-full ${down ? "bg-bad" : h ? "bg-good" : "bg-subtle"}`} />
      {down ? "API offline" : h ? `Connected · ${h.llm} LLM · $0` : "Connecting..."}
    </div>
  );
}

export function Sidebar({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  return (
    <>
      {/* desktop */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-bg px-3 py-5 lg:flex">
        <div className="px-2">
          <Logo />
        </div>
        <nav className="mt-8 space-y-0.5">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onChange(id)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition ${
                view === id ? "bg-raised text-fg" : "text-muted hover:bg-raised/60 hover:text-fg"
              }`}
            >
              <Icon className="size-4" strokeWidth={1.75} />
              {label}
            </button>
          ))}
        </nav>

        <div className="mt-8 px-2.5">
          <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-subtle">Dataset</div>
          <div className="text-sm">Fieldstack</div>
          <div className="mt-0.5 text-xs leading-relaxed text-subtle">Fictional B2B SaaS · 1,500 customers · 1,656 tickets · 15 internal docs</div>
        </div>

        <div className="mt-auto space-y-0.5">
          {LINKS.map(({ label, href, icon: Icon }) => (
            <a key={label} href={href} target="_blank" className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-subtle transition hover:text-fg">
              <Icon className="size-3.5" strokeWidth={1.75} />
              {label}
            </a>
          ))}
          <div className="mt-4 border-t border-line px-2.5 pt-4">
            <Status />
          </div>
        </div>
      </aside>

      {/* mobile */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/85 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
        <nav className="flex gap-1">
          {NAV.map(({ id, icon: Icon, label }) => (
            <button key={id} aria-label={label} onClick={() => onChange(id)} className={`rounded-lg p-2 ${view === id ? "bg-raised text-fg" : "text-muted"}`}>
              <Icon className="size-4" strokeWidth={1.75} />
            </button>
          ))}
        </nav>
      </header>
    </>
  );
}
