"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Agents } from "@/components/Agents";
import { STAGES } from "@/components/AgentGraph";
import { Evals } from "@/components/Evals";
import { Evidence } from "@/components/Evidence";
import { Findings } from "@/components/Findings";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/Hero";
import { Hood } from "@/components/Hood";
import { scrollToId, SmoothScroll } from "@/components/motion";
import { Nav } from "@/components/Nav";
import { Observability } from "@/components/Observability";
import { api, Investigation } from "@/lib/api";

const STAGE_MS = 750;

/** A report only has KPIs and charts when the analyst ran. */
const hasNumbers = (inv: Investigation) =>
  inv.report.headline?.q3_rate != null && !!inv.report.charts?.tickets_by_month && !!inv.report.charts?.churn_by_segment;

export default function Home() {
  const [inv, setInv] = useState<Investigation | null>(null);
  const [stage, setStage] = useState(STAGES);
  const [running, setRunning] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoScroll = useRef(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const play = useCallback(() => {
    clearInterval(timer.current ?? undefined);
    setRunning(true);
    setStage(0);
    let s = 0;
    timer.current = setInterval(() => {
      s += 1;
      setStage(s);
      if (s >= STAGES) {
        clearInterval(timer.current ?? undefined);
        setRunning(false);
        if (autoScroll.current) {
          autoScroll.current = false;
          setReady(true);
          setTimeout(() => scrollToId("findings"), 600);
          setTimeout(() => setReady(false), 4000);
        }
      }
    }, STAGE_MS);
  }, []);

  // Open on the latest investigation so the page is never empty.
  useEffect(() => {
    api
      .traces()
      .then((t) => (t[0] ? api.trace(t[0].id) : api.investigate("Why did customer churn increase in Q3? Compare complaints with product releases and recommend three actions.")))
      .then(setInv)
      .catch(() => {});
    return () => clearInterval(timer.current ?? undefined);
  }, []);

  async function ask(q: string) {
    if (running) return;
    setFailed(false);
    setRunning(true);
    setStage(0);
    scrollToId("agents");
    try {
      const res = await api.investigate(q);
      setInv(res);
      autoScroll.current = true;
      play();
    } catch {
      setRunning(false);
      setStage(STAGES);
      setFailed(true);
      setTimeout(() => setFailed(false), 5000);
    }
  }

  return (
    <>
      <SmoothScroll />
      <Nav />
      <main>
        <Hero onAsk={ask} busy={running} />
        <Agents inv={inv} stage={stage} running={running} onReplay={play} />
        {inv && (
          <div key={`run-${inv.trace_id}`}>
            {hasNumbers(inv) ? (
              <>
                <Findings inv={inv} onActions={(actions) => setInv({ ...inv, actions })} />
                <Evidence inv={inv} />
              </>
            ) : (
              <section id="findings" className="border-t border-line px-5 py-24">
                <div className="mx-auto max-w-3xl text-center">
                  <p className="font-serif text-3xl leading-snug">{inv.report.summary || "No findings for this question."}</p>
                  <p className="mt-4 text-[15px] text-mute">The supervisor did not route this question to the analyst, so there are no numbers to chart. Try a question about churn, retention or revenue.</p>
                </div>
              </section>
            )}
            <Observability inv={inv} />
          </div>
        )}
        <Evals />
        {inv && <Hood key={`hood-${inv.trace_id}`} inv={inv} />}
      </main>
      <Footer />
      <Status running={running} stage={stage} ready={ready} failed={failed} />
    </>
  );
}

// one label per stage of the agent graph animation
const STEP_LABEL = [
  "Sending your question",
  "Supervisor is planning",
  "Analyst is querying the database",
  "Analyst briefs the researcher",
  "Researcher is searching documents",
  "Investigator is linking evidence",
  "Verifier is checking every claim",
  "Verifier hands over to the reporter",
  "Reporter is writing the report",
];

/** Floating status so a visitor always knows what is happening after they ask. */
function Status({ running, stage, ready, failed }: { running: boolean; stage: number; ready: boolean; failed: boolean }) {
  const show = running || ready || failed;
  const label = failed ? "Could not reach the API. Try again in a moment." : ready ? "Report ready. Taking you to the findings." : STEP_LABEL[Math.min(stage, STEP_LABEL.length - 1)];
  return (
    <AnimatePresence>
      {show && (
        <motion.button
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => ready && scrollToId("findings")}
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 overflow-hidden rounded-full bg-ink py-3 pl-4 pr-5 text-[14px] text-bg shadow-[0_20px_50px_-15px_rgba(20,20,19,0.5)]"
        >
          {failed ? (
            <span className="size-2 rounded-full bg-rose" />
          ) : ready ? (
            <span className="grid size-5 place-items-center rounded-full bg-olive text-[11px]">✓</span>
          ) : (
            <span className="size-4 animate-spin rounded-full border-2 border-white/25 border-t-clay" />
          )}
          <AnimatePresence mode="wait">
            <motion.span key={label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="whitespace-nowrap">
              {label}
            </motion.span>
          </AnimatePresence>
          {running && <span className="font-mono text-[11px] text-white/50">{Math.min(stage + 1, STAGES)}/{STAGES}</span>}
          {running && <motion.span className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-clay" animate={{ scaleX: (stage + 1) / STAGES }} transition={{ duration: 0.5 }} />}
        </motion.button>
      )}
    </AnimatePresence>
  );
}
