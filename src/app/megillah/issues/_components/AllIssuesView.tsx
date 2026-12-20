"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { decadeSlug } from "~/lib/megillah-public";
import { issueCardStyle } from "~/lib/megillah-accent";
import DecadeBar from "../../_components/DecadeBar";
import ViewCount from "../../_components/ViewCount";

const STORAGE_KEY = "megillah-issues-view";

export type GridIssue = {
  id: string;
  issue: number;
  date: Date | string | null;
  thumbnailUrl: string | null;
  accent: string;
  viewCount: number;
};

export default function AllIssuesView({
  labels,
  groups,
  list,
}: {
  labels: string[];
  groups: { label: string; issues: GridIssue[] }[];
  list: ReactNode;
}) {
  const [view, setView] = useState<"list" | "grid">("list");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "grid" || saved === "list") setView(saved);
  }, []);

  function choose(next: "list" | "grid") {
    setView(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  }

  const toggle = (
    <div className="hidden shrink-0 items-center pr-4 lg:flex" role="group" aria-label="Issue layout">
      {(["list", "grid"] as const).map((mode) => (
        <button
          key={mode}
          type="button"
          onClick={() => choose(mode)}
          aria-pressed={view === mode}
          className={`h-8 px-3 font-sans text-[11px] font-semibold uppercase tracking-wide ${
            view === mode ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          } ${mode === "list" ? "rounded-l-full" : "rounded-r-full"} border border-border`}
        >
          {mode === "list" ? "List" : "Grid"}
        </button>
      ))}
    </div>
  );

  return (
    <div className="mt-10">
      {labels.length > 0 && <DecadeBar labels={labels} end={toggle} />}
      <div className={view === "grid" ? "lg:hidden" : ""}>{list}</div>
      <div className={view === "grid" ? "hidden lg:ml-[calc(50%-50vw)] lg:block lg:w-screen lg:px-10" : "hidden"}>
        <ul className="mt-8 grid grid-cols-4 gap-x-6 gap-y-10 xl:grid-cols-5 2xl:grid-cols-6">
          {groups.flatMap((group) =>
            group.issues.map((issue, index) => (
              <li
                key={issue.id}
                id={index === 0 ? `decade-${decadeSlug(group.label)}-grid` : undefined}
                className="flex h-full scroll-mt-28 flex-col"
              >
                <Link href={`/megillah/${issue.issue}`} className="flex h-full flex-col">
                  <span className="block aspect-[3/4] w-full border border-black/10 bg-[#f6f1e6]">
                    {issue.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={issue.thumbnailUrl}
                        alt={`Cover of issue ${issue.issue}`}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center font-serif text-3xl">{issue.issue}</span>
                    )}
                  </span>
                  <GridCaption issue={issue.issue} date={issue.date} accent={issue.accent} />
                  <span className="mt-1.5 flex h-5 w-full items-center justify-end">
                    <ViewCount count={issue.viewCount} />
                  </span>
                </Link>
              </li>
            )),
          )}
        </ul>
      </div>
    </div>
  );
}

/** Full-width caption under the cover. The bar matches the cover's left and right edges. */
function GridCaption({ issue, date, accent }: { issue: number; date: Date | string | null; accent: string }) {
  const parsed = date ? new Date(date) : null;
  const label =
    parsed && !Number.isNaN(parsed.getTime())
      ? parsed.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
      : null;
  return (
    <span
      className="mt-3 flex h-9 w-full items-center gap-2 overflow-hidden px-2.5 font-sans text-[13px] font-bold leading-none"
      style={{ ...issueCardStyle(accent), background: "var(--issue-bar)", color: "var(--issue-on-bar)" } as CSSProperties}
    >
      <span className="shrink-0">#{issue}</span>
      {label && (
        <>
          <span className="shrink-0 font-normal opacity-80" aria-hidden="true">
            |
          </span>
          <span className="min-w-0 truncate">{label}</span>
        </>
      )}
    </span>
  );
}
