import Link from "next/link";
import type { CSSProperties } from "react";
import type { ArchiveIssue } from "~/lib/megillah-archive";
import { issueCardStyle } from "~/lib/megillah-accent";
import IssueCardBody from "./IssueCardBody";
import IssueCornerLabel from "./IssueCornerLabel";
import { IssueCover } from "./MegillahItem/MegillahItem";
import ViewCount from "./ViewCount";

export default function IssueCard({
  issue,
  priority = false,
}: {
  issue: ArchiveIssue;
  priority?: boolean;
}) {
  return (
    <li
      className="megillah-card megillah-issue-card px-4 pb-4 sm:px-5 sm:pb-5"
      style={issueCardStyle(issue.accent) as CSSProperties}
    >
      <IssueCornerLabel issue={issue.issue} date={issue.releaseDate} />
      <IssueCardBody
        issue={issue.issue}
        sections={issue.sections}
        cover={
          <Link href={`/megillah/${issue.issue}`} className="block w-full min-w-0">
            <IssueCover megillah={issue} priority={priority} hideCaption />
          </Link>
        }
      />
      <div className="mt-3 flex justify-end">
        <ViewCount count={issue.viewCount} />
      </div>
    </li>
  );
}
