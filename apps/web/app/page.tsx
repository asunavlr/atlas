"use client";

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
    scrollToId("agents");
    try {
      const res = await api.investigate(q);
      setInv(res);
      play();
    } catch {
      /* API offline: the hero stays as is */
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
          <div key={inv.trace_id}>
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
        {inv && <Hood key={inv.trace_id} inv={inv} />}
      </main>
      <Footer />
    </>
  );
}
