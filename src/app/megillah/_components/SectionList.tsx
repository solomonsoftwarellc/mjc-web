"use client";

import { useState } from "react";
import Link from "next/link";
import type { IssueSectionGroup } from "~/lib/megillah-sections";

export default function SectionList({ issue, sections }: { issue: number; sections: IssueSectionGroup[] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (sections.length === 0) return null;
  const active = sections.find((section) => section.slug === open) ?? null;
  return (
    <div className="mt-3">
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]" role="toolbar" aria-label={`Categories in issue ${issue}`}>
        {sections.map((section) => {
          const selected = open === section.slug;
          return (
            <button
              key={section.slug}
              type="button"
              aria-expanded={selected}
              onClick={() => setOpen(selected ? null : section.slug)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 font-sans text-[13px] font-medium leading-none"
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
        <ul className="mt-2 max-h-64 space-y-1 overflow-auto rounded-md border border-[#e4dccb] bg-[#fffdf8]/80 p-3">
          {active.pieces.map((piece) => (
            <li key={`${piece.page}-${piece.title}`} className="font-sans text-sm leading-snug">
              <Link href={`/megillah/${issue}?page=${piece.page}`} className="hover:text-brand" style={{ color: active.color }}>
                {piece.title}
              </Link>
              <span className="text-muted-foreground">
                {piece.author ? ` · ${piece.author}` : ""} · p. {piece.page}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
