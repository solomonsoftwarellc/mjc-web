"use client";

import { useState } from "react";
import Link from "next/link";
import { photoGroupName, type IssueSectionGroup } from "~/lib/megillah-sections";

export default function SectionList({ issue, sections }: { issue: number; sections: IssueSectionGroup[] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (sections.length === 0) return null;
  const active = sections.find((section) => section.slug === open) ?? null;
  return (
    <div className="mt-3 min-w-0">
      <div className="flex flex-wrap gap-2" role="toolbar" aria-label={`Categories in issue ${issue}`}>
        {sections.map((section) => {
          const selected = open === section.slug;
          return (
            <button
              key={section.slug}
              type="button"
              aria-expanded={selected}
              onClick={() => setOpen(selected ? null : section.slug)}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-sans text-[13px] font-medium leading-none"
              style={{
                color: selected ? "#fffdf8" : section.color,
                borderColor: section.color,
                background: selected ? section.color : "transparent",
              }}
            >
              {section.name}
              <span className={selected ? "text-white/80" : "opacity-70"}>{section.pieces.length}</span>
            </button>
          );
        })}
      </div>
      {active && (
        <ul className="mt-2 max-h-72 overflow-auto rounded-md border border-[#e4dccb] bg-[#fffdf8]/90">
          {active.pieces.map((piece) => (
            <li key={`${piece.page}-${piece.title}`} className="border-b border-[#e7e0d2] px-3 py-2 font-sans text-sm leading-snug last:border-b-0">
              <Link href={`/megillah/${issue}?page=${piece.page}`} className="hover:underline" style={{ color: active.color }}>
                {piece.title}
              </Link>
              {piece.authors && piece.authors.length > 0 && (
                <span className="text-muted-foreground">
                  {" · "}
                  {piece.authors.map((author, index) => (
                    <span key={`${author.name}-${index}`}>
                      {index > 0 ? " & " : ""}
                      {author.slug ? (
                        <Link href={`/megillah/contributors/${author.slug}`} className="hover:text-brand hover:underline">
                          {author.name}
                        </Link>
                      ) : (
                        author.name
                      )}
                    </span>
                  ))}
                </span>
              )}
              {piece.photoGroup && (
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {photoGroupName(piece.photoGroup)}
                  {piece.photoYear ? ` · ${piece.photoYear}` : ""}
                </span>
              )}
              <span className="text-muted-foreground"> · p. {piece.page}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
