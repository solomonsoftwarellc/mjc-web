import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import path from "path";
import type { Article, BlurbRecord, EntityKind, IssueIndex, PersonRecord } from "./megillah-public";
import { collectPeople, popularPeople, type SearchPerson } from "./megillah-text";

const INDEX_DIR = path.join(process.cwd(), "data", "megillah-index");
const BLURB_FILE = path.join(process.cwd(), "data", "megillah-blurbs.json");
const STORE_BLURBS = "/cursor/stores/bot/megillah-blurbs/blurbs.json";
const PEOPLE_FILE = path.join(process.cwd(), "data", "megillah-people.json");

type Cache<T> = { stamp: string; value: T };

let issueCache: Cache<IssueIndex[]> | null = null;
let blurbCache: Cache<BlurbRecord[]> | null = null;

function stamp(paths: string[]) {
  return paths
    .filter((file) => existsSync(file))
    .map((file) => `${file}:${statSync(file).mtimeMs}`)
    .join("|");
}

export function loadIssueIndexes(): IssueIndex[] {
  if (!existsSync(INDEX_DIR)) return [];
  const files = readdirSync(INDEX_DIR)
    .filter((file) => file.endsWith(".json"))
    .map((file) => path.join(INDEX_DIR, file));
  const key = stamp(files);
  if (issueCache && issueCache.stamp === key) return issueCache.value;
  const issues = files
    .map((file) => JSON.parse(readFileSync(file, "utf8")) as IssueIndex)
    .sort((a, b) => b.issue - a.issue);
  issueCache = { stamp: key, value: issues };
  return issues;
}

export function loadIssueIndex(issue: number): IssueIndex | null {
  return loadIssueIndexes().find((item) => item.issue === issue) ?? null;
}

export function loadArticles(): Article[] {
  return loadIssueIndexes().flatMap((issue) => issue.articles);
}

const SEARCH_FILE = path.join(process.cwd(), "data", "megillah-search.json");
let searchCache: {
  mtime: number;
  articles: Article[];
  people: SearchPerson[];
  popular: { name: string; kind: EntityKind }[];
} | null = null;

export type SearchBundle = {
  articles: Article[];
  people: SearchPerson[];
  popular: { name: string; kind: EntityKind }[];
};

/** Compact article list for search. The full issue files include every page and are slow to parse. */
export function loadSearchBundle(): SearchBundle {
  if (!existsSync(SEARCH_FILE)) {
    const articles = loadArticles();
    return { articles, people: [], popular: popularPeople(articles) };
  }
  const mtime = statSync(SEARCH_FILE).mtimeMs;
  if (searchCache && searchCache.mtime === mtime) {
    return { articles: searchCache.articles, people: searchCache.people, popular: searchCache.popular };
  }
  const parsed = JSON.parse(readFileSync(SEARCH_FILE, "utf8")) as {
    articles?: Article[];
    people?: SearchPerson[];
    popular?: { name: string; kind: EntityKind }[];
  };
  const articles = parsed.articles ?? [];
  const people = parsed.people ?? [];
  const popular = parsed.popular ?? [];
  searchCache = { mtime, articles, people, popular };
  return { articles, people, popular };
}

export function loadSearchArticles(): Article[] {
  return loadSearchBundle().articles;
}

export function loadPeople(): PersonRecord[] {
  if (existsSync(PEOPLE_FILE)) {
    try {
      const parsed = JSON.parse(readFileSync(PEOPLE_FILE, "utf8")) as {
        people?: PersonRecord[];
      };
      if (parsed.people?.length) return parsed.people;
    } catch {
      // Fall through to a live rollup of the issue files.
    }
  }
  return collectPeople(loadArticles());
}

function readBlurbFile(file: string): BlurbRecord[] {
  if (!existsSync(file)) return [];
  const parsed = JSON.parse(readFileSync(file, "utf8")) as BlurbRecord[];
  return Array.isArray(parsed) ? parsed : [];
}

/** Bundled blurbs, with the bot store overlaid when this machine has a newer copy. */
export function loadBundledBlurbs(): BlurbRecord[] {
  const files = [BLURB_FILE, STORE_BLURBS];
  const key = stamp(files);
  if (blurbCache && blurbCache.stamp === key) return blurbCache.value;
  const byIssue = new Map<number, BlurbRecord>();
  for (const record of readBlurbFile(BLURB_FILE)) {
    if (record.issue && record.blurb) byIssue.set(record.issue, record);
  }
  for (const record of readBlurbFile(STORE_BLURBS)) {
    if (record.issue && record.blurb) byIssue.set(record.issue, record);
  }
  const value = [...byIssue.values()].sort((a, b) => b.issue - a.issue);
  blurbCache = { stamp: key, value };
  return value;
}

export function blurbFor(
  issue: number,
  overrides?: Map<number, string>,
): string | null {
  if (overrides?.has(issue)) {
    const override = overrides.get(issue)?.trim() ?? "";
    return override ? override : null;
  }
  const record = loadBundledBlurbs().find((item) => item.issue === issue);
  const text = record?.blurb?.trim();
  return text ? text : null;
}
