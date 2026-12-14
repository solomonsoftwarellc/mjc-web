"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import topics from "../../../../data/megillah-topics.json";
import { SUBJECT_TAGS, pageImageUrl, type EntityKind } from "~/lib/megillah-public";

type Hit = {
  articleId: string;
  title: string;
  authors: string[];
  page: number;
  snippet: string;
  tags: string[];
  matchedName?: string;
  role?: "byline" | "mention";
  topics?: string[];
};

type Group = {
  issue: number;
  dateLabel: string;
  decade: string;
  year: number | null;
  items: Hit[];
};

type Suggestion = { name: string; kind: EntityKind };

const DECADES = ["all", "2020s", "2010s", "2000s", "1990s", "1980s"];

function mergeGroups(current: Group[], next: Group[]) {
  const merged = current.map((group) => ({ ...group, items: [...group.items] }));
  for (const group of next) {
    const existing = merged.find((item) => item.issue === group.issue);
    if (!existing) merged.push(group);
    else existing.items.push(...group.items);
  }
  return merged;
}

export default function SearchBox({ className = "" }: { className?: string }) {
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("all");
  const [decade, setDecade] = useState("all");
  const [year, setYear] = useState("");
  const [author, setAuthor] = useState("");
  const [sort, setSort] = useState<"relevance" | "newest" | "oldest">("relevance");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [popular, setPopular] = useState<Suggestion[]>([]);
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    setOffset(0);
  }, [q, tag, decade, year, author, sort]);

  useEffect(() => {
    void fetch("/api/megillah/search")
      .then((response) => response.json())
      .then((body: { popular?: Suggestion[] }) => setPopular(body.popular ?? []))
      .catch(() => setPopular([]));
  }, []);

  useEffect(() => {
    const query = q.trim();
    const hasFilter = tag !== "all" || decade !== "all" || year.trim() !== "" || author.trim() !== "";
    if (query.length < 2 && !hasFilter) {
      setGroups(null);
      setSuggestions([]);
      setTotal(0);
      return;
    }
    const handle = window.setTimeout(() => {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (tag !== "all") params.set("tag", tag);
      if (decade !== "all") params.set("decade", decade);
      if (year.trim()) params.set("year", year.trim());
      if (author.trim()) params.set("author", author.trim());
      params.set("sort", sort);
      params.set("offset", String(offset));
      setLoading(true);
      void fetch(`/api/megillah/search?${params.toString()}`)
        .then((response) => response.json())
        .then((body: { suggestions?: Suggestion[]; matchedPeople?: string[]; groups?: Group[]; total?: number }) => {
          setSuggestions(body.suggestions ?? []);
          setTotal(body.total ?? 0);
          setGroups((current) => (offset === 0 ? (body.groups ?? []) : mergeGroups(current ?? [], body.groups ?? [])));
        })
        .catch(() => {
          if (offset === 0) setGroups([]);
        })
        .finally(() => setLoading(false));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [q, tag, decade, year, author, offset, sort]);

  const resultCount = groups?.reduce((sum, group) => sum + group.items.length, 0) ?? 0;

  return (
    <section aria-label="Search past issues" className={`text-left ${className}`}>
      <h2 id="megillah-search-heading" className="font-serif text-3xl sm:text-4xl">
        Search past issues
      </h2>
      <p className="mt-3 max-w-2xl font-sans text-base leading-relaxed text-muted-foreground">
        Names, places, and phrases from the archive.
      </p>
      <label htmlFor="megillah-search" className="sr-only">
        Search past issues
      </label>
      <input
        id="megillah-search"
        value={q}
        onChange={(event) => setQ(event.target.value)}
        placeholder="A family name, place, or phrase"
        aria-labelledby="megillah-search-heading"
        className="mt-6 h-14 w-full rounded-md border border-input bg-background px-4 font-sans text-lg shadow-sm outline-none ring-brand focus:ring-2"
        autoComplete="off"
      />
      {q.trim().length < 2 && popular.length > 0 && (
        <div className="mt-3">
          <p className="font-sans text-sm text-muted-foreground">Try a name</p>
          <ul className="mt-2 flex flex-wrap gap-2" aria-label="Popular names">
            {popular.map((person) => (
              <li key={person.name}>
                <button
                  type="button"
                  className="rounded-full border border-border px-3 py-1 font-sans text-sm hover:border-brand"
                  onClick={() => setQ(person.name)}
                >
                  {person.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {suggestions.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="Name suggestions">
          {suggestions.map((person) => (
            <li key={`${person.kind}-${person.name}`}>
              <button
                type="button"
                className="rounded-full border border-border px-3 py-1 font-sans text-sm hover:border-brand"
                onClick={() => setQ(person.name)}
              >
                {person.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 grid gap-2 font-sans text-sm sm:grid-cols-5">
        <select aria-label="Subject" value={tag} onChange={(event) => setTag(event.target.value)} className="h-10 rounded-md border border-input bg-background px-2">
          <option value="all">All subjects</option>
          {SUBJECT_TAGS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select aria-label="Decade" value={decade} onChange={(event) => setDecade(event.target.value)} className="h-10 rounded-md border border-input bg-background px-2">
          {DECADES.map((item) => (
            <option key={item} value={item}>
              {item === "all" ? "All decades" : item}
            </option>
          ))}
        </select>
        <input
          aria-label="Year"
          inputMode="numeric"
          placeholder="Year"
          value={year}
          onChange={(event) => setYear(event.target.value.replace(/[^\d]/g, "").slice(0, 4))}
          className="h-10 rounded-md border border-input bg-background px-3"
        />
        <input
          aria-label="Author"
          placeholder="Author"
          value={author}
          onChange={(event) => setAuthor(event.target.value)}
          className="h-10 rounded-md border border-input bg-background px-3"
        />
        <select aria-label="Sort" value={sort} onChange={(event) => setSort(event.target.value as "relevance" | "newest" | "oldest")} className="h-10 rounded-md border border-input bg-background px-2">
          <option value="relevance">Relevance</option>
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
        </select>
      </div>
      <div aria-live="polite" className="mt-4">
        {loading && (
          <div className="space-y-3" aria-live="polite">
            <p className="text-sm text-muted-foreground">Searching…</p>
            <div className="h-4 w-40 animate-pulse rounded bg-muted" />
            <div className="h-20 animate-pulse rounded bg-muted" />
            <div className="h-20 animate-pulse rounded bg-muted" />
          </div>
        )}
        {groups && !loading && (
          <p className="text-sm text-muted-foreground">
            {total === 0
              ? "No matches yet."
              : `${total} ${total === 1 ? "match" : "matches"}`}
          </p>
        )}
        {groups && groups.length > 0 && (
          <div className="mt-4 space-y-6">
            {groups.map((group) => (
              <section key={group.issue}>
                <h3 className="font-serif text-2xl">
                  Issue {group.issue}
                  <span className="eyebrow ml-3 text-muted-foreground">{group.dateLabel}</span>
                </h3>
                <ul className="mt-3 space-y-3">
                  {group.items.map((item) => (
                    <li key={`${item.articleId}-${item.page}-${item.matchedName ?? "text"}`} className="megillah-card">
                      <div className="flex gap-3 p-3">
                        <Link href={`/megillah/${group.issue}?page=${item.page}`} className="shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={pageImageUrl(group.issue, item.page)}
                            alt=""
                            loading="lazy"
                            className="h-24 w-16 rounded-sm object-cover object-top ring-1 ring-border"
                          />
                        </Link>
                        <div className="min-w-0">
                          <Link href={`/megillah/${group.issue}?page=${item.page}`} className="font-serif text-lg leading-snug hover:text-brand">
                            {item.title}
                            <span className="eyebrow ml-2 text-muted-foreground">p. {item.page}</span>
                          </Link>
                          <p className="font-sans text-xs uppercase tracking-wide text-brand">
                            {item.role === "byline" ? `By ${item.authors.join(", ") || "the author"}` : "Mentioned"}
                          </p>
                          {item.topics && item.topics.length > 0 && (
                            <p className="mt-1 flex flex-wrap gap-1">
                              {item.topics.map((slug) => {
                                const topic = topics.find((entry) => entry.slug === slug);
                                return (
                                  <Link
                                    key={slug}
                                    href={`/megillah/topics/${slug}`}
                                    className="rounded-full border px-2 py-0.5 font-sans text-[11px] uppercase tracking-wide"
                                    style={{ color: topic?.color ?? "#0072b0", borderColor: topic?.color ?? "#0072b0" }}
                                  >
                                    {topic?.name ?? slug.replace(/-/g, " ")}
                                  </Link>
                                );
                              })}
                            </p>
                          )}
                          {item.snippet && <p className="mt-1 font-sans text-sm leading-relaxed text-muted-foreground">{item.snippet}</p>}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
        {!loading && total > resultCount && (
          <button
            type="button"
            className="mt-4 font-sans text-sm text-brand"
            onClick={() => setOffset(resultCount)}
          >
            Show more ({total - resultCount} more)
          </button>
        )}
      </div>
    </section>
  );
}
