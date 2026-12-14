import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { toCsv, type CatalogArticle } from "../src/lib/megillah-catalog";
import { canonicalName, contributorSlug, contributorsFromCatalog } from "../src/lib/megillah-contributors";
import { loadAuthorAliases } from "../src/lib/megillah-data";
import type { IssueIndex } from "../src/lib/megillah-public";
import { acceptByline, clipByline, extractByline, goodTitle, headingFromText } from "../src/lib/megillah-text";
import { firestoreCommit, firestoreQuery } from "../src/lib/firestore-rest";

const root = process.cwd();
const catalogPath = path.join(root, "data", "megillah-articles.json");
const catalog = JSON.parse(await readFile(catalogPath, "utf8")) as { generatedAt?: string; articles: CatalogArticle[] };
const beforeAuthors = new Map(catalog.articles.map((article) => [article.article_id, article.authors]));
const merges = loadAuthorAliases();
const beforePeople = new Set(
  contributorsFromCatalog(catalog.articles, merges).map((person) => person.name),
);

const dir = path.join(root, "data", "megillah-index");
const files = (await readdir(dir)).filter((file) => file.endsWith(".json"));
const indexed = new Map<string, { title: string; text: string }>();
const surnameCounts = new Map<string, number>();
for (const file of files) {
  let record: IssueIndex;
  try {
    record = JSON.parse(await readFile(path.join(dir, file), "utf8")) as IssueIndex;
  } catch {
    continue;
  }
  for (const article of record.articles) {
    indexed.set(article.id, { title: article.title, text: article.text });
    for (const line of article.text.split("\n").slice(0, 16)) {
      const left = line.replace(/\s{2,}.*$/, "").replace(/\s+/g, " ").trim();
      if (!/^(?:by|written by)\b/i.test(left)) continue;
      const name = clipByline(left, undefined);
      const last = name?.split(/\s+/).at(-1)?.toLowerCase();
      if (name && last && acceptByline(name, true)) surnameCounts.set(last, (surnameCounts.get(last) ?? 0) + 1);
    }
  }
}
const surnames = new Set([...surnameCounts.entries()].filter(([, count]) => count >= 2).map(([name]) => name));

let replacedPage = 0;
let keptPage = 0;
const removed = new Set<string>();
const added = new Set<string>();
for (const article of catalog.articles) {
  const source = indexed.get(article.article_id);
  if (/^page\s+\d+$/i.test(article.title)) {
    const heading = source ? headingFromText(source.text) : null;
    if (heading && goodTitle(heading)) {
      article.title = heading;
      replacedPage += 1;
    } else {
      keptPage += 1;
    }
  }
  const parsed = source ? extractByline(source.title || article.title, source.text, surnames) : null;
  const previous = article.authors;
  const next = parsed ?? (acceptByline(previous, true, surnames) ? previous : "");
  article.authors = next;
  article.contributor_slugs = next ? contributorSlug(canonicalName(next, merges)) : "";
  if (previous && previous !== next) removed.add(previous);
  if (next && next !== previous) added.add(next);
}

catalog.articles.sort((a, b) => a.issue - b.issue || a.page_start - b.page_start);
await writeFile(catalogPath, JSON.stringify({ generatedAt: new Date().toISOString(), articles: catalog.articles }, null, 2));
await writeFile(path.join(root, "data", "megillah-articles.csv"), toCsv(catalog.articles));
const people = contributorsFromCatalog(catalog.articles, merges);
await writeFile(
  path.join(root, "data", "megillah-contributors.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), contributors: people }),
);

const afterPeople = new Set(people.map((person) => person.name));
const pageTitles = catalog.articles.filter((article) => /^page\s+\d+$/i.test(article.title)).length;
console.log("articles", catalog.articles.length, "with byline", catalog.articles.filter((article) => article.authors).length);
console.log("contributors", beforePeople.size, "->", afterPeople.size);
console.log("page titles replaced", replacedPage, "still Page N", pageTitles, "kept as Page N", keptPage);
console.log("REMOVED", [...removed].sort().join(" | "));
console.log("ADDED", [...added].filter((name) => !beforeAuthorsHas(beforeAuthors, name)).sort().join(" | "));
console.log("PEOPLE GONE", [...beforePeople].filter((name) => !afterPeople.has(name)).sort().join(" | "));
console.log("PEOPLE NEW", [...afterPeople].filter((name) => !beforePeople.has(name)).sort().join(" | "));
console.log("LEV", people.filter((person) => /levian/i.test(person.name)).map((person) => `${person.name} [${person.aliases.join(", ")}] ${person.count}`).join(" || "));

function beforeAuthorsHas(authors: Map<string, string>, name: string) {
  for (const value of authors.values()) if (value === name) return true;
  return false;
}

const live = await firestoreQuery({ collectionId: "megillahArticles", limit: 3000 }).catch((error: unknown) => {
  console.log("firestore read failed", error instanceof Error ? error.message : error);
  return [];
});
if (live.length > 0) {
  const byId = new Map(catalog.articles.map((article) => [article.article_id, article]));
  const writes: { collectionId: string; id: string; data: Record<string, unknown>; mask: string[] }[] = [];
  let titleWrites = 0;
  for (const row of live) {
    const article = byId.get(row.id);
    if (!article) continue;
    const authors = typeof row.data.authors === "string" ? row.data.authors : "";
    const slug = typeof row.data.contributorSlugs === "string" ? row.data.contributorSlugs : "";
    const title = typeof row.data.title === "string" ? row.data.title : "";
    if (authors !== article.authors || slug !== article.contributor_slugs) {
      writes.push({
        collectionId: "megillahArticles",
        id: row.id,
        data: { authors: article.authors, contributorSlugs: article.contributor_slugs },
        mask: ["authors", "contributorSlugs"],
      });
    }
    if (/^page\s+\d+$/i.test(title) && article.title && !/^page\s+\d+$/i.test(article.title)) {
      writes.push({ collectionId: "megillahArticles", id: row.id, data: { title: article.title }, mask: ["title"] });
      titleWrites += 1;
    }
  }
  for (const merge of loadAuthorAliases()) {
    for (const alias of merge.aliases) {
      writes.push({
        collectionId: "authorAliases",
        id: contributorSlug(alias),
        data: { alias, canonical: merge.canonical, updatedBy: "catalog-refresh", updatedAt: new Date().toISOString() },
        mask: ["alias", "canonical", "updatedBy", "updatedAt"],
      });
    }
  }
  for (let i = 0; i < writes.length; i += 400) {
    await firestoreCommit(writes.slice(i, i + 400));
    console.log("committed", Math.min(i + 400, writes.length), "of", writes.length);
  }
  console.log("firestore author patches", writes.length - 1, "page titles still needing a heading", titleWrites, "live docs", live.length);
}
