import { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-surface ${className}`}>{children}</div>;
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 className="text-[13px] font-medium text-muted">{children}</h2>
      {aside && <div className="text-xs text-subtle">{aside}</div>}
    </div>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: "good" | "bad" | "warn" | "neutral" | "accent"; children: ReactNode }) {
  const tones = {
    good: "bg-good/10 text-good ring-good/20",
    bad: "bg-bad/10 text-bad ring-bad/20",
    warn: "bg-warn/10 text-warn ring-warn/20",
    accent: "bg-accent/10 text-accent ring-accent/20",
    neutral: "bg-raised text-muted ring-line-strong",
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${tones[tone]}`}>{children}</span>;
}
