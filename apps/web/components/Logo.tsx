export function Mark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" fill="currentColor" />
      <circle cx="16" cy="16" r="8.5" fill="none" stroke="var(--color-bg)" strokeWidth="1.6" />
      <ellipse cx="16" cy="16" rx="3.6" ry="8.5" fill="none" stroke="var(--color-bg)" strokeWidth="1.6" />
      <circle cx="22.4" cy="10.2" r="2.6" fill="var(--color-clay)" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2 text-ink">
      <Mark />
      <span className="font-serif text-[21px] leading-none">Atlas</span>
    </span>
  );
}
