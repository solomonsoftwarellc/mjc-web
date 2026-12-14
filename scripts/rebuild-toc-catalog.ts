import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { toCsv, type CatalogArticle } from "../src/lib/megillah-catalog";
import { canonicalName, contributorSlug } from "../src/lib/megillah-contributors";
import { classifySection, isJunkTitle } from "../src/lib/megillah-sections";
import { clipByline, fold, slugify } from "../src/lib/megillah-text";
import { loadAuthorAliases } from "../src/lib/megillah-data";
import type { IssueIndex } from "../src/lib/megillah-public";

type Entry = { title: string; author: string; printed: number };

const apply = process.argv.includes("--apply");
const root = process.cwd();
const merges = loadAuthorAliases();

function clean(value: string) {
  return value.replace(/[.\u2026\u00b7]+$/g, "").replace(/\s+/g, " ").trim();
}

function readable(title: string) {
  if (isJunkTitle(title) || title.length < 4 || title.length > 110) return false;
  if (/editor-in-chief|managing editor|copy editor|associate editor|editors emeritus|digital publishing|photo content|web developer|our sponsors|sponsored by/i.test(title)) return false;
  if (/[|@<>_]/.test(title) || /www\.|\$\d|call now|\d{3}-\d{4}/i.test(title)) return false;
  const words = title.split(/\s+/).filter(Boolean);
  if (words.length > 16) return false;
  if (words.length === 1 && !/^(editorial|photos?|humor|trivia)$/i.test(title)) return false;
  const prose = title.split(/\s+/).filter((word) => !/^[A-Z]{2,5}$/.test(word)).join("");
  const letters = (prose || title).replace(/[^A-Za-z]/g, "");
  if (letters.length < 4) return false;
  const vowels = letters.match(/[aeiou]/gi)?.length ?? 0;
  if (vowels / letters.length < 0.3) return false;
  return true;
}

function parseContents(text: string): Entry[] {
  const entries: Entry[] = [];
  let pending = "";
  const lines = text.split("\n");
  for (const raw of lines) {
    const line = raw.replace(/\t/g, "  ").trim();
    if (!line || /^[_\s.]+$/.test(line)) continue;
    if (/^(table of contents|megillah staff|is published|managing editors|editor-in-chief|associate editors|contributing writers|p\.?\s*o\.?\s*box|phone:)/i.test(line)) {
      pending = "";
      continue;
    }
    const dotted = /^(.{5,}?)(?:[.\u2026]\s*){2,}(\d{1,3})\s*$/.exec(line);
    if (dotted) {
      const title = clean([pending, dotted[1]].filter(Boolean).join(" "));
      pending = "";
      if (readable(title)) entries.push({ title, author: "", printed: Number(dotted[2]) });
      continue;
    }
    const parts = line.split(/\s{2,}/).map((part) => part.trim()).filter(Boolean);
    const page = Number(parts[parts.length - 1]);
    if (parts.length >= 2 && Number.isInteger(page) && page >= 1 && page <= 120) {
      const maybeAuthor = parts.length >= 3 ? parts[parts.length - 2] ?? "" : "";
      const titleParts = parts.slice(0, parts.length - (maybeAuthor && maybeAuthor !== String(page) ? 2 : 1));
      const title = clean([pending, ...titleParts].filter(Boolean).join(" "));
      pending = "";
      const author = maybeAuthor === "-" || /^\d+$/.test(maybeAuthor) ? "" : maybeAuthor;
      if (readable(title)) entries.push({ title, author, printed: page });
      continue;
    }
    if (entries.length > 0 && line.length >= 4 && line.length < 24 && /^[A-Za-z][\w'’?-]*(?:\s+[A-Za-z][\w'’?-]*){0,2}\??$/.test(line)) {
      const previous = entries[entries.length - 1];
      if (previous && !/editor|staff|committee/i.test(line)) previous.title = clean(`${previous.title} ${line}`);
      continue;
    }
    if (/^(st|nd|rd|th)$/i.test(line)) continue;
    if (line.length < 90 && line.length >= 8 && !/\d{3}-\d{4}/.test(line)) pending = clean(pending ? `${pending} ${line}` : line);
    else pending = "";
    if (pending.length > 140) pending = "";
  }
  return entries;
}

function properHeading(title: string) {
  const small = new Set("a an the of and in to for on our your how what why from with or its".split(" "));
  return title.replace(/[?:.,“”"]/g, "").split(/\s+/).every((word, index) => {
    const plain = word.replace(/[^A-Za-z'’]/g, "");
    if (!plain) return false;
    if (index > 0 && small.has(plain.toLowerCase())) return true;
    if (/^(MYC|UMJCA|FAQ|USA|IDF|NYC|SBM)$/.test(plain)) return true;
    return /^[A-Z][a-z'’-]{1,16}$/.test(plain);
  });
}

function headings(pages: { page: number; text: string }[]): Entry[] {
  const entries: Entry[] = [];
  const seen = new Set<string>();
  for (const page of pages) {
    if (page.page === 1) continue;
    const lines = page.text
      .split("\n")
      .slice(0, 8)
      .map((line) => line.replace(/\s{2,}.*$/, "").replace(/\s+/g, " ").trim())
      .filter((line) => line.length >= 8 && line.length <= 80);
    const title = lines.find((line) => readable(line) && properHeading(line) && line.split(/\s+/).length >= 2 && line.split(/\s+/).length <= 12);
    if (!title || seen.has(fold(title))) continue;
    seen.add(fold(title));
    entries.push({ title, author: "", printed: page.page });
  }
  return entries;
}

function locate(title: string, pages: { page: number; text: string }[], contentsPage: number) {
  const needle = fold(title).slice(0, 22);
  if (needle.length < 8) return null;
  for (const page of pages) {
    if (page.page === contentsPage) continue;
    if (fold(page.text.slice(0, 900)).includes(needle.slice(0, 16))) return page.page;
  }
  return null;
}

function slugsFor(author: string) {
  const names = author
    .replace(/^(submitted|co-authored|written) by\s+/i, "")
    .split(/\s+(?:&|and)\s+|,\s+/i)
    .map((name) => clipByline(name.replace(/^(?:rabbi|dr|mr|mrs|ms)\.?\s+/i, "")))
    .filter((name): name is string => Boolean(name));
  const canonical = names.map((name) => canonicalName(name, merges));
  return [...new Set(canonical.map((name) => contributorSlug(name)))].join(";");
}

const catalog: CatalogArticle[] = [];
const dir = path.join(root, "data", "megillah-index");
for (const file of readdirSync(dir).filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => Number(a) - Number(b))) {
  const issue = Number(file.replace(".json", ""));
  if (issue === 98) continue;
  const record = JSON.parse(readFileSync(path.join(dir, file), "utf8")) as IssueIndex;
  const pages = record.pages ?? [];
  const contents = pages.find((page) => /table of contents/i.test(page.text) && page.page <= 12);
  const parsed = contents ? parseContents(contents.text).filter((entry) => readable(entry.title)) : [];
  const increasing = parsed.filter((entry, index) => index === 0 || entry.printed + 1 >= (parsed[index - 1]?.printed ?? 0)).length;
  const mashed = parsed.filter((entry) => entry.title.split(/\s+/).length > 10 && /[A-Z][a-z]+\s+[A-Z][a-z]+/.test(entry.title)).length;
  const cleanToc = parsed.length >= 5 && increasing / Math.max(parsed.length, 1) >= 0.65 && mashed / parsed.length < 0.3;
  const source = cleanToc ? parsed : headings(pages).filter((entry) => /^[A-Z]/.test(entry.title));
  const located = source
    .map((entry) => ({ ...entry, found: locate(entry.title, pages, contents?.page ?? 0) }))
    .filter((entry) => entry.found != null || parsed.length >= 4);
  const offsets = located
    .filter((entry) => entry.found != null)
    .map((entry) => (entry.found ?? 0) - entry.printed)
    .filter((offset) => offset >= -1 && offset <= 6);
  const offset = offsets.sort((a, b) => a - b)[Math.floor(offsets.length / 2)] ?? 0;
  const seen = new Set<string>();
  const usedPages = new Set<number>();
  for (const entry of source) {
    entry.title = entry.title.replace(/\s+By:.*$/i, "").replace(/\s+Continued(?:\.{0,3}|\.\.\.)?$/i, "").trim();
    if (!readable(entry.title) || isJunkTitle(entry.title)) continue;
    const found = locate(entry.title, pages, contents?.page ?? 0);
    const byOffset = entry.printed + (cleanToc ? offset : 0);
    let page = found ?? byOffset;
    if (found != null && usedPages.has(found)) page = byOffset;
    if (page < 1 || page > (record.pageCount || pages.length)) continue;
    usedPages.add(page);
    const key = `${page}|${fold(entry.title)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const pageText = pages.find((item) => item.page === page)?.text ?? "";
    const section = classifySection({ title: entry.title, pageText });
    const id = `${issue}-p${page}-${slugify(entry.title)}`;
    catalog.push({
      article_id: id,
      issue,
      date: record.releaseDate ?? null,
      page_start: page,
      page_end: page,
      title: entry.title,
      authors: entry.author && entry.author !== "-" ? entry.author : "",
      contributor_slugs: entry.author ? slugsFor(entry.author) : "",
      topics: "",
      section,
      summary: "",
      confidence: found != null ? "high" : "medium",
    });
  }
}

const byPage = new Map<string, CatalogArticle[]>();
for (const article of catalog) {
  const key = `${article.issue}:${article.page_start}`;
  const list = byPage.get(key) ?? [];
  list.push(article);
  byPage.set(key, list);
}
const kept = catalog.filter((article) => {
  const siblings = byPage.get(`${article.issue}:${article.page_start}`) ?? [];
  return !siblings.some((other) => other !== article && other.title.length > article.title.length + 8 && fold(other.title).startsWith(fold(article.title)));
});
catalog.length = 0;
catalog.push(...kept);

const counts = new Map<string, number>();
for (const article of catalog) counts.set(article.section, (counts.get(article.section) ?? 0) + 1);
console.log("articles", catalog.length, "issues", new Set(catalog.map((article) => article.issue)).size);
for (const [section, count] of [...counts.entries()].sort()) console.log(section, count);
for (const issue of [107, 106, 105, 100, 97, 80, 56, 44]) {
  console.log(`\n# ${issue}`);
  for (const article of catalog.filter((item) => item.issue === issue)) {
    console.log(`  p${article.page_start} [${article.section}] ${article.title}${article.authors ? ` — ${article.authors}` : ""}`);
  }
}

if (!apply) process.exit(0);
const unique = new Map<string, CatalogArticle>();
for (const article of catalog) unique.set(article.article_id, article);
const articles = [...unique.values()].sort((a, b) => a.issue - b.issue || a.page_start - b.page_start);
writeFileSync(path.join(root, "data", "megillah-articles.json"), JSON.stringify({ generatedAt: new Date().toISOString(), articles }, null, 2));
writeFileSync(path.join(root, "data", "megillah-articles.csv"), toCsv(articles));
console.log("wrote", articles.length);
