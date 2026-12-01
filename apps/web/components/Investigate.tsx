"use client";

import { ArrowUp, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AGENTS, api, Investigation } from "@/lib/api";
import { AgentState, Pipeline } from "./Pipeline";
import { Report } from "./Report";

const SUGGESTIONS = [
  "Why did customer churn increase in Q3? Compare complaints with product releases and recommend three actions.",
  "Which customer segments churned the most last quarter, and why?",
  "Did the support reorganization affect retention?",
];

const STEP_MS = 420;

export function Investigate({ result, onResult }: { result: Investigation | null; onResult: (r: Investigation | null) => void }) {
  const [q, setQ] = useState(result?.question ?? "");
  const [states, setStates] = useState<Record<string, AgentState>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => clearInterval(timer.current ?? undefined), []);

  useEffect(() => {
    if (result && !busy) {
      setQ(result.question);
      setStates(finalStates(result));
    }
  }, [result, busy]);

  async function run(question: string) {
    if (!question.trim() || busy) return;
    setQ(question);
    setErr("");
    setBusy(true);
    onResult(null);

    // Animate the pipeline while the request runs, then settle on the real trace.
    let i = 0;
    setStates({ [AGENTS[0].id]: "running" });
    timer.current = setInterval(() => {
      i = Math.min(i + 1, AGENTS.length - 1);
      setStates(Object.fromEntries(AGENTS.map((a, j) => [a.id, j < i ? "done" : j === i ? "running" : "idle"])));
    }, STEP_MS);

    try {
      const [res] = await Promise.all([api.investigate(question), new Promise((r) => setTimeout(r, STEP_MS * AGENTS.length))]);
      clearInterval(timer.current ?? undefined);
      setStates(finalStates(res));
      onResult(res);
    } catch {
      clearInterval(timer.current ?? undefined);
      setStates({});
      setErr("Could not reach the API. Start it with: uv run uvicorn atlas.main:app");
    } finally {
      setBusy(false);
    }
  }

  const started = busy || !!result;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 sm:px-8">
      {!started ? (
        <div className="flex min-h-[78dvh] flex-col justify-center py-16">
          <div className="rise mx-auto w-full max-w-2xl">
            <Badge />
            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Ask a hard question about the business.</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              Six agents query the database, search internal documents and tickets, reject anything they cannot back with evidence, and hand you a cited report.
            </p>
            <Composer q={q} setQ={setQ} onSubmit={() => run(q)} busy={busy} big />
            <div className="mt-5 space-y-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => run(s)}
                  className="group flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-muted transition hover:bg-surface hover:text-fg"
                >
                  <Sparkles className="mt-0.5 size-3.5 shrink-0 text-subtle group-hover:text-accent" strokeWidth={1.75} />
                  {s}
                </button>
              ))}
            </div>
            {err && <p className="mt-4 text-sm text-bad">{err}</p>}
          </div>
        </div>
      ) : (
        <div className="pt-8 sm:pt-10">
          <Composer q={q} setQ={setQ} onSubmit={() => run(q)} busy={busy} />
          {err && <p className="mt-3 text-sm text-bad">{err}</p>}
          <div className="mt-6">
            <Pipeline states={states} steps={busy ? undefined : result?.steps} />
          </div>
          {result && !busy && (
            <div className="rise mt-10">
              <Report inv={result} onActions={(actions) => onResult({ ...result, actions })} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function finalStates(r: Investigation): Record<string, AgentState> {
  const ran = new Set(r.steps.map((s) => s.agent));
  return Object.fromEntries(AGENTS.map((a) => [a.id, ran.has(a.id) ? "done" : "skipped"]));
}

function Badge() {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted">
      <span className="size-1.5 rounded-full bg-accent" />
      Investigating Fieldstack, a fictional B2B SaaS
    </div>
  );
}

function Composer({ q, setQ, onSubmit, busy, big }: { q: string; setQ: (s: string) => void; onSubmit: () => void; busy: boolean; big?: boolean }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className={`group relative rounded-2xl border border-line bg-surface transition focus-within:border-line-strong focus-within:ring-4 focus-within:ring-accent/10 ${big ? "mt-8" : ""}`}
    >
      <textarea
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            onSubmit();
          }
        }}
        rows={big ? 3 : 1}
        style={{ fieldSizing: "content" } as React.CSSProperties}
        placeholder="Why did churn go up last quarter?"
        className={`block max-h-40 w-full resize-none bg-transparent px-4 pr-14 text-[15px] placeholder:text-subtle focus:outline-none ${big ? "py-4" : "py-3.5"}`}
      />
      <button
        type="submit"
        disabled={busy || !q.trim()}
        aria-label="Investigate"
        className="absolute bottom-2.5 right-2.5 grid size-9 place-items-center rounded-xl bg-fg text-black transition hover:bg-white disabled:bg-raised disabled:text-subtle"
      >
        <ArrowUp className="size-4" strokeWidth={2.25} />
      </button>
    </form>
  );
}
