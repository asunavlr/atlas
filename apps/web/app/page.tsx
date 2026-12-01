"use client";

import { useState } from "react";
import { Evals } from "@/components/Evals";
import { HistoryView } from "@/components/HistoryView";
import { Investigate } from "@/components/Investigate";
import { Sidebar, View } from "@/components/Sidebar";
import { Investigation } from "@/lib/api";

export default function Home() {
  const [view, setView] = useState<View>("investigate");
  const [current, setCurrent] = useState<Investigation | null>(null);

  return (
    <div className="lg:flex">
      <Sidebar view={view} onChange={setView} />
      <main className="min-w-0 flex-1">
        {view === "investigate" && <Investigate result={current} onResult={setCurrent} />}
        {view === "history" && (
          <HistoryView
            onOpen={(inv) => {
              setCurrent(inv);
              setView("investigate");
            }}
          />
        )}
        {view === "evals" && <Evals />}
      </main>
    </div>
  );
}
