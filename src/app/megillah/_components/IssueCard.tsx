import Link from "next/link";
import type { ArchiveIssue } from "~/lib/megillah-archive";
import HighlightList from "./HighlightList";
import LikeButton from "./LikeButton";
import MegillahItem from "./MegillahItem/MegillahItem";

export default function IssueCard({
  issue,
  priority = false,
}: {
  issue: ArchiveIssue;
  priority?: boolean;
}) {
  return (
    <li className="megillah-card p-4 sm:p-5">
      <Link href={`/megillah/${issue.issue}`} className="group flex rounded-sm">
        <MegillahItem megillah={issue} blurb={issue.blurb} priority={priority} />
      </Link>
      <HighlightList issue={issue.issue} entries={issue.highlights} />
      <div className="pl-[calc(5.75rem+1rem)] sm:pl-[calc(9rem+1.5rem)]">
        <LikeButton issue={issue.issue} initialCount={issue.likeCount} align="start" />
      </div>
    </li>
  );
}
