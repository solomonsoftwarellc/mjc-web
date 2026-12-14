"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SUBJECT_TAGS, type Mention } from "~/lib/megillah-public";
import { goodTitle } from "~/lib/megillah-text";
import { Button } from "~/components/ui/button";
import BookViewer from "./BookViewer";
import Comments from "./Comments";
import LikeButton from "./LikeButton";
import { useMegillah } from "./MegillahProviders";
import TrackedPdfLink from "./TrackedPdfLink";

export type PublicArticle = {
  id: string;
  title: string;
  authors: string[];
  pageStart: number;
  pageEnd: number;
  tags: string[];
  mentions: Mention[];
};

export default function IssueExperience({
  issue,
  dateLabel,
  thumbnailUrl,
  pdfUrl,
  blurb,
  likeCount,
  imagesReady,
  pageCount,
  initialPage,
  articles,
}: {
  issue: number;
  dateLabel: string;
  thumbnailUrl: string | null;
  pdfUrl: string | null;
  blurb: string | null;
  likeCount: number;
  imagesReady: boolean;
  pageCount: number;
  initialPage: number;
  articles: PublicArticle[];
}) {
  const router = useRouter();
  const visibleArticles = articles.filter((article) => goodTitle(article.title));
  const { session, authFetch } = useMegillah();
  const [pageNote, setPageNote] = useState(initialPage);

  useEffect(() => {
    if (initialPage > 1) document.getElementById("reader")?.scrollIntoView({ block: "start" });
  }, [initialPage]);

  return (
    <article>
      <p className="eyebrow text-muted-foreground">
        <Link href="/megillah" className="hover:text-foreground">
          Megillah
        </Link>
      </p>
      <header className="mt-4 flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:text-left">
        {thumbnailUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbnailUrl} alt="" className="w-28 shadow-md ring-1 ring-border" />
        )}
        <div className="flex-1">
          <h1 className="font-serif text-5xl">Issue {issue}</h1>
          <p className="eyebrow mt-2 text-muted-foreground">{dateLabel}</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-4 sm:justify-start">
            <LikeButton issue={issue} initialCount={likeCount} prominent />
            {pdfUrl && (
              <TrackedPdfLink href={pdfUrl} issue={issue} className="font-sans text-sm text-muted-foreground underline-offset-4 hover:underline">
                Download PDF
              </TrackedPdfLink>
            )}
          </div>
        </div>
      </header>

      <BookViewer issue={issue} pageCount={pageCount} initialPage={initialPage} imagesReady={imagesReady} />

      <section aria-label="In this issue" className="mt-16 border-t border-border pt-10">
        <h2 className="font-serif text-4xl">In this issue</h2>
        {blurb && <p className="mt-4 text-xl leading-relaxed text-muted-foreground">{blurb}</p>}
        {session?.isAdmin && (
          <BlurbEditor
            issue={issue}
            initial={blurb ?? ""}
            onSaved={() => router.refresh()}
            save={(next, reset) =>
              authFetch("/api/megillah/blurb", {
                method: "POST",
                body: JSON.stringify(reset ? { issue, reset: true } : { issue, blurb: next }),
              })
            }
          />
        )}
        {visibleArticles.length === 0 ? (
          <p className="mt-6 text-muted-foreground">
            Article records appear here after this issue is ingested.
          </p>
        ) : (
          <ol className="mt-8 divide-y divide-border border-y border-border">
            {visibleArticles.map((article) => (
              <li key={article.id} className="py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <button
                    type="button"
                    className="text-left font-serif text-2xl hover:text-brand"
                    onClick={() => {
                      setPageNote(article.pageStart);
                      window.dispatchEvent(new CustomEvent("megillah-goto", { detail: article.pageStart }));
                      document.getElementById("reader")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                  >
                    {article.title}
                  </button>
                  <span className="eyebrow text-muted-foreground">
                    {article.pageStart === article.pageEnd
                      ? `p. ${article.pageStart}`
                      : `pp. ${article.pageStart}–${article.pageEnd}`}
                  </span>
                </div>
                {article.authors.length > 0 && (
                  <p className="mt-1 font-sans text-sm text-muted-foreground">{article.authors.join(", ")}</p>
                )}
                {article.tags.length > 0 && (
                  <p className="mt-2 font-sans text-xs uppercase tracking-wider text-muted-foreground">
                    {article.tags.join(" · ")}
                  </p>
                )}
                {session?.isAdmin && (
                  <ArticleEditor article={article} issue={issue} onSaved={() => router.refresh()} save={authFetch} />
                )}
              </li>
            ))}
          </ol>
        )}
        <p className="sr-only">Opened at page {pageNote}</p>
      </section>
      <Comments issue={issue} />
    </article>
  );
}

function BlurbEditor({
  issue,
  initial,
  save,
  onSaved,
}: {
  issue: number;
  initial: string;
  save: (blurb: string, reset: boolean) => Promise<Response>;
  onSaved: () => void;
}) {
  const [blurb, setBlurb] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <form
      className="mt-4 grid gap-2 font-sans text-sm"
      onSubmit={(event) => {
        event.preventDefault();
        void save(blurb, false).then((response) => {
          setMessage(response.ok ? "Blurb saved." : "Could not save the blurb.");
          if (response.ok) onSaved();
        });
      }}
    >
      <label htmlFor={`blurb-${issue}`} className="eyebrow text-muted-foreground">
        Edit highlight
      </label>
      <textarea
        id={`blurb-${issue}`}
        value={blurb}
        maxLength={500}
        onChange={(event) => setBlurb(event.target.value)}
        className="min-h-20 rounded-md border border-input px-3 py-2"
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          Save blurb
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            void save("", true).then(() => onSaved());
          }}
        >
          Use archive blurb
        </Button>
      </div>
      {message && <p className="text-muted-foreground">{message}</p>}
    </form>
  );
}

function ArticleEditor({
  article,
  issue,
  save,
  onSaved,
}: {
  article: PublicArticle;
  issue: number;
  save: (url: string, init?: RequestInit) => Promise<Response>;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(article.title);
  const [authors, setAuthors] = useState(article.authors.join(", "));
  const [tags, setTags] = useState(new Set(article.tags));
  const [people, setPeople] = useState(
    article.mentions.map((mention) => `${mention.name} | ${mention.page}`).join("\n"),
  );
  const [message, setMessage] = useState<string | null>(null);

  return (
    <details className="mt-3 font-sans text-sm">
      <summary className="cursor-pointer text-muted-foreground">Edit record</summary>
      <form
        className="mt-3 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const peopleList = people
            .split("\n")
            .map((line) => line.split("|")[0]?.trim() ?? "")
            .filter(Boolean);
          void save("/api/megillah/article", {
            method: "POST",
            body: JSON.stringify({
              id: article.id,
              issue,
              title,
              authors: authors.split(",").map((name) => name.trim()).filter(Boolean),
              tags: [...tags],
              people: peopleList,
            }),
          }).then((response) => {
            setMessage(response.ok ? "Saved." : "Could not save.");
            if (response.ok) onSaved();
          });
        }}
      >
        <input value={title} onChange={(event) => setTitle(event.target.value)} className="h-10 rounded-md border border-input px-3" />
        <input value={authors} onChange={(event) => setAuthors(event.target.value)} placeholder="Authors, comma separated" className="h-10 rounded-md border border-input px-3" />
        <fieldset className="flex flex-wrap gap-2">
          {SUBJECT_TAGS.map((tag) => (
            <label key={tag} className="flex items-center gap-1 rounded-full border border-border px-2 py-1">
              <input
                type="checkbox"
                checked={tags.has(tag)}
                onChange={(event) => {
                  setTags((current) => {
                    const next = new Set(current);
                    if (event.target.checked) next.add(tag);
                    else next.delete(tag);
                    return next;
                  });
                }}
              />
              {tag}
            </label>
          ))}
        </fieldset>
        <textarea
          value={people}
          onChange={(event) => setPeople(event.target.value)}
          className="min-h-24 rounded-md border border-input px-3 py-2"
          placeholder={"One person per line, optionally Name | page"}
        />
        <Button type="submit" size="sm" className="w-fit">
          Save article
        </Button>
        {message && <p className="text-muted-foreground">{message}</p>}
      </form>
    </details>
  );
}
