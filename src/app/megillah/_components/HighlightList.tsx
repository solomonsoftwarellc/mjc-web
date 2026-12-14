import Link from "next/link";
import type { Highlight } from "~/lib/megillah-toc";

export default function HighlightList({ issue, entries }: { issue: number; entries: Highlight[] }) {
  if (entries.length === 0) return null;
  return (
    <nav aria-label={`In issue ${issue}`} className="mt-4 border-t border-[#e4dccb] pt-3">
      <p className="eyebrow text-[10px] text-brand">In this issue</p>
      <ol className="mt-2 columns-1 gap-x-8 sm:columns-2">
        {entries.map((entry) => (
          <li key={`${entry.page}-${entry.title}`} className="mb-1 break-inside-avoid font-sans text-[13px] leading-snug">
            <Link href={`/megillah/${issue}?page=${entry.page}`} className="hover:text-brand">
              {entry.title}
              {entry.author ? <span className="not-italic text-muted-foreground"> — {entry.author}</span> : null}
            </Link>
            {entry.topics && entry.topics.length > 0 && (
              <span className="ml-2 text-[11px] uppercase tracking-wide text-brand">
                {entry.topics[0]?.replace(/-/g, " ")}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
