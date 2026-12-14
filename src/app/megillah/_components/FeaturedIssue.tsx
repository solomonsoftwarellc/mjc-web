import Link from "next/link";
import type { ArchiveIssue } from "~/lib/megillah-archive";
import LikeButton from "./LikeButton";
import HighlightList from "./HighlightList";
import { IssueCover } from "./MegillahItem/MegillahItem";

const FALLBACK = "No highlight for this issue.";

export default function FeaturedIssue({ issue }: { issue: ArchiveIssue }) {
  const highlight = issue.blurb?.trim() ? issue.blurb.trim() : null;
  return (
    <article className="megillah-card mt-8 p-5 sm:p-8">
      <p className="eyebrow text-brand">Latest issue</p>
      <div className="mt-5 flex flex-col items-start gap-6 sm:flex-row">
        <IssueCover
          megillah={issue}
          priority
          sizes="(max-width: 640px) 176px, 224px"
          className="w-44 sm:w-56"
        />
        <div className="min-w-0 flex-1">
          <p
            className={`font-serif text-base leading-relaxed sm:text-lg ${
              highlight ? "italic text-foreground/90" : "text-muted-foreground"
            }`}
          >
            {highlight ?? FALLBACK}
          </p>
          <HighlightList issue={issue.issue} entries={issue.highlights} compact />
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <Link
              href={`/megillah/${issue.issue}`}
              className="inline-flex h-11 items-center rounded-md bg-primary px-6 font-sans text-sm font-medium text-primary-foreground shadow hover:bg-primary/90"
            >
              Read
            </Link>
            <LikeButton issue={issue.issue} initialCount={issue.likeCount} align="start" prominent />
          </div>
        </div>
      </div>
    </article>
  );
}
