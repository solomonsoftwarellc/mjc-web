"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SUBJECT_TAGS, type Mention } from "~/lib/megillah-public";
import { Button } from "~/components/ui/button";
import BookViewer from "./BookViewer";
import Comments from "./Comments";
import IssueCornerLabel from "./IssueCornerLabel";
import { useMegillah } from "./MegillahProviders";
import TrackedPdfLink from "./TrackedPdfLink";
import IssueCardBody from "./IssueCardBody";
import { IssueCover } from "./MegillahItem/MegillahItem";
import IssueViewTracker from "./IssueViewTracker";
import type { IssueSectionGroup } from "~/lib/megillah-sections";
import type { CSSProperties } from "react";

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
  viewCount,
  imagesReady,
  pageCount,
  initialPage,
  spreadScan,
  articles,
  sections,
  cardStyle,
  coverDate,
  newerIssue,
  olderIssue,
}: {
  issue: number;
  dateLabel: string;
  thumbnailUrl: string | null;
  pdfUrl: string | null;
  blurb: string | null;
  likeCount: number;
  viewCount: number;
  imagesReady: boolean;
  pageCount: number;
  initialPage: number;
  spreadScan: boolean;
  articles: PublicArticle[];
  sections: IssueSectionGroup[];
  cardStyle: CSSProperties;
  coverDate: string | null;
  /** Next higher issue number. The left arrow and a left swipe open it. */
  newerIssue: number | null;
  /** Next lower issue number. The right arrow and a right swipe open it. */
  olderIssue: number | null;
}) {
  const router = useRouter();
  const articleRef = useRef<HTMLElement>(null);
  const visibleArticles = articles.filter((article) => article.title.trim().length > 0);
  const { session, authFetch } = useMegillah();
  const [pageNote, setPageNote] = useState(initialPage);

  useEffect(() => {
    const root = articleRef.current;
    if (!root) return;
    let start: { x: number; y: number; skip: boolean } | null = null;
    const onStart = (event: TouchEvent) => {
      const touch = event.changedTouches[0];
      if (!touch || event.touches.length > 1) return;
      const target = event.target as HTMLElement | null;
      start = {
        x: touch.clientX,
        y: touch.clientY,
        skip: Boolean(target?.closest("#reader, [data-stage], a, button, input, textarea, select")),
      };
    };
    const onEnd = (event: TouchEvent) => {
      const from = start;
      start = null;
      if (!from || from.skip || event.touches.length > 0) return;
      const touch = event.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - from.x;
      const dy = touch.clientY - from.y;
      if (Math.abs(dx) < 72 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      const target = dx < 0 ? newerIssue : olderIssue;
      if (target != null) router.push(`/megillah/${target}`);
    };
    root.addEventListener("touchstart", onStart, { passive: true });
    root.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      root.removeEventListener("touchstart", onStart);
      root.removeEventListener("touchend", onEnd);
    };
  }, [newerIssue, olderIssue, router]);

  return (
    <article ref={articleRef}>
      <nav aria-label="Adjacent issues" className="mb-6 flex items-center justify-between gap-3 font-sans text-sm">
        {newerIssue != null ? (
          <Link
            href={`/megillah/${newerIssue}`}
            className="inline-flex h-11 items-center gap-2 rounded-md border border-border px-3 hover:text-brand"
            aria-label={`Newer issue, issue ${newerIssue}`}
          >
            <span aria-hidden="true">←</span>
            <span>Issue {newerIssue}</span>
          </Link>
        ) : (
          <span />
        )}
        {olderIssue != null ? (
          <Link
            href={`/megillah/${olderIssue}`}
            className="inline-flex h-11 items-center gap-2 rounded-md border border-border px-3 hover:text-brand"
            aria-label={`Older issue, issue ${olderIssue}`}
          >
            <span>Issue {olderIssue}</span>
            <span aria-hidden="true">→</span>
          </Link>
        ) : (
          <span />
        )}
      </nav>
      <p className="eyebrow text-muted-foreground">
        <Link href="/megillah" className="hover:text-foreground">
          Megillah
        </Link>
      </p>
      <header className="mt-4 flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:text-left">
        {thumbnailUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbnailUrl} alt="" className="hidden w-28 shadow-md ring-1 ring-border sm:block" />
        )}
        <div className="flex-1">
          <h1 className="font-serif text-5xl">Issue {issue}</h1>
          <p className="mt-2 font-sans text-sm font-semibold tracking-wide text-muted-foreground">{dateLabel}</p>
          <div className="mt-2 flex justify-center sm:justify-start">
            <IssueViewTracker issue={issue} initial={viewCount} />
          </div>
          {pdfUrl && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-4 sm:justify-start">
              <TrackedPdfLink href={pdfUrl} issue={issue} className="font-sans text-sm text-muted-foreground underline-offset-4 hover:underline">
                Download PDF
              </TrackedPdfLink>
            </div>
          )}
        </div>
      </header>

      <BookViewer issue={issue} pageCount={pageCount} initialPage={initialPage} imagesReady={imagesReady} spreadScan={spreadScan} />

      <section aria-label="In this issue" className="mt-16 border-t border-border pt-10">
        <h2 className="font-serif text-4xl">In this issue</h2>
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
        <div className="megillah-card megillah-issue-card mt-6 px-4 pb-4 sm:px-6 sm:pb-6" style={cardStyle}>
          <IssueCornerLabel issue={issue} date={coverDate} />
          <IssueCardBody
            issue={issue}
            sections={sections}
            showContents
            onOpenPiece={(page) => {
              setPageNote(page);
              const url = new URL(window.location.href);
              url.searchParams.set("page", String(page));
              window.history.replaceState(null, "", url.pathname + url.search + url.hash);
              window.dispatchEvent(new CustomEvent("megillah-goto", { detail: page }));
            }}
            cover={
              <IssueCover
                megillah={{ issue, releaseDate: coverDate, thumbnailUrl } as React.ComponentProps<typeof IssueCover>["megillah"]}
                hideCaption
              />
            }
          />
          {visibleArticles.length === 0 && sections.length === 0 && (
            <p className="mt-4 text-black/70">Article records appear here after this issue is ingested.</p>
          )}
        </div>
        {session?.isAdmin && visibleArticles.length > 0 && (
          <details className="mt-6 font-sans text-sm">
            <summary className="cursor-pointer text-muted-foreground">Edit articles (admin)</summary>
            <ol className="mt-3 divide-y divide-border border-y border-border">
              {visibleArticles.map((article) => (
                <li key={article.id} className="py-3">
                  <p className="font-serif text-lg">{article.title}</p>
                  <ArticleEditor article={article} issue={issue} onSaved={() => router.refresh()} save={authFetch} />
                </li>
              ))}
            </ol>
          </details>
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
