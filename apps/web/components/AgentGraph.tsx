"use client";

import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { Investigation } from "@/lib/api";
import { ease } from "./motion";

type Node = { id: string; x: number; y: number; w: number; label: string; sub: string; kind: "agent" | "store" | "io"; active: [number, number] };
type Edge = { id: string; from: string; to: string; stage: number; label: string; both?: boolean };

const H = 64;

function nodes(inv: Investigation | null): Node[] {
  const ms = (a: string) => {
    const v = inv?.steps.filter((s) => s.agent === a).reduce((t, s) => t + s.ms, 0);
    return v == null ? "" : `${v.toFixed(1)} ms`;
  };
  return [
    { id: "you", x: 70, y: 290, w: 120, label: "You", sub: "question", kind: "io", active: [0, 0] },
    { id: "supervisor", x: 280, y: 290, w: 168, label: "Supervisor", sub: ms("supervisor") || "plans", kind: "agent", active: [1, 1] },
    { id: "analyst", x: 520, y: 160, w: 168, label: "Analyst", sub: ms("analyst") || "safe SQL", kind: "agent", active: [2, 3] },
    { id: "postgres", x: 520, y: 42, w: 150, label: "Postgres", sub: "business data", kind: "store", active: [2, 2] },
    { id: "researcher", x: 520, y: 420, w: 168, label: "Researcher", sub: ms("researcher") || "hybrid search", kind: "agent", active: [4, 4] },
    { id: "pgvector", x: 520, y: 538, w: 150, label: "pgvector", sub: "1,965 chunks", kind: "store", active: [4, 4] },
    { id: "investigator", x: 760, y: 290, w: 150, label: "Investigator", sub: ms("investigator") || "links evidence", kind: "agent", active: [5, 6] },
    { id: "verifier", x: 960, y: 290, w: 140, label: "Verifier", sub: ms("verifier") || "rejects claims", kind: "agent", active: [7, 7] },
    { id: "reporter", x: 1160, y: 290, w: 140, label: "Reporter", sub: ms("reporter") || "writes", kind: "agent", active: [8, 8] },
  ];
}

function edges(inv: Investigation | null): Edge[] {
  const n = (a: string) => inv?.steps.filter((s) => s.agent === a).length ?? 0;
  const causes = inv?.report.causes ?? [];
  const verified = causes.filter((c) => c.supported).length;
  const chunks = causes.reduce((t, c) => t + c.citations.length, 0);
  return [
    { id: "e1", from: "you", to: "supervisor", stage: 0, label: "question" },
    { id: "e2", from: "supervisor", to: "analyst", stage: 1, label: "plan" },
    { id: "e3", from: "analyst", to: "postgres", stage: 2, label: inv ? `${n("analyst")} queries` : "SQL", both: true },
    { id: "e4", from: "analyst", to: "researcher", stage: 3, label: inv ? `${causes.length} reasons` : "topics" },
    { id: "e5", from: "researcher", to: "pgvector", stage: 4, label: inv ? `${n("researcher") * 2} searches` : "search", both: true },
    { id: "e6", from: "analyst", to: "investigator", stage: 5, label: "numbers" },
    { id: "e7", from: "researcher", to: "investigator", stage: 5, label: inv ? `${chunks} sources` : "evidence" },
    { id: "e8", from: "investigator", to: "verifier", stage: 6, label: inv ? `${causes.length} causes` : "claims" },
    { id: "e9", from: "verifier", to: "reporter", stage: 7, label: inv ? `${verified} verified` : "verified" },
  ];
}

function geometry(e: Edge, map: Record<string, Node>) {
  const a = map[e.from];
  const b = map[e.to];
  if (a.x === b.x) {
    // vertical
    const down = b.y > a.y;
    const y1 = a.y + (down ? H / 2 : -H / 2);
    const y2 = b.y + (down ? -H / 2 : H / 2);
    return { d: `M ${a.x} ${y1} L ${b.x} ${y2}`, mx: a.x, my: (y1 + y2) / 2 };
  }
  const x1 = a.x + a.w / 2;
  const x2 = b.x - b.w / 2;
  const cx = (x1 + x2) / 2;
  // short straight edges get their label above the line, so it never covers a node
  const my = a.y === b.y ? a.y - 52 : (a.y + b.y) / 2;
  return { d: `M ${x1} ${a.y} C ${cx} ${a.y}, ${cx} ${b.y}, ${x2} ${b.y}`, mx: cx, my };
}

export const STAGES = 9;

export function AgentGraph({ inv, stage }: { inv: Investigation | null; stage: number }) {
  const [hover, setHover] = useState<string | null>(null);
  const ns = useMemo(() => nodes(inv), [inv]);
  const es = useMemo(() => edges(inv), [inv]);
  const map = Object.fromEntries(ns.map((n) => [n.id, n]));
  const idle = stage >= STAGES;

  return (
    <svg viewBox="0 0 1260 590" className="h-auto w-full select-none" role="img" aria-label="Agent graph">
      <defs>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>

      {es.map((e) => {
        const g = geometry(e, map);
        const on = stage === e.stage;
        const done = stage > e.stage;
        const lit = hover && (e.from === hover || e.to === hover);
        const color = lit || on ? "var(--color-clay)" : done ? "var(--color-ink)" : "var(--color-line)";
        return (
          <g key={e.id}>
            <path d={g.d} fill="none" stroke="var(--color-line)" strokeWidth={1.5} />
            <motion.path
              d={g.d}
              fill="none"
              stroke={color}
              strokeWidth={on || lit ? 2 : 1.25}
              initial={false}
              animate={{ pathLength: done || on ? 1 : 0, opacity: done || on ? 1 : 0 }}
              transition={{ duration: on ? 0.55 : 0.3, ease }}
              strokeDasharray={map[e.to].kind === "store" ? "4 5" : undefined}
            />
            {(on || idle) && (
              <Particles d={g.d} both={e.both} fast={on} key={`${e.id}-${on}`} />
            )}
            <g transform={`translate(${g.mx} ${g.my})`} opacity={done || on || idle ? 1 : 0.35}>
              <rect x={-labelW(e.label) / 2} y={-11} width={labelW(e.label)} height={22} rx={11} fill="var(--color-bg)" stroke={on ? "var(--color-clay)" : "var(--color-line)"} />
              <text textAnchor="middle" y={4} fontSize={11} fontFamily="var(--font-mono)" fill={on ? "var(--color-clay)" : "var(--color-mute)"}>
                {e.label}
              </text>
            </g>
          </g>
        );
      })}

      {ns.map((n) => {
        const on = stage >= n.active[0] && stage <= n.active[1];
        const done = stage > n.active[1];
        const store = n.kind === "store";
        return (
          <g
            key={n.id}
            transform={`translate(${n.x - n.w / 2} ${n.y - H / 2})`}
            onMouseEnter={() => setHover(n.id)}
            onMouseLeave={() => setHover(null)}
            className="cursor-default"
          >
            {on && (
              <motion.rect
                key={`glow-${stage}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.2, 0.6, 0.2] }}
                transition={{ duration: 1.4, repeat: Infinity }}
                width={n.w}
                height={H}
                rx={18}
                fill="var(--color-clay)"
                filter="url(#glow)"
              />
            )}
            <motion.rect
              width={n.w}
              height={H}
              rx={18}
              animate={{
                fill: n.kind === "io" ? "var(--color-ink)" : on ? "#fff" : store ? "var(--color-bg)" : done || idle ? "#fff" : "var(--color-card)",
                stroke: on || hover === n.id ? "var(--color-clay)" : "var(--color-line)",
              }}
              strokeWidth={1.25}
              strokeDasharray={store ? "4 4" : undefined}
              transition={{ duration: 0.4 }}
            />
            <text x={20} y={28} fontSize={15} fontWeight={500} fill={n.kind === "io" ? "var(--color-bg)" : "var(--color-ink)"} fontFamily="var(--font-sans)">
              {n.label}
            </text>
            <text x={20} y={46} fontSize={11} fill={n.kind === "io" ? "#b9b7ae" : "var(--color-faint)"} fontFamily="var(--font-mono)">
              {n.sub}
            </text>
            {n.kind === "agent" && (
              <motion.circle
                cx={n.w - 20}
                cy={22}
                r={4}
                animate={{ fill: on ? "var(--color-clay)" : done || idle ? "var(--color-olive)" : "var(--color-card2)" }}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

const labelW = (s: string) => s.length * 6.9 + 22;

function Particles({ d, both, fast }: { d: string; both?: boolean; fast: boolean }) {
  const dur = fast ? 0.9 : 3.2;
  const dots = fast ? [0, 0.3, 0.6] : [0];
  return (
    <g opacity={fast ? 1 : 0.55}>
      {dots.map((offset) => (
        <circle key={`f${offset}`} r={fast ? 3.5 : 2.5} fill="var(--color-clay)">
          <animateMotion dur={`${dur}s`} begin={`${offset * dur}s`} repeatCount="indefinite" path={d} />
        </circle>
      ))}
      {both &&
        dots.map((offset) => (
          <circle key={`b${offset}`} r={fast ? 3 : 2} fill="var(--color-sky)">
            <animateMotion dur={`${dur}s`} begin={`${offset * dur + dur / 2}s`} repeatCount="indefinite" path={d} keyPoints="1;0" keyTimes="0;1" calcMode="linear" />
          </circle>
        ))}
    </g>
  );
}

export type Message = { stage: number; from: string; to: string; text: string };

export function messages(inv: Investigation): Message[] {
  const s = inv.steps;
  const plan = s.find((x) => x.agent === "supervisor")?.detail.replace("plan: ", "") ?? "";
  const sum = (a: string) => s.filter((x) => x.agent === a).reduce((t, x) => t + x.ms, 0).toFixed(1);
  const causes = inv.report.causes;
  const verified = causes.filter((c) => c.supported);
  const sources = causes.reduce((t, c) => t + c.citations.length, 0);
  const nQ = s.filter((x) => x.agent === "analyst").length;
  const nT = s.filter((x) => x.agent === "researcher").length;
  return [
    { stage: 0, from: "You", to: "Supervisor", text: `“${inv.question}”` },
    { stage: 1, from: "Supervisor", to: "Analyst", text: `Plan: ${plan}` },
    { stage: 2, from: "Analyst", to: "Postgres", text: `${nQ} read-only queries: churn by quarter, segment and reason, tickets, response times. ${sum("analyst")} ms.` },
    { stage: 3, from: "Analyst", to: "Researcher", text: `Investigate these reasons: ${causes.slice(0, 3).map((c) => c.cause).join(", ")} and ${Math.max(causes.length - 3, 0)} more.` },
    { stage: 4, from: "Researcher", to: "pgvector", text: `${nT * 2} hybrid searches, internal docs and customer voice kept apart. ${sum("researcher")} ms.` },
    { stage: 5, from: "Researcher", to: "Investigator", text: `${sources} matching sources, linked to ${causes.length} candidate causes.` },
    { stage: 6, from: "Investigator", to: "Verifier", text: `Check ${causes.length} causes. Each needs numbers and at least one internal source.` },
    { stage: 7, from: "Verifier", to: "Reporter", text: `${verified.length} verified, ${causes.length - verified.length} rejected: ${causes.filter((c) => !c.supported).map((c) => c.cause).slice(0, 2).join(", ")}…` },
    { stage: 8, from: "Reporter", to: "You", text: `Report ready. ${inv.actions.length} actions waiting for your approval.` },
  ];
}
