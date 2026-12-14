import { readFileSync } from "node:fs";
import path from "node:path";
import type { CatalogArticle } from "../src/lib/megillah-catalog";
import { firestoreCommit, firestoreDelete, firestoreQuery } from "../src/lib/firestore-rest";

const root = process.cwd();
const catalog = JSON.parse(readFileSync(path.join(root, "data", "megillah-articles.json"), "utf8")) as { articles: CatalogArticle[] };
const accents = JSON.parse(readFileSync(path.join(root, "data", "megillah-accents.json"), "utf8")) as Record<string, string>;
const wanted = new Map(catalog.articles.map((article) => [article.article_id, article]));
const live = await firestoreQuery({ collectionId: "megillahArticles", limit: 3000 });
const stale = live.filter((row) => !wanted.has(row.id));
console.log("live", live.length, "keep", wanted.size, "delete", stale.length);
for (let i = 0; i < stale.length; i += 20) {
  await Promise.all(stale.slice(i, i + 20).map((row) => firestoreDelete("megillahArticles", row.id)));
  if (i % 200 === 0) console.log("deleted", Math.min(i + 20, stale.length));
}
const writes = [...wanted.values()].map((article) => ({
  collectionId: "megillahArticles",
  id: article.article_id,
  data: {
    issue: article.issue,
    date: article.date ?? "",
    pageStart: article.page_start,
    pageEnd: article.page_end,
    title: article.title,
    authors: article.authors,
    contributorSlugs: article.contributor_slugs,
    topics: article.topics.split(";").filter(Boolean),
    section: article.section,
    summary: article.summary,
    confidence: article.confidence,
    reviewed: false,
    editedBy: "",
    editedAt: "",
  },
}));
for (let i = 0; i < writes.length; i += 400) {
  await firestoreCommit(writes.slice(i, i + 400));
  console.log("wrote", Math.min(i + 400, writes.length));
}
const megillahs = await firestoreQuery({ collectionId: "megillahs", limit: 300 });
const accentWrites = megillahs
  .map((row) => {
    const issue = Number(row.data.issue ?? row.id);
    const color = accents[String(issue)];
    if (!color) return null;
    return { collectionId: "megillahs", id: row.id, data: { accentColor: color }, mask: ["accentColor"] };
  })
  .filter((row): row is { collectionId: string; id: string; data: { accentColor: string }; mask: string[] } => row != null);
for (let i = 0; i < accentWrites.length; i += 400) await firestoreCommit(accentWrites.slice(i, i + 400));
console.log("accents", accentWrites.length);
