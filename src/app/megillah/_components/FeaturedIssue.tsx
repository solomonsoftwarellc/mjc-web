import Link from "next/link";
import type { CSSProperties } from "react";
import type { ArchiveIssue } from "~/lib/megillah-archive";
import { issueCardStyle } from "~/lib/megillah-accent";
import IssueCardBody from "./IssueCardBody";
import IssueCornerLabel from "./IssueCornerLabel";
import { IssueCover } from "./MegillahItem/MegillahItem";
import ViewCount from "./ViewCount";

export default function FeaturedIssue({ issue }: { issue: ArchiveIssue }) {
  return (
    <article
      className="megillah-card megillah-issue-card mt-8 px-5 pb-5 sm:px-8 sm:pb-8"
      style={issueCardStyle(issue.accent) as CSSProperties}
    >
      <IssueCornerLabel issue={issue.issue} date={issue.releaseDate} />
      <IssueCardBody
        issue={issue.issue}
        sections={issue.sections}
        coverWidth="7.5rem"
        coverWidthSm="14rem"
        cover={
          <Link href={`/megillah/${issue.issue}`} className="block w-full min-w-0">
            <IssueCover megillah={issue} priority hideCaption />
          </Link>
        }
        actions={
          <div className="flex flex-wrap items-center justify-center gap-4">
            <p className="eyebrow w-full text-center text-brand sm:w-auto">Latest issue</p>
            <Link
              href={`/megillah/${issue.issue}`}
              className="inline-flex h-11 items-center rounded-md bg-primary px-6 font-sans text-sm font-medium text-primary-foreground shadow hover:bg-primary/90"
            >
              Read
            </Link>
          </div>
        }
      />
      <div className="mt-3 flex justify-end">
        <ViewCount count={issue.viewCount} />
      </div>
    </article>
  );
}
