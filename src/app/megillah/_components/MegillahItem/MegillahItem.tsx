"use client";

import type { Megillah } from "types";

type MegillahItemProps = {
  megillah: Megillah & { thumbnailUrl?: string | null };
  priority?: boolean;
  sizes?: string;
  blurb?: string | null;
};

const FALLBACK_BLURB = "No highlight for this issue.";

export function IssueCover({
  megillah,
  className = "w-full",
  hideCaption = false,
}: {
  megillah: Megillah & { thumbnailUrl?: string | null };
  priority?: boolean;
  sizes?: string;
  className?: string;
  /** Hide the "Issue N" and date caption under the cover (issue cards show them in the corner box instead). */
  hideCaption?: boolean;
}) {
  const date = megillah.releaseDate ? new Date(megillah.releaseDate) : null;
  const formattedDate = date
    ? date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        timeZone: "UTC",
      })
    : "No date recorded";

  return (
    <div className={`w-full min-w-0 max-w-full ${className}`}>
      <div
        className="overflow-visible rounded-sm bg-[#f6f1e6]"
        style={{ boxShadow: "0 0 0 1px var(--issue-accent, #d5deea)" }}
      >
        {megillah.thumbnailUrl ? (
          // The stored cover is already a JPEG. Natural height keeps every edge visible.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={megillah.thumbnailUrl}
            alt={`Cover of issue ${megillah.issue}`}
            className="block h-auto w-full max-w-full"
          />
        ) : (
          <div className="flex aspect-[3/4] w-full flex-col items-center justify-center px-2 text-center">
            <p className="eyebrow text-[9px] text-muted-foreground sm:text-[11px]">Megillah</p>
            <p className="mt-2 font-serif text-3xl leading-none sm:text-4xl">{megillah.issue}</p>
          </div>
        )}
      </div>
      {!hideCaption && (
        <>
      <p className="mt-2 break-words text-center text-sm leading-tight sm:text-base">Issue {megillah.issue}</p>
      <p className="mt-1 break-words text-center text-[10px] font-semibold tracking-wide text-muted-foreground sm:text-[11px]">
        {formattedDate}
      </p>
        </>
      )}
    </div>
  );
}

export default function MegillahItem({
  megillah,
  blurb,
}: MegillahItemProps) {
  const highlight = blurb?.trim() ? blurb.trim() : null;

  return (
    <div className="flex min-w-0 flex-1 items-start gap-4 sm:gap-6">
      <div className="w-full min-w-0 max-w-[7.5rem] sm:max-w-[9rem]">
        <IssueCover megillah={megillah} />
      </div>
      <p
        className={`min-w-0 flex-1 pt-1 font-serif text-sm leading-relaxed sm:text-base ${
          highlight ? "italic text-foreground/90" : "font-sans not-italic text-muted-foreground"
        }`}
      >
        {highlight ?? FALLBACK_BLURB}
      </p>
    </div>
  );
}
