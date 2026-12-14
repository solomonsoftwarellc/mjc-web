import { issueYear } from "./megillah-public";
import { fold, isCleanByline, looseKey, slugify } from "./megillah-text";

export type AuthorMerge = { canonical: string; aliases: string[] };

export type ContributorArticle = {
  title: string;
  issue: number;
  issueDate: string | null;
  page: number;
  snippet: string;
  topics: string[];
};

export type Contributor = {
  slug: string;
  name: string;
  /** Other spellings folded into this profile. */
  aliases: string[];
  count: number;
  firstYear: number | null;
  lastYear: number | null;
  articles: ContributorArticle[];
};

export type BylineRow = ContributorArticle & { author: string };

/**
 * One profile per person. Spelling variants merge only when the first name
 * and the surname both match. Different first names stay separate, even
 * when the surname is the same.
 */
export function canonicalName(name: string, merges: AuthorMerge[] = []): string {
  const folded = fold(name);
  for (const merge of merges) {
    if (fold(merge.canonical) === folded || merge.aliases.some((alias) => fold(alias) === folded)) return merge.canonical;
  }
  return name;
}

export function mergeAliasLists(file: AuthorMerge[], extra: { alias: string; canonical: string }[]): AuthorMerge[] {
  const map = new Map<string, AuthorMerge>();
  for (const item of file) map.set(fold(item.canonical), { canonical: item.canonical, aliases: [...item.aliases] });
  for (const item of extra) {
    if (!item.alias || !item.canonical || fold(item.alias) === fold(item.canonical)) continue;
    const key = fold(item.canonical);
    const existing = map.get(key) ?? { canonical: item.canonical, aliases: [] };
    if (!existing.aliases.some((alias) => fold(alias) === fold(item.alias))) existing.aliases.push(item.alias);
    map.set(key, existing);
  }
  return [...map.values()];
}

export function contributorsFromCatalog(
  articles: { authors: string; title: string; issue: number; date: string | null; page_start: number; summary: string; topics?: string }[],
  merges: AuthorMerge[] = [],
): Contributor[] {
  const rows: BylineRow[] = [];
  for (const article of articles) {
    if (!article.authors || !isCleanByline(article.authors)) continue;
    rows.push({
      author: article.authors,
      title: article.title,
      issue: article.issue,
      issueDate: article.date,
      page: article.page_start,
      snippet: article.summary,
      topics: (article.topics ?? "").split(";").map((topic) => topic.trim()).filter(Boolean),
    });
  }
  return groupBylines(rows, merges);
}

export function groupBylines(rows: BylineRow[], merges: AuthorMerge[] = []): Contributor[] {
  const groups = new Map<string, BylineRow[]>();
  for (const row of rows) {
    if (!isCleanByline(row.author)) continue;
    const key = personKey(canonicalName(row.author, merges));
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  const usedSlugs = new Set<string>();
  const people = [...groups.values()].map((list) => {
    const counts = new Map<string, number>();
    for (const row of list) counts.set(row.author, (counts.get(row.author) ?? 0) + 1);
    const frequent = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? list[0]!.author;
    const name = merges.find((merge) => list.some((row) => fold(canonicalName(row.author, merges)) === fold(merge.canonical)))?.canonical ?? frequent;
    const aliases = [...counts.keys()].filter((alias) => alias !== name).sort();
    const articles = dedupeArticles(list).sort((a, b) => b.issue - a.issue || b.page - a.page);
    const years = articles.map((article) => issueYear(article.issueDate)).filter((year): year is number => year != null);
    let slug = contributorSlug(name);
    if (usedSlugs.has(slug)) slug = `${slug}-${looseKey(name).slice(0, 6)}`;
    usedSlugs.add(slug);
    return {
      slug,
      name,
      aliases,
      count: articles.length,
      firstYear: years.length ? Math.min(...years) : null,
      lastYear: years.length ? Math.max(...years) : null,
      articles,
    };
  });

  return people.sort((a, b) => lastName(a.name).localeCompare(lastName(b.name)) || a.name.localeCompare(b.name));
}

export function contributorSlug(name: string) {
  const parts = name.split(/\s+/);
  const last = parts[parts.length - 1] ?? name;
  const first = parts[0] ?? "";
  return slugify(`${last} ${first}`);
}

export function lastName(name: string) {
  const parts = name.split(/\s+/);
  return parts[parts.length - 1] ?? name;
}

export function personKey(name: string): string | null {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length < 2) return null;
  const first = parts[0] ?? "";
  const firstLoose = looseKey(first);
  // A long consonant skeleton catches Adam/Adem-style OCR. Short skeletons collide (Mina/Minoo).
  const firstKey = firstLoose.length >= 4 ? firstLoose : fold(first);
  const last = looseKey(parts[parts.length - 1] ?? "");
  if (firstKey.length < 3 || last.length < 3) return null;
  return `${firstKey}|${last}`;
}

function dedupeArticles(rows: BylineRow[]): ContributorArticle[] {
  const seen = new Set<string>();
  const articles: ContributorArticle[] = [];
  for (const row of rows) {
    const key = `${row.issue}|${row.page}|${fold(row.title)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    articles.push({
      title: row.title,
      issue: row.issue,
      issueDate: row.issueDate,
      page: row.page,
      snippet: row.snippet,
      topics: row.topics ?? [],
    });
  }
  return articles;
}
