"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sectionBySlug, type EntitySearch } from "~/lib/megillah-sections";

const EMPTY: EntitySearch = { people: [], articles: [], topics: [], issues: [], suggestions: [] };

export default function SearchBox({ initialQuery = "", className = "" }: { initialQuery?: string; className?: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);
  const [result, setResult] = useState<EntitySearch | null>(initialQuery.trim().length >= 2 ? EMPTY : null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setQ(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2 && !/^\d{1,3}$/.test(query) && !/^issue\s+\d+/i.test(query)) {
      setResult(null);
      setLoading(false);
      return;
    }
    const handle = window.setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams({ q: query });
      void fetch(`/api/megillah/search?${params.toString()}`)
        .then((response) => response.json())
        .then((body: EntitySearch) => setResult(body))
        .catch(() => setResult(EMPTY))
        .finally(() => setLoading(false));
    }, 180);
    return () => window.clearTimeout(handle);
  }, [q]);

  const total = result ? result.people.length + result.articles.length + result.topics.length + result.issues.length : 0;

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
        <div className="mt-2 flex gap-2">
          <input
            id="megillah-search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="A person, article, section, or issue number"
            autoComplete="off"
            className="h-12 min-w-0 flex-1 rounded-md border border-input bg-background px-4 font-serif text-lg"
          />
          <button type="submit" className="h-12 rounded-md bg-primary px-5 font-sans text-sm text-primary-foreground">
            Search
          </button>
        </div>
        <p className="mt-2 font-sans text-xs text-muted-foreground">
          A full name finds that person only. A last name lists each person separately. You can also search a title, a section, or an issue number.
        </p>
        {result && result.suggestions.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Suggestions">
            {result.suggestions.map((item) => (
              <li key={`${item.kind}-${item.label}`}>
                <button type="button" className="rounded-full border border-border px-3 py-1 font-sans text-sm hover:border-brand" onClick={() => setQ(item.label)}>
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>
      <div aria-live="polite" className="mt-4">
        {loading && <p className="font-sans text-sm text-muted-foreground">Searching…</p>}
        {result && !loading && <p className="font-sans text-sm text-muted-foreground">{total === 0 ? "No matches." : `${total} ${total === 1 ? "result" : "results"}`}</p>}
        {result && result.people.length > 0 && (
          <ResultBlock title="People">
            {result.people.map((person) => (
              <li key={person.slug} className="megillah-card p-4">
                <Link href={`/megillah/contributors/${person.slug}`} className="font-serif text-xl hover:text-brand">{person.name}</Link>
                {person.aliases.length > 0 && <p className="font-sans text-sm text-muted-foreground">Also signed {person.aliases.join(", ")}</p>}
                <p className="font-sans text-sm text-muted-foreground">{person.count} {person.count === 1 ? "article" : "articles"}</p>
                <ul className="mt-2 space-y-1">
                  {person.articles.map((article) => (
                    <li key={`${article.issue}-${article.page}-${article.title}`} className="font-sans text-sm">
                      <Link href={`/megillah/${article.issue}?page=${article.page}`} className="hover:text-brand">{article.title}</Link>
                      <span className="text-muted-foreground"> · Issue {article.issue}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ResultBlock>
        )}
        {result && result.articles.length > 0 && (
          <ResultBlock title="Articles">
            {result.articles.map((article) => {
              const section = sectionBySlug(article.section);
              return (
                <li key={`${article.issue}-${article.page}-${article.title}`} className="font-sans text-sm">
                  <Link href={`/megillah/${article.issue}?page=${article.page}`} className="font-serif text-lg hover:text-brand">{article.title}</Link>
                  <p className="text-muted-foreground">
                    Issue {article.issue}
                    {article.author ? ` · ${article.author}` : ""}
                    {section ? ` · ${section.name}` : ""}
                  </p>
                </li>
              );
            })}
          </ResultBlock>
        )}
        {result && result.topics.length > 0 && (
          <ResultBlock title="Sections and topics">
            {result.topics.map((topic) => (
              <li key={`${topic.kind}-${topic.slug}`}>
                <Link href={topic.kind === "section" ? `/megillah/sections/${topic.slug}` : `/megillah/topics/${topic.slug}`} className="font-serif text-lg hover:text-brand">
                  {topic.name}
                </Link>
                <p className="font-sans text-xs uppercase tracking-wide text-muted-foreground">{topic.kind}</p>
              </li>
            ))}
          </ResultBlock>
        )}
        {result && result.issues.length > 0 && (
          <ResultBlock title="Issues">
            {result.issues.map((issue) => (
              <li key={issue.issue}>
                <Link href={`/megillah/${issue.issue}`} className="font-serif text-lg hover:text-brand">Issue {issue.issue}</Link>
                <p className="font-sans text-sm text-muted-foreground">{issue.dateLabel}</p>
              </li>
            ))}
          </ResultBlock>
        )}
      </div>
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
