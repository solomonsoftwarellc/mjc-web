"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { decadeSlug } from "~/lib/megillah-public";
import { issueCardStyle } from "~/lib/megillah-accent";
import DecadeBar from "../../_components/DecadeBar";
import IssueCornerLabel from "../../_components/IssueCornerLabel";

const STORAGE_KEY = "megillah-issues-view";

export type GridIssue = {
  id: string;
  issue: number;
  date: Date | string | null;
  thumbnailUrl: string | null;
  accent: string;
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
      <div className={view === "grid" ? "hidden lg:block" : "hidden"}>
        {groups.map((group) => (
          <section key={group.label} id={`decade-${decadeSlug(group.label)}-grid`} aria-label={group.label} className="scroll-mt-20 pt-12">
            <h2 className="megillah-rule font-serif text-4xl">{group.label}</h2>
            <ul className="mt-6 grid grid-cols-4 gap-x-5 gap-y-8 xl:grid-cols-5 2xl:grid-cols-6">
              {group.issues.map((issue) => (
                <li key={issue.id}>
                  <Link
                    href={`/megillah/${issue.issue}`}
                    className="relative block pt-3"
                    style={issueCardStyle(issue.accent) as CSSProperties}
                  >
                    <IssueCornerLabel issue={issue.issue} date={issue.date} />
                    <span className="block overflow-hidden bg-[#f6f1e6] shadow-sm ring-1 ring-border">
                      {issue.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={issue.thumbnailUrl} alt={`Cover of issue ${issue.issue}`} className="block h-auto w-full" />
                      ) : (
                        <span className="flex aspect-[3/4] items-center justify-center font-serif text-3xl">{issue.issue}</span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
