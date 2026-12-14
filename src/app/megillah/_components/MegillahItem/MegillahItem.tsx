"use client";

import Image from "next/image";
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
  priority = false,
  sizes = "(max-width: 640px) 96px, 160px",
  className = "w-[5.75rem] sm:w-36",
}: {
  megillah: Megillah & { thumbnailUrl?: string | null };
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  const date = megillah.releaseDate ? new Date(megillah.releaseDate) : null;
  const formattedDate = date
    ? date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      })
    : "No date recorded";

  return (
    <div className={`${className} shrink-0`}>
      <div className="aspect-ratio-box overflow-hidden rounded-sm bg-secondary shadow-[0_14px_30px_-14px_rgba(13,34,79,0.45)] ring-1 ring-border">
        <div className="aspect-ratio-box-inner">
          {megillah.thumbnailUrl ? (
            <Image
              src={megillah.thumbnailUrl}
              alt={`Cover of issue ${megillah.issue}`}
              fill
              sizes={sizes}
              priority={priority}
              className="object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center px-2 text-center">
              <p className="eyebrow text-[9px] text-muted-foreground sm:text-[11px]">Megillah</p>
              <p className="mt-2 font-serif text-3xl leading-none sm:text-4xl">{megillah.issue}</p>
            </div>
          )}
        </div>
      </div>
      <p className="mt-2 text-center text-sm leading-tight sm:text-base">Issue {megillah.issue}</p>
      <p className="mt-1 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-[11px]">
        {formattedDate}
      </p>
    </div>
  );
}

export default function MegillahItem({
  megillah,
  priority = false,
  sizes = "(max-width: 640px) 96px, 160px",
  blurb,
}: MegillahItemProps) {
  const highlight = blurb?.trim() ? blurb.trim() : null;

  return (
    <div className="flex min-w-0 flex-1 items-start gap-4 sm:gap-6">
      <IssueCover megillah={megillah} priority={priority} sizes={sizes} />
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
