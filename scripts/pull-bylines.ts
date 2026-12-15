import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { toCsv, type CatalogArticle } from "../src/lib/megillah-catalog";
import { canonicalName, contributorSlug } from "../src/lib/megillah-contributors";
import { loadAuthorAliases } from "../src/lib/megillah-data";
import { clipByline, isCleanByline } from "../src/lib/megillah-text";
import type { IssueIndex } from "../src/lib/megillah-public";

const ORG = /staff|committee|board|council|sisterhood|\bmyc\b|branches of bracha|fake editor|synagogue|organization|umjca|kanissa|editorial staff/i;
const merges = loadAuthorAliases();
const root = process.cwd();
const catalog = JSON.parse(readFileSync(path.join(root, "data/megillah-articles.json"), "utf8")) as { generatedAt?: string; articles: CatalogArticle[] };
const beforePeople = new Set<string>();

function wordOk(word: string): boolean {
  const letters = word.replace(/[^A-Za-z]/g, "");
  if (letters.length < 2 || letters.length > 16) return false;
  if (/[^aeiou]{4,}/i.test(letters)) return false;
  const vowels = letters.match(/[aeiou]/gi)?.length ?? 0;
  return vowels / letters.length >= 0.3;
}

function personName(part: string): string | null {
  if (ORG.test(part)) return null;
  const stripped = part.replace(/^(?:rabbi|dr|mr|mrs|ms|professor)\.?\s+/i, "").replace(/,?\s+esq\.?$/i, "").trim();
  const clipped = clipByline(stripped);
  if (!clipped || !isCleanByline(clipped)) return null;
  if (!clipped.split(/\s+/).every(wordOk)) return null;
  const first = clipped.split(" ")[0] ?? "";
  if (/^(raward|fbrfo|rafuel|coher)$/i.test(first)) return null;
  return clipped;
}

function displayPart(part: string, person: string): string {
  const honor = /^(rabbi|dr|mr|mrs|ms)\.?\s+/i.exec(part.trim());
  return honor ? `${honor[0].replace(/\s+$/, "")} ${person}` : person;
}

function fromRaw(raw: string): { display: string; people: string[] } | null {
  const parts = raw
    .split(/\s*(?:;|&|\band\b)\s*/i)
    .map((part) => part.replace(/^(?:submitted|co-authored|written|translation)\s+by\s+/i, "").trim())
    .filter((part) => part && part !== "-" && part !== "—");
  const people: string[] = [];
  const display: string[] = [];
  for (const part of parts) {
    if (ORG.test(part)) {
      display.push(part);
      continue;
    }
    const person = personName(part);
    if (!person) continue;
    people.push(canonicalName(person, merges));
    display.push(displayPart(part, person));
  }
  if (display.length === 0) return null;
  return { display: display.join(" & "), people };
}

function bylineFromPage(text: string): string | null {
  const lines = text.split("\n").slice(0, 22);
  for (const line of lines) {
    const left = line.replace(/\s{2,}.*$/, "").replace(/\s+/g, " ").trim();
    const match = /^(?:by|written by|submitted by)\b[:\s-]+(.{5,80})/i.exec(left);
    if (!match?.[1]) continue;
    const parsed = fromRaw(match[1]);
    if (parsed && parsed.people.length > 0) return parsed.display;
  }
  return null;
}

function remember(authors: string) {
  const parsed = fromRaw(authors);
  if (!parsed) return;
  for (const person of parsed.people) beforePeople.add(person);
}

for (const article of catalog.articles) {
  if (article.authors) remember(article.authors);
}
const before = beforePeople.size;

const pages = new Map<string, string>();
for (const file of readdirSync(path.join(root, "data/megillah-index"))) {
  if (!file.endsWith(".json")) continue;
  let record: IssueIndex;
  try {
    record = JSON.parse(readFileSync(path.join(root, "data/megillah-index", file), "utf8")) as IssueIndex;
  } catch {
    continue;
  }
  for (const page of record.pages ?? []) pages.set(`${record.issue}:${page.page}`, page.text);
}

let filled = 0;
for (const article of catalog.articles) {
  const existing = article.authors ? fromRaw(article.authors) : null;
  if (existing && existing.people.length + (ORG.test(article.authors) ? 1 : 0) > 0 && existing.display.length > 2) {
    article.authors = existing.display;
    article.contributor_slugs = [...new Set(existing.people.map((name) => contributorSlug(name)))].join(";");
    continue;
  }
  const text = pages.get(`${article.issue}:${article.page_start}`) ?? "";
  const found = bylineFromPage(text);
  if (!found) continue;
  const parsed = fromRaw(found);
  if (!parsed) continue;
  const knownSurnames = new Set([...beforePeople].map((name) => name.split(" ").pop() ?? ""));
  parsed.people = parsed.people
    .map((name) => (name === "Natascha Nassimi" ? "Natascha Shaer" : name))
    .filter((name) => knownSurnames.has(name.split(" ").pop() ?? ""));
  if (parsed.people.length === 0) continue;
  parsed.display = parsed.people.join(" & ");
  article.authors = parsed.display;
  article.contributor_slugs = [...new Set(parsed.people.map((name) => contributorSlug(name)))].join(";");
  filled += 1;
}

const afterPeople = new Set<string>();
for (const article of catalog.articles) {
  const parsed = article.authors ? fromRaw(article.authors) : null;
  if (!parsed) continue;
  for (const person of parsed.people) afterPeople.add(person);
}
const added = [...afterPeople].filter((name) => !beforePeople.has(name)).sort();
console.log("filled articles", filled);
console.log("people before", before, "after", afterPeople.size, "added", added.length);
for (const name of added) console.log(" +", name);

writeFileSync(path.join(root, "data/megillah-articles.json"), JSON.stringify({ ...catalog, generatedAt: new Date().toISOString() }, null, 2));
writeFileSync(path.join(root, "data/megillah-articles.csv"), toCsv(catalog.articles));
