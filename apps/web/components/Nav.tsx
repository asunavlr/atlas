"use client";

import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";
import { scrollToId, useScrollLock } from "./motion";

export const SECTIONS = [
  { id: "agents", label: "Agents" },
  { id: "findings", label: "Findings" },
  { id: "evidence", label: "Evidence" },
  { id: "observability", label: "Observability" },
  { id: "evals", label: "Evals" },
  { id: "hood", label: "Code" },
];

export function Nav() {
  const [active, setActive] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useScrollLock(open);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30 });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    // Sections mount after data loads, so look them up on every scroll instead of observing once.
    const onSpy = () => {
      const mid = window.innerHeight * 0.45;
      let current = "";
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= mid) current = s.id;
      }
      setActive(current);
    };
    onSpy();
    window.addEventListener("scroll", onSpy, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onSpy);
    };
  }, []);

  return (
    <>
      <motion.div style={{ scaleX: progress }} className="fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-clay" />
      <header className="pointer-events-none fixed inset-x-0 top-4 z-40 flex justify-center px-4">
        <motion.nav
          initial={{ y: -30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
          className={`pointer-events-auto flex items-center gap-1 rounded-full border py-1.5 pl-4 pr-1.5 transition-all duration-500 ${
            scrolled ? "border-line bg-bg/80 shadow-[0_8px_30px_-12px_rgba(20,20,19,0.25)] backdrop-blur-xl" : "border-transparent bg-transparent"
          }`}
        >
          <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="mr-3" aria-label="Top">
            <Logo />
          </button>
          <div className="hidden items-center md:flex">
            {SECTIONS.map((s) => (
              <button key={s.id} onClick={() => scrollToId(s.id)} className="relative rounded-full px-3.5 py-2 text-[13px] text-mute transition-colors hover:text-ink">
                {active === s.id && (
                  <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-card" transition={{ type: "spring", stiffness: 380, damping: 32 }} />
                )}
                <span className="relative">{s.label}</span>
              </button>
            ))}
          </div>
          <a
            href="https://github.com/asunavlr/atlas"
            target="_blank"
            className="ml-2 rounded-full bg-ink px-4 py-2 text-[13px] text-bg transition hover:bg-clay"
          >
            GitHub
          </a>
          <button onClick={() => setOpen(true)} aria-label="Menu" className="ml-1 grid size-9 place-items-center rounded-full border border-line md:hidden">
            <span className="flex flex-col gap-1">
              <span className="h-px w-4 bg-ink" />
              <span className="h-px w-4 bg-ink" />
            </span>
          </button>
        </motion.nav>
      </header>
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[70] flex flex-col bg-ink px-6 pb-10 pt-6 text-bg md:hidden"
            initial={{ clipPath: "circle(0% at 92% 4%)" }}
            animate={{ clipPath: "circle(150% at 92% 4%)" }}
            exit={{ clipPath: "circle(0% at 92% 4%)" }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex justify-end">
              <button onClick={() => setOpen(false)} aria-label="Close" className="grid size-10 place-items-center rounded-full border border-white/20">✕</button>
            </div>
            <nav className="mt-10 flex flex-col">
              {SECTIONS.map((s, i) => (
                <motion.button
                  key={s.id}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.06, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  onClick={() => {
                    setOpen(false);
                    setTimeout(() => scrollToId(s.id), 350);
                  }}
                  className="flex items-baseline gap-4 border-b border-white/10 py-4 text-left font-serif text-5xl"
                >
                  <span className="font-mono text-[12px] text-clay">0{i + 1}</span>
                  {s.label}
                </motion.button>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
