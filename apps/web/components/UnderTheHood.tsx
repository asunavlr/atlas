"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Investigation } from "@/lib/api";
import { Card, SectionTitle } from "./ui";

const AGENT_COLOR: Record<string, string> = {
  supervisor: "#c4b5fd",
  analyst: "#8b9cff",
  researcher: "#5eead4",
  investigator: "#fbbf24",
  verifier: "#fb7185",
  reporter: "#f4f4f5",
};

export function UnderTheHood({ inv }: { inv: Investigation }) {
  const total = inv.steps.reduce((a, s) => a + s.ms, 0) || 1;
  let offset = 0;
  return (
    <div className="space-y-10">
      <section>
        <SectionTitle aside={`${inv.steps.length} steps · ${total.toFixed(1)} ms in agents`}>Execution trace</SectionTitle>
        <Card className="overflow-hidden">
          <ol className="divide-y divide-line">
            {inv.steps.map((s, i) => {
              const left = (offset / total) * 100;
              const width = Math.max((s.ms / total) * 100, 0.6);
              offset += s.ms;
              return (
                <li key={i} className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3 px-4 py-2.5 text-xs sm:grid-cols-[110px_minmax(0,1fr)_minmax(0,1fr)_64px]">
                  <span className="flex items-center gap-2 font-medium capitalize" style={{ color: AGENT_COLOR[s.agent] }}>
                    <span className="size-1.5 rounded-full" style={{ background: AGENT_COLOR[s.agent] }} />
                    {s.agent}
                  </span>
                  <span className="truncate text-muted">{s.detail}</span>
                  <div className="relative hidden h-1.5 rounded-full bg-raised sm:block">
                    <div className="absolute h-full rounded-full" style={{ left: `${left}%`, width: `${width}%`, background: AGENT_COLOR[s.agent] }} />
                  </div>
                  <span className="hidden text-right font-mono tabular-nums text-subtle sm:block">{s.ms.toFixed(1)}ms</span>
                </li>
              );
            })}
          </ol>
        </Card>
        <p className="mt-3 text-xs text-subtle">The same trace is exported to Jaeger through OpenTelemetry, with every SQL query nested under its agent.</p>
      </section>

      <section>
        <SectionTitle aside="Parsed with sqlglot · SELECT only · table allowlist · READ ONLY transaction">SQL the analyst ran</SectionTitle>
        <div className="space-y-3">
          {Object.entries(inv.report.sql).map(([name, sql]) => (
            <Sql key={name} name={name} sql={sql} />
          ))}
        </div>
      </section>
    </div>
  );
}

function Sql({ name, sql }: { name: string; sql: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <span className="font-mono text-xs text-muted">{name}</span>
        <button
          onClick={() => {
            navigator.clipboard.writeText(sql);
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          }}
          className="text-subtle hover:text-fg"
          aria-label="Copy SQL"
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed text-muted">{sql}</pre>
    </Card>
  );
}
