"use client";

import { Check, Minus } from "lucide-react";
import { AGENTS, Step } from "@/lib/api";

export type AgentState = "idle" | "running" | "done" | "skipped";

export function agentStats(steps: Step[]) {
  const by: Record<string, { ms: number; calls: number }> = {};
  for (const s of steps) {
    by[s.agent] ??= { ms: 0, calls: 0 };
    by[s.agent].ms += s.ms;
    by[s.agent].calls += 1;
  }
  return by;
}

export function Pipeline({ states, steps }: { states: Record<string, AgentState>; steps?: Step[] }) {
  const stats = steps ? agentStats(steps) : {};
  return (
    <ol className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3 xl:grid-cols-6">
      {AGENTS.map((a, i) => {
        const st = states[a.id] ?? "idle";
        const s = stats[a.id];
        return (
          <li key={a.id} className={`relative bg-surface p-4 transition-colors ${st === "running" ? "bg-raised" : ""}`}>
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-subtle">0{i + 1}</span>
              <Dot state={st} />
            </div>
            <div className={`mt-3 text-sm font-medium ${st === "idle" ? "text-subtle" : "text-fg"}`}>{a.label}</div>
            <div className="mt-0.5 text-xs leading-snug text-subtle">{a.role}</div>
            <div className="mt-3 h-4 font-mono text-[11px] text-muted">
              {st === "done" && s && (
                <>
                  {s.ms.toFixed(1)} ms{s.calls > 1 && <span className="text-subtle"> · {s.calls} calls</span>}
                </>
              )}
              {st === "skipped" && <span className="text-subtle">not needed</span>}
            </div>
            {st === "running" && <div className="absolute inset-x-0 bottom-0 h-px animate-pulse bg-accent" />}
          </li>
        );
      })}
    </ol>
  );
}

function Dot({ state }: { state: AgentState }) {
  if (state === "done")
    return (
      <span className="grid size-4 place-items-center rounded-full bg-good/15 text-good">
        <Check className="size-2.5" strokeWidth={3} />
      </span>
    );
  if (state === "skipped")
    return (
      <span className="grid size-4 place-items-center rounded-full bg-raised text-subtle">
        <Minus className="size-2.5" strokeWidth={3} />
      </span>
    );
  if (state === "running") return <span className="pulse-ring size-2 rounded-full bg-accent" />;
  return <span className="size-2 rounded-full bg-line-strong" />;
}
