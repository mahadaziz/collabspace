/** Two collaborators' carets, interlocked. Same drawing as src/app/icon.svg. */
export function LogoMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="7" fill="var(--color-ink)" />
      <path
        d="M8 6h8.5A1.5 1.5 0 0 1 18 7.5v4a1.5 1.5 0 0 1-1.5 1.5H11v13H8z"
        fill="var(--color-marker)"
      />
      <path
        d="M24 26h-8.5a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5H21V6h3z"
        fill="var(--color-paper)"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight">
      <LogoMark />
      Collabspace
    </span>
  );
}
