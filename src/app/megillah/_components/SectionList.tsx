import Link from "next/link";
import type { IssueSectionGroup } from "~/lib/megillah-sections";

export default function SectionList({ issue, sections }: { issue: number; sections: IssueSectionGroup[] }) {
  if (sections.length === 0) return null;
  return (
    <nav aria-label={`Sections in issue ${issue}`} className="mt-3 border-t border-[#e4dccb] pt-3">
      <p className="eyebrow text-[10px] text-brand">In this issue</p>
      <ul className="mt-2 space-y-1.5">
        {sections.map((section) => (
          <li key={section.slug} className="font-sans text-[13px] leading-snug">
            <details>
              <summary className="cursor-pointer">
                <Link href={`/megillah/${issue}?page=${section.page}`} className="font-medium hover:underline" style={{ color: section.color }}>
                  {section.name}
                </Link>
                <span className="text-muted-foreground"> · {section.pieces.length}</span>
              </summary>
              <ul className="mb-1 ml-3 mt-1 space-y-0.5">
                {section.pieces.slice(0, 8).map((piece) => (
                  <li key={`${piece.page}-${piece.title}`}>
                    <Link href={`/megillah/${issue}?page=${piece.page}`} className="hover:text-brand">
                      {piece.title}
                    </Link>
                  </li>
                ))}
                {section.pieces.length > 8 && (
                  <li>
                    <Link href={`/megillah/sections/${section.slug}?issue=${issue}`} className="text-brand">
                      {section.pieces.length - 8} more
                    </Link>
                  </li>
                )}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </nav>
  );
}
