"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { quickSearch } from "~/lib/quick-search";

export default function SearchBox({ initialQuery = "", className = "" }: { initialQuery?: string; className?: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);

  useEffect(() => {
    setQ(initialQuery);
  }, [initialQuery]);

  const result = useMemo(() => quickSearch(q), [q]);
  const total = result.people.length + result.issues.length;

  return (
    <section aria-label="Search the archive" className={className}>
      <form
        className="rounded-md border border-[#d5deea] bg-[#fffdf8] p-4 shadow-sm sm:p-5"
        onSubmit={(event) => {
          event.preventDefault();
          const query = q.trim();
          if (query) router.push(`/megillah/search?q=${encodeURIComponent(query)}`);
        }}
      >
        <label htmlFor="megillah-search" className="eyebrow text-[10px] text-brand">
          Search the archive
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="megillah-search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Name or issue"
            autoComplete="off"
            className="h-12 w-full rounded-md border border-input bg-background px-4 font-serif text-lg"
          />
          <button type="submit" className="h-12 w-full rounded-md bg-primary px-5 font-sans text-sm text-primary-foreground sm:w-auto">
            Search
          </button>
        </div>
        <p className="mt-2 font-sans text-xs text-muted-foreground">
          A name finds that person. An issue number opens that issue.
        </p>
      </form>
      {q.trim() && (
        <div aria-live="polite" className="mt-4">
          <p className="font-sans text-sm text-muted-foreground">{total === 0 ? "No matches." : `${total} ${total === 1 ? "result" : "results"}`}</p>
          {result.people.length > 0 && (
            <ResultBlock title="People">
              {result.people.map((person) => (
                <li key={person.slug}>
                  <Link href={`/megillah/contributors/${person.slug}`} className="font-serif text-xl hover:text-brand">
                    {person.name}
                  </Link>
                </li>
              ))}
            </ResultBlock>
          )}
          {result.issues.length > 0 && (
            <ResultBlock title="Issues">
              {result.issues.map((issue) => (
                <li key={issue.issue}>
                  <Link href={`/megillah/${issue.issue}`} className="font-serif text-lg hover:text-brand">
                    Issue {issue.issue}
                  </Link>
                  {issue.date && <p className="font-sans text-sm text-muted-foreground">{issue.date}</p>}
                </li>
              ))}
            </ResultBlock>
          )}
        </div>
      )}
    </section>
  );
}

function ResultBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="megillah-rule font-serif text-2xl">{title}</h2>
      <ul className="mt-3 space-y-3">{children}</ul>
    </section>
  );
}
