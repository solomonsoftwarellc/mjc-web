import { viewLabel } from "~/lib/megillah-view-label";

/** Eye and count. Zero stays visible so every card keeps the same bottom edge. */
export default function ViewCount({ count, className = "" }: { count: number; className?: string }) {
  return (
    <p className={`inline-flex items-center gap-1.5 font-sans text-[11px] tabular-nums tracking-wide text-muted-foreground ${className}`}>
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" className="shrink-0">
        <path
          d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4-6.5-4-6.5-4Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <circle cx="8" cy="8" r="1.7" fill="currentColor" />
      </svg>
      <span>{viewLabel(count)}</span>
    </p>
  );
}
