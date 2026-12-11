import { loadArticles, loadBundledBlurbs } from "~/lib/megillah-data";
import { applyArticleEdit, popularPeople, searchArticles, type ArticleEdit } from "~/lib/megillah-text";
import { formatIssueDate } from "~/lib/megillah-public";
import { firestoreQuery } from "~/lib/firestore-rest";
import { listMegillahMeta } from "~/lib/megillahs";
import type { Article } from "~/lib/megillah-public";

export const dynamic = "force-dynamic";

async function articlesWithEdits(): Promise<Article[]> {
  const edits = await firestoreQuery({ collectionId: "megillahArticleEdits" }).catch(() => []);
  const byId = new Map(edits.map((edit) => [edit.id, edit.data]));
  return loadArticles().map((article) => {
    const edit = byId.get(article.id);
    if (!edit) return article;
    const next: ArticleEdit = {
      title: typeof edit.title === "string" ? edit.title : undefined,
      authors: stringList(edit.authors),
      tags: stringList(edit.tags),
      people: stringList(edit.people),
    };
    return applyArticleEdit(article, next);
  });
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : undefined;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const [edited, meta] = await Promise.all([articlesWithEdits(), listMegillahMeta()]);
  const dates = new Map(meta.map((item) => [item.issue, item.releaseDate]));
  const blurbs = loadBundledBlurbs();
  const year = Number(url.searchParams.get("year"));
  const offset = Number(url.searchParams.get("offset"));
  const articles = edited.map((article) => {
    const dated = dates.get(article.issue);
    if (article.issueDate != null || !dated) return article;
    return { ...article, issueDate: dated.toISOString() };
  });
  const result = searchArticles(articles, {
    q: url.searchParams.get("q") ?? "",
    tag: url.searchParams.get("tag") ?? "",
    decade: url.searchParams.get("decade") ?? "",
    year: Number.isFinite(year) && year > 1800 ? year : undefined,
    author: url.searchParams.get("author") ?? "",
    limit: 24,
    offset: Number.isFinite(offset) && offset > 0 ? offset : 0,
  });
  for (const group of result.groups) {
    const dated = dates.get(group.issue);
    if (dated) {
      group.dateLabel = formatIssueDate(dated);
      group.year = dated.getUTCFullYear();
      group.decade = `${Math.floor(dated.getUTCFullYear() / 10) * 10}s`;
      continue;
    }
    const blurbDate = blurbs.find((item) => item.issue === group.issue)?.date;
    if (blurbDate) group.dateLabel = blurbDate;
  }
  return Response.json({ ...result, popular: popularPeople(articles) });
}
