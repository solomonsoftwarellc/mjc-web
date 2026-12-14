import Link from "next/link";
import type { ArchiveIssue } from "~/lib/megillah-archive";
import LikeButton from "./LikeButton";
import SectionList from "./SectionList";
import { IssueCover } from "./MegillahItem/MegillahItem";

const FALLBACK = "No highlight for this issue.";

export default function FeaturedIssue({ issue }: { issue: ArchiveIssue }) {
  const highlight = issue.blurb?.trim() ? issue.blurb.trim() : null;
  return (
    <article className="megillah-card mt-8 p-5 sm:p-8" style={{ "--issue-accent": issue.accent } as React.CSSProperties}>
      <p className="eyebrow text-brand">Latest issue</p>
      <div className="mt-5 flex min-w-0 flex-col items-start gap-6 sm:flex-row">
        <div className="w-full min-w-0 max-w-[12.5rem] sm:w-56 sm:max-w-[14rem]">
          <IssueCover megillah={issue} priority />
        </div>
        <div className="min-w-0 flex-1">
          <p
            className={`font-serif text-base leading-relaxed sm:text-lg ${
              highlight ? "italic text-foreground/90" : "text-muted-foreground"
            }`}
          >
            {highlight ?? FALLBACK}
          </p>
          <SectionList issue={issue.issue} sections={issue.sections} />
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
