import { readFileSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import path from "node:path";
import type { CatalogArticle } from "../src/lib/megillah-catalog";
import { contributorSlug } from "../src/lib/megillah-contributors";
import { slugify } from "../src/lib/megillah-text";

type Spec = {
  fix: { id: string; title: string; authors?: string; section?: string }[];
  drop: string[];
  add: { issue: number; page: number; title: string; authors?: string; section: string }[];
};

const root = process.cwd();
const specPath = process.argv[2] ?? "/workspace/megillah-preview/titlefix/spec.json";
const origPath = "/workspace/megillah-preview/titlefix/articles.orig.json";
const catalogPath = path.join(root, "data", "megillah-articles.json");
if (!existsSync(origPath)) copyFileSync(catalogPath, origPath);
const orig = JSON.parse(readFileSync(origPath, "utf8")) as { generatedAt: string; articles: CatalogArticle[] };
const spec = JSON.parse(readFileSync(specPath, "utf8")) as Spec;
const byId = new Map(orig.articles.map((a) => [a.article_id, a]));

const knownSlug = new Map<string, string>();
for (const a of orig.articles) {
  const names = a.authors.split(/\s*(?:;|&)\s*/).filter(Boolean);
  const slugs = a.contributor_slugs.split(";").filter(Boolean);
  if (names.length === 1 && slugs.length === 1 && !knownSlug.has(names[0]!.toLowerCase())) knownSlug.set(names[0]!.toLowerCase(), slugs[0]!);
}

function slugsFor(authors: string): string {
  return authors
    .split(/\s*(?:;|&)\s*/)
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => knownSlug.get(name.toLowerCase()) ?? contributorSlug(name.replace(/^(dr\.?|rabbi|mr\.?|mrs\.?|ms\.?)\s+/i, "")))
    .join(";");
}

const errors: string[] = [];
const fix = spec.fix.map((item) => {
  const current = byId.get(item.id);
  if (!current) { errors.push("missing fix id " + item.id); return null; }
  const out: Record<string, string> = { id: item.id, from: current.title, title: item.title };
  if (item.authors !== undefined) { out.authors = item.authors; out.contributor_slugs = item.authors ? slugsFor(item.authors) : ""; }
  if (item.section) out.section = item.section;
  return out;
}).filter(Boolean);
const drop = spec.drop.map((id) => {
  const current = byId.get(id);
  if (!current) { errors.push("missing drop id " + id); return null; }
  return { id, from: current.title };
}).filter(Boolean);
const usedIds = new Set(orig.articles.map((a) => a.article_id));
const add = spec.add.map((item) => {
  const sibling = orig.articles.find((a) => a.issue === item.issue);
  let id = (item.issue + "-p" + item.page + "-" + slugify(item.title)).slice(0, 60);
  while (usedIds.has(id)) id = id + "-x";
  usedIds.add(id);
  const authors = item.authors ?? "";
  const article: CatalogArticle = {
    article_id: id,
    issue: item.issue,
    date: sibling?.date ?? null,
    page_start: item.page,
    page_end: item.page,
    title: item.title,
    authors,
    contributor_slugs: authors ? slugsFor(authors) : "",
    topics: "",
    section: item.section,
    summary: "",
    confidence: "high",
  };
  return article;
});
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
const fixes = { fix, drop, add };
writeFileSync(path.join(root, "data", "megillah-title-fixes.json"), JSON.stringify(fixes, null, 2) + "\n");

// Bake the same fixes into the bundled catalog (the Firestore fallback and static pages).
const fixById = new Map(fix.map((f) => [f!.id, f!]));
const dropIds = new Set(drop.map((d) => d!.id));
const articles: CatalogArticle[] = [];
for (const a of orig.articles) {
  if (dropIds.has(a.article_id)) continue;
  const f = fixById.get(a.article_id);
  articles.push(f ? { ...a, title: f.title, authors: f.authors ?? a.authors, contributor_slugs: f.contributor_slugs ?? a.contributor_slugs, section: f.section ?? a.section } : a);
}
articles.push(...add);
articles.sort((a, b) => a.issue - b.issue || a.page_start - b.page_start);
writeFileSync(catalogPath, JSON.stringify({ ...orig, articles }, null, 2) + "\n");
console.log("fix", fix.length, "drop", drop.length, "add", add.length, "total", articles.length);
