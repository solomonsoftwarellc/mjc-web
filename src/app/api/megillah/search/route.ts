import { loadBundledBlurbs, loadSearchBundle } from "~/lib/megillah-data";
import { loadLiveCatalog } from "~/lib/megillah-live";
import { applyArticleEdit, searchArticles, type ArticleEdit } from "~/lib/megillah-text";
import { formatIssueDate } from "~/lib/megillah-public";
import { firestoreQuery } from "~/lib/firestore-rest";
import { listMegillahMeta } from "~/lib/megillahs";
import type { Article } from "~/lib/megillah-public";

export const dynamic = "force-dynamic";

let editsAt = 0;
let editsCache: { id: string; data: Record<string, unknown> }[] = [];
let metaAt = 0;
let metaDates = new Map<number, Date | null>();

function warmEdits() {
  if (editsAt !== 0 && Date.now() - editsAt < 60_000) return;
  const started = Date.now();
  editsAt = started;
  void firestoreQuery({ collectionId: "megillahArticleEdits" })
    .then((rows) => {
      editsCache = rows;
    })
    .catch(() => {
      editsAt = 0;
    });
}

function warmDates() {
  if (metaAt !== 0 && Date.now() - metaAt < 10 * 60_000) return;
  const started = Date.now();
  metaAt = started;
  void listMegillahMeta()
    .then((meta) => {
      metaDates = new Map(meta.map((item) => [item.issue, item.releaseDate]));
    })
    .catch(() => {
      metaAt = 0;
    });
}

function articlesWithEdits(articles: Article[]): Article[] {
  if (editsCache.length === 0) return articles;
  const byId = new Map(editsCache.map((edit) => [edit.id, edit.data]));
  return articles.map((article) => {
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
  warmEdits();
  warmDates();
  const url = new URL(request.url);
  const bundle = loadSearchBundle();
  const blurbs = loadBundledBlurbs();
  const year = Number(url.searchParams.get("year"));
  const offset = Number(url.searchParams.get("offset"));
  const articles = articlesWithEdits(bundle.articles).map((article) => {
    const dated = metaDates.get(article.issue);
    if (article.issueDate != null || !dated) return article;
    return { ...article, issueDate: dated.toISOString() };
  });
  const requested = url.searchParams.get("sort");
  const sort = requested === "newest" || requested === "oldest" ? requested : "relevance";
  const result = searchArticles(articles, {
    q: url.searchParams.get("q") ?? "",
    tag: url.searchParams.get("tag") ?? "",
    decade: url.searchParams.get("decade") ?? "",
    year: Number.isFinite(year) && year > 1800 ? year : undefined,
    author: url.searchParams.get("author") ?? "",
    sort,
    limit: 24,
    offset: Number.isFinite(offset) && offset > 0 ? offset : 0,
    people: bundle.people.length > 0 ? bundle.people : undefined,
  });
  for (const group of result.groups) {
    const dated = metaDates.get(group.issue);
    if (dated) {
      group.dateLabel = formatIssueDate(dated);
      group.year = dated.getUTCFullYear();
      group.decade = `${Math.floor(dated.getUTCFullYear() / 10) * 10}s`;
      continue;
    }
    const blurbDate = blurbs.find((item) => item.issue === group.issue)?.date;
    if (blurbDate) group.dateLabel = blurbDate;
  }
  const topicsById = new Map((await loadLiveCatalog()).map((row) => [row.article_id, row.topics.split(";").filter(Boolean)]));
  for (const group of result.groups) {
    for (const item of group.items) item.topics = topicsById.get(item.articleId) ?? [];
  }
  return Response.json(
    { ...result, popular: bundle.popular },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=86400" } },
  );
}
