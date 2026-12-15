import Link from "next/link";
import type { Highlight } from "~/lib/megillah-toc";

export default function HighlightList({
  issue,
  entries,
  compact = false,
}: {
  issue: number;
  entries: Highlight[];
  compact?: boolean;
}) {
  if (entries.length === 0) return null;
  return (
    <nav aria-label={`In issue ${issue}`} className={compact ? "mt-3 border-t border-[#e4dccb] pt-3" : "mt-4 border-t border-[#e4dccb] pt-3"}>
      <p className="eyebrow text-[10px] text-brand">In this issue</p>
      <ol className={`mt-2 gap-x-8 ${compact ? "" : "columns-1 sm:columns-2"}`}>
        {entries.map((entry) => (
          <li key={`${entry.page}-${entry.title}`} className="mb-1.5 break-inside-avoid font-sans text-[13px] leading-snug">
            <Link href={`/megillah/${issue}?page=${entry.page}`} className="hover:text-brand">
              {entry.title}
              {entry.author ? <span className="text-muted-foreground"> — {entry.author}</span> : null}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
