"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import { useEffect } from "react";
import { auth } from "firebaseConfig";
import { Button } from "~/components/ui/button";
import { pageImageUrl, formatIssueDate } from "~/lib/megillah-public";
import type { LiveArticle } from "~/lib/megillah-live";
import type { TopicDef } from "~/lib/megillah-catalog";
import { SECTIONS } from "~/lib/megillah-sections";
import { toCsv } from "~/lib/megillah-catalog";

const PAGE_SIZE = 40;

async function save(user: User, payload: unknown) {
  const headers = new Headers({ Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" });
  const response = await fetch("/api/megillah/catalog", { method: "POST", headers, body: JSON.stringify(payload) });
  const result = (await response.json()) as { error?: string };
  if (!response.ok) throw new Error(result.error ?? "Save failed");
}

export default function ArticlesTable({
  initialArticles,
  topics,
}: {
  initialArticles: LiveArticle[];
  topics: TopicDef[];
}) {
  const [articles, setArticles] = useState(initialArticles);
  const [user, setUser] = useState<User | null>(null);
  const [q, setQ] = useState("");
  const [issue, setIssue] = useState("");
  const [decade, setDecade] = useState("all");
  const [topic, setTopic] = useState("all");
  const [author, setAuthor] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [sort, setSort] = useState<"issue" | "title" | "confidence">("issue");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<LiveArticle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bulkTopic, setBulkTopic] = useState(topics[0]?.slug ?? "");

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const rows = articles.filter((article) => {
      if (issue && String(article.issue) !== issue) return false;
      if (decade !== "all") {
        const year = article.date ? new Date(article.date).getUTCFullYear() : NaN;
        if (!Number.isFinite(year) || `${Math.floor(year / 10) * 10}s` !== decade) return false;
      }
      if (topic !== "all" && !article.topics.split(";").includes(topic)) return false;
      if (author && !article.authors.toLowerCase().includes(author.trim().toLowerCase())) return false;
      if (lowOnly && article.confidence !== "low" && article.reviewed) return false;
      if (lowOnly && article.confidence !== "low") return false;
      if (query && !`${article.title} ${article.summary} ${article.authors}`.toLowerCase().includes(query)) return false;
      return true;
    });
    rows.sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title);
      if (sort === "confidence") return a.confidence.localeCompare(b.confidence) || a.issue - b.issue;
      return a.issue - b.issue || a.page_start - b.page_start;
    });
    return rows;
  }, [articles, q, issue, decade, topic, author, lowOnly, sort]);

  const slice = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  async function patch(ids: string[], body: Record<string, unknown>, local: (article: LiveArticle) => LiveArticle) {
    if (!user) return;
    setError(null);
    setArticles((current) => current.map((article) => (ids.includes(article.article_id) ? local(article) : article)));
    try {
      await save(user, { ids, ...body });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Save failed");
    }
  }

  function exportCsv() {
    const csv = toCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "megillah-articles.csv";
    link.click();
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-4xl">Articles</h1>
          <p className="mt-1 font-sans text-sm text-muted-foreground">{filtered.length} shown · {articles.length} in the catalog</p>
        </div>
        <Button variant="outline" onClick={exportCsv}>Export CSV</Button>
      </div>
      <div className="mt-4 grid gap-2 font-sans text-sm sm:grid-cols-6">
        <input value={q} onChange={(event) => { setPage(0); setQ(event.target.value); }} placeholder="Search" aria-label="Search articles" className="h-10 rounded-md border px-2 sm:col-span-2" />
        <input value={issue} onChange={(event) => { setPage(0); setIssue(event.target.value.replace(/\D/g, "")); }} placeholder="Issue" aria-label="Issue" className="h-10 rounded-md border px-2" />
        <select value={decade} onChange={(event) => { setPage(0); setDecade(event.target.value); }} aria-label="Decade" className="h-10 rounded-md border px-2">
          <option value="all">All decades</option>
          {["2020s", "2010s", "2000s", "1990s", "1980s"].map((item) => <option key={item}>{item}</option>)}
        </select>
        <select value={topic} onChange={(event) => { setPage(0); setTopic(event.target.value); }} aria-label="Topic" className="h-10 rounded-md border px-2">
          <option value="all">All topics</option>
          {topics.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
        </select>
        <input value={author} onChange={(event) => { setPage(0); setAuthor(event.target.value); }} placeholder="Author" aria-label="Author" className="h-10 rounded-md border px-2" />
      </div>
      <label className="mt-2 flex items-center gap-2 font-sans text-sm">
        <input type="checkbox" checked={lowOnly} onChange={(event) => { setPage(0); setLowOnly(event.target.checked); }} />
        Low confidence only
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-2 font-sans text-sm">
        <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} aria-label="Sort" className="h-9 rounded-md border px-2">
          <option value="issue">Issue / page</option>
          <option value="title">Title</option>
          <option value="confidence">Confidence</option>
        </select>
        <select value={bulkTopic} onChange={(event) => setBulkTopic(event.target.value)} aria-label="Bulk topic" className="h-9 rounded-md border px-2">
          {topics.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
        </select>
        <Button variant="outline" disabled={selected.size === 0} onClick={() => void patch([...selected], { addTopic: bulkTopic }, (article) => ({ ...article, topics: article.topics.includes(bulkTopic) ? article.topics : [article.topics, bulkTopic].filter(Boolean).slice(0, 3).join(";") }))}>Assign topic</Button>
        <Button variant="outline" disabled={selected.size === 0} onClick={() => void patch([...selected], { removeTopic: bulkTopic }, (article) => ({ ...article, topics: article.topics.split(";").filter((item) => item !== bulkTopic).join(";") }))}>Remove topic</Button>
        <Button variant="outline" disabled={selected.size === 0} onClick={() => void patch([...selected], { reviewed: true }, (article) => ({ ...article, reviewed: true, confidence: "high" }))}>Mark reviewed</Button>
        <span className="text-muted-foreground">{selected.size} selected</span>
      </div>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      <div className="mt-4 overflow-x-auto rounded-md border">
        <table className="w-full min-w-[920px] border-collapse font-sans text-sm">
          <thead className="bg-secondary text-left">
            <tr>
              <th className="p-2" />
              <th className="p-2">Issue</th>
              <th className="p-2">Date</th>
              <th className="p-2">Pages</th>
              <th className="p-2">Title</th>
              <th className="p-2">Author</th>
              <th className="p-2">Topics</th>
              <th className="p-2">Confidence</th>
            </tr>
          </thead>
          <tbody>
            {slice.map((article) => (
              <tr key={article.article_id} className="border-t align-top">
                <td className="p-2">
                  <input type="checkbox" checked={selected.has(article.article_id)} onChange={(event) => {
                    setSelected((current) => {
                      const next = new Set(current);
                      if (event.target.checked) next.add(article.article_id);
                      else next.delete(article.article_id);
                      return next;
                    });
                  }} aria-label={`Select ${article.title}`} />
                </td>
                <td className="p-2">{article.issue}</td>
                <td className="p-2 whitespace-nowrap">{formatIssueDate(article.date)}</td>
                <td className="p-2">{article.page_start}–{article.page_end}</td>
                <td className="p-2">
                  <button type="button" className="text-left font-serif text-base hover:text-brand" onClick={() => setOpen(article)}>{article.title}</button>
                </td>
                <td className="p-2">{article.authors}</td>
                <td className="p-2">{article.topics.replace(/;/g, ", ")}</td>
                <td className="p-2">{article.reviewed ? "reviewed" : article.confidence}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center gap-3 font-sans text-sm">
        <Button variant="outline" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous</Button>
        <span>Page {page + 1} of {Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))}</span>
        <Button variant="outline" disabled={(page + 1) * PAGE_SIZE >= filtered.length} onClick={() => setPage((value) => value + 1)}>Next</Button>
      </div>
      {open && (
        <ArticleDrawer
          article={open}
          topics={topics}
          onClose={() => setOpen(null)}
          onSave={(next) => {
            setOpen({ ...open, ...next });
            void patch([open.article_id], { patch: next }, (article) => (article.article_id === open.article_id ? { ...article, ...next } : article));
          }}
        />
      )}
    </div>
  );
}

function ArticleDrawer({
  article,
  topics,
  onClose,
  onSave,
}: {
  article: LiveArticle;
  topics: TopicDef[];
  onClose: () => void;
  onSave: (patch: Partial<LiveArticle>) => void;
}) {
  const [title, setTitle] = useState(article.title);
  const [authors, setAuthors] = useState(article.authors);
  const [summary, setSummary] = useState(article.summary);
  const [pageStart, setPageStart] = useState(String(article.page_start));
  const [pageEnd, setPageEnd] = useState(String(article.page_end));
  const [chosen, setChosen] = useState(article.topics.split(";").filter(Boolean));
  const [section, setSection] = useState(article.section || "community-updates");
  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-full max-w-md overflow-y-auto border-l bg-background p-6 shadow-xl">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl">Edit article</h2>
        <button type="button" onClick={onClose} className="font-sans text-sm">Close</button>
      </div>
      {/* Page JPEG already rendered at ingest. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={pageImageUrl(article.issue, article.page_start)} alt="" className="mt-4 aspect-[3/4] w-40 object-cover object-top" />
      <Link href={`/megillah/${article.issue}?page=${article.page_start}`} className="mt-2 inline-block font-sans text-sm text-brand">Open in the reader</Link>
      <label className="mt-4 block font-sans text-sm">Title
        <input value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 h-10 w-full rounded-md border px-2" />
      </label>
      <label className="mt-3 block font-sans text-sm">Authors
        <input value={authors} onChange={(event) => setAuthors(event.target.value)} className="mt-1 h-10 w-full rounded-md border px-2" />
      </label>
      {article.contributor_slugs && (
        <Link href={`/megillah/contributors/${article.contributor_slugs}`} className="mt-1 inline-block font-sans text-xs text-brand">Contributor profile</Link>
      )}
      <fieldset className="mt-3">
        <legend className="font-sans text-sm">Topics</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {topics.map((item) => (
            <label key={item.slug} className="flex items-center gap-1 font-sans text-xs">
              <input
                type="checkbox"
                checked={chosen.includes(item.slug)}
                onChange={(event) => {
                  setChosen((current) => {
                    if (event.target.checked) return [...current, item.slug].slice(0, 3);
                    return current.filter((slug) => slug !== item.slug);
                  });
                }}
              />
              {item.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-3 block font-sans text-sm">Section
        <select value={section} onChange={(event) => setSection(event.target.value)} className="mt-1 h-10 w-full rounded-md border px-2">
          {SECTIONS.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
        </select>
      </label>
      <label className="mt-3 block font-sans text-sm">Summary
        <textarea value={summary} onChange={(event) => setSummary(event.target.value)} rows={4} className="mt-1 w-full rounded-md border px-2 py-1" />
      </label>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="font-sans text-sm">Page start
          <input value={pageStart} onChange={(event) => setPageStart(event.target.value.replace(/\D/g, ""))} className="mt-1 h-10 w-full rounded-md border px-2" />
        </label>
        <label className="font-sans text-sm">Page end
          <input value={pageEnd} onChange={(event) => setPageEnd(event.target.value.replace(/\D/g, ""))} className="mt-1 h-10 w-full rounded-md border px-2" />
        </label>
      </div>
      <Button className="mt-4" onClick={() => onSave({
        title,
        authors,
        summary,
        topics: chosen.join(";"),
        section,
        page_start: Number(pageStart) || article.page_start,
        page_end: Number(pageEnd) || article.page_end,
      })}>Save</Button>
      {article.editedAt && <p className="mt-3 font-sans text-xs text-muted-foreground">Last edit {article.editedAt} {article.editedBy}</p>}
    </aside>
  );
}
