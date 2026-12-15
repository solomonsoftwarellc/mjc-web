"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { pageImageUrl } from "~/lib/megillah-public";

export type TopicCardArticle = {
  id: string;
  title: string;
  issue: number;
  dateLabel: string;
  year: number | null;
  page: number;
  snippet: string;
  author: string;
  slug: string;
  topics: string[];
};

export default function TopicBrowser({
  topic,
  articles,
  topicNames,
}: {
  topic: string;
  articles: TopicCardArticle[];
  topicNames: Record<string, string>;
}) {
  const [decade, setDecade] = useState("all");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [also, setAlso] = useState("all");
  const extras = useMemo(() => {
    const counts = new Map<string, number>();
    for (const article of articles) {
      for (const slug of article.topics) {
        if (slug !== topic) counts.set(slug, (counts.get(slug) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [articles, topic]);
  const decades = useMemo(() => {
    const years = new Set<string>();
    for (const article of articles) {
      if (article.year) years.add(`${Math.floor(article.year / 10) * 10}s`);
    }
    return [...years].sort().reverse();
  }, [articles]);
  const shown = articles
    .filter((article) => decade === "all" || (article.year != null && `${Math.floor(article.year / 10) * 10}s` === decade))
    .filter((article) => also === "all" || article.topics.includes(also))
    .slice()
    .sort((a, b) => (sort === "newest" ? b.issue - a.issue : a.issue - b.issue));

  return (
    <div className="mt-8">
      <div className="flex flex-wrap gap-2">
        <select aria-label="Decade" value={decade} onChange={(event) => setDecade(event.target.value)} className="h-10 rounded-md border border-input bg-background px-2 font-sans text-sm">
          <option value="all">All decades</option>
          {decades.map((label) => (
            <option key={label} value={label}>{label}</option>
          ))}
        </select>
        <select aria-label="Sort" value={sort} onChange={(event) => setSort(event.target.value as "newest" | "oldest")} className="h-10 rounded-md border border-input bg-background px-2 font-sans text-sm">
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
        </select>
        <div className="flex flex-wrap gap-1">
          <button type="button" onClick={() => setAlso("all")} className={`rounded-full px-3 py-1 font-sans text-xs uppercase tracking-wide ${also === "all" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
            Any other topic
          </button>
          {extras.map(([slug]) => (
            <button key={slug} type="button" onClick={() => setAlso(slug)} className={`rounded-full px-3 py-1 font-sans text-xs uppercase tracking-wide ${also === slug ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
              {topicNames[slug] ?? slug}
            </button>
          ))}
        </div>
      </div>
      <ul className="mt-6 space-y-4">
        {shown.map((article) => (
          <li key={article.id} className="megillah-card flex flex-col gap-4 p-4 sm:flex-row sm:p-5">
            <Link href={`/megillah/${article.issue}?page=${article.page}`} className="block shrink-0 overflow-hidden rounded-sm sm:w-40">
              {/* Real page JPEG from ingest. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pageImageUrl(article.issue, article.page)} alt="" loading="lazy" className="aspect-[3/4] w-full object-cover object-top" />
            </Link>
            <div className="min-w-0">
              <p className="eyebrow text-muted-foreground">Issue {article.issue} · {article.dateLabel}</p>
              <h2 className="mt-1 font-serif text-2xl">
                <Link href={`/megillah/${article.issue}?page=${article.page}`} className="hover:text-brand">{article.title}</Link>
              </h2>
              {article.author && (
                <p className="mt-1 font-sans text-sm">
                  {article.slug ? (
                    <Link href={`/megillah/contributors/${article.slug}`} className="hover:text-brand">{article.author}</Link>
                  ) : (
                    article.author
                  )}
                </p>
              )}
              {article.snippet && <p className="mt-2 font-sans text-sm leading-relaxed text-muted-foreground">{article.snippet}</p>}
              <p className="mt-2 flex flex-wrap gap-1">
                {article.topics.map((slug) => (
                  <Link key={slug} href={`/megillah/topics/${slug}`} className="rounded-full bg-secondary px-2 py-0.5 font-sans text-[11px] uppercase tracking-wide">
                    {topicNames[slug] ?? slug}
                  </Link>
                ))}
              </p>
            </div>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="mt-8 text-muted-foreground">No articles in this slice.</p>}
    </div>
  );
}
