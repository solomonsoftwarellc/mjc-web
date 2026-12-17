"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { photoGroupName, type IssueSectionGroup } from "~/lib/megillah-sections";

const INK = "var(--issue-ink, #0d224f)";
const INK_MUTED = "var(--issue-ink-muted, #3c4a73)";

/**
 * Issue card layout: cover, category buttons stacked vertically beside it,
 * and the opened category list to the right.
 * On small screens the opened list and text move below the cover and buttons.
 */
export default function IssueCardBody({
  issue,
  sections,
  cover,
  actions,
  coverWidth = "7.25rem",
  coverWidthSm = "11.5rem",
  onOpenPiece,
  showContents = false,
}: {
  issue: number;
  sections: IssueSectionGroup[];
  cover: ReactNode;
  actions?: ReactNode;
  coverWidth?: string;
  coverWidthSm?: string;
  /** When set, clicking an article calls this instead of linking to the issue page (used on the issue page to jump the viewer). */
  onOpenPiece?: (page: number) => void;
  /** Render every section's articles in the first HTML, not only after a click. */
  showContents?: boolean;
}) {
  const [open, setOpen] = useState<string | null>(showContents ? sections[0]?.slug ?? null : null);
  const active = sections.find((section) => section.slug === open) ?? null;
  const listed = showContents ? sections : active ? [active] : [];
  const vars = { "--cover-w": coverWidth, "--cover-w-sm": coverWidthSm } as React.CSSProperties;
  return (
    <div className="megillah-issue-layout" style={vars}>
      <div className="megillah-issue-pair">
      <div className="megillah-issue-cover">{cover}</div>
      {sections.length > 0 && (
        <div
          className="megillah-issue-cats"
          role="toolbar"
          aria-label={`Categories in issue ${issue}`}
          aria-orientation="vertical"
        >
          {sections.map((section) => {
            const selected = open === section.slug;
            return (
              <button
                key={section.slug}
                type="button"
                aria-expanded={selected}
                aria-controls={`issue-${issue}-category`}
                onClick={() => setOpen(selected ? null : section.slug)}
                className="megillah-cat-btn"
                style={
                  selected
                    ? { background: INK, borderColor: INK, color: "#ffffff" }
                    : { background: "rgba(255,255,255,0.72)", borderColor: INK, color: INK }
                }
              >
                <span>{section.name}</span>
                <span>{section.pieces.length}</span>
              </button>
            );
          })}
        </div>
      )}
      </div>
      {listed.length > 0 && (
        <div id={`issue-${issue}-category`} className="megillah-issue-panel space-y-4">
          {listed.map((section) => (
          <div key={section.slug}>
          <p className="font-sans text-xs font-semibold uppercase tracking-wide" style={{ color: INK }}>{section.name}</p>
          <ul className={`mt-1 rounded-sm border border-black/15 bg-white/80 ${showContents ? "" : "max-h-72 overflow-auto"}`}>
            {section.pieces.map((piece) => (
              <li
                key={`${piece.page}-${piece.title}`}
                className="border-b border-black/10 px-3 py-2 font-sans text-[13px] leading-snug text-black last:border-b-0"
              >
                <span className="block">
                  {onOpenPiece ? (
                    <button
                      type="button"
                      onClick={() => onOpenPiece(piece.page)}
                      className="text-left font-medium hover:underline"
                      style={{ color: INK }}
                    >
                      {piece.title}
                    </button>
                  ) : (
                    <Link href={`/megillah/${issue}?page=${piece.page}`} className="font-medium hover:underline" style={{ color: INK }}>
                      {piece.title}
                    </Link>
                  )}
                </span>
                <span className="mt-0.5 block text-[11px] leading-snug" style={{ color: INK_MUTED }}>
                  {piece.authors && piece.authors.length > 0 && (
                    <>
                      {piece.authors.map((author, index) => (
                        <span key={`${author.name}-${index}`}>
                          {index > 0 ? " & " : ""}
                          {author.slug ? (
                            <Link href={`/megillah/contributors/${author.slug}`} className="hover:underline">
                              {author.name}
                            </Link>
                          ) : (
                            author.name
                          )}
                        </span>
                      ))}
                      {" · "}
                    </>
                  )}
                  {piece.photoGroup && (
                    <>
                      {photoGroupName(piece.photoGroup)}
                      {piece.photoYear ? ` · ${piece.photoYear}` : ""}
                      {" · "}
                    </>
                  )}
                  p. {piece.page}
                </span>
              </li>
            ))}
          </ul>
          </div>
          ))}
        </div>
      )}
      {actions && <div className="megillah-issue-foot">{actions}</div>}
    </div>
  );
}
