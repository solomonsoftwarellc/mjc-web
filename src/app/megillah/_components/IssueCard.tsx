import Link from "next/link";
import type { ArchiveIssue } from "~/lib/megillah-archive";
import HighlightList from "./HighlightList";
import LikeButton from "./LikeButton";
import { IssueCover } from "./MegillahItem/MegillahItem";

const FALLBACK = "No highlight for this issue.";

export default function IssueCard({
  issue,
  priority = false,
}: {
  issue: ArchiveIssue;
  priority?: boolean;
}) {
  const highlight = issue.blurb?.trim() ? issue.blurb.trim() : null;
  return (
    <li className="megillah-card p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
        <Link href={`/megillah/${issue.issue}`} className="shrink-0">
          <IssueCover
            megillah={issue}
            priority={priority}
            sizes="(max-width: 640px) 128px, 192px"
            className="w-32 sm:w-44"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={`/megillah/${issue.issue}`} className="group block">
            <p
              className={`font-serif text-sm leading-relaxed sm:text-base ${
                highlight ? "italic text-foreground/90" : "font-sans not-italic text-muted-foreground"
              }`}
            >
              {highlight ?? FALLBACK}
            </p>
          </Link>
          <HighlightList issue={issue.issue} entries={issue.highlights} compact />
          <div className="mt-3">
            <LikeButton issue={issue.issue} initialCount={issue.likeCount} align="start" />
          </div>
        </div>
      </div>
    </li>
  );
}
