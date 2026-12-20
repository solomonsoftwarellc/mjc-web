import { issueYear } from "./megillah-public";
import { legibleSnippet } from "./snippet-legibility";
import { clipByline, fold, isCleanByline, looseKey, slugify } from "./megillah-text";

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
  /** Other spellings folded into this profile, including a maiden-name byline. */
  aliases: string[];
  /** Full maiden name when an editor has recorded one. Display uses the surname, as "née Cohen". */
  maidenName?: string;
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
const mergeMaps = new WeakMap<AuthorMerge[], Map<string, string>>();

/** First matching merge wins, same as scanning the merge list in order. */
function mergeMap(merges: AuthorMerge[]): Map<string, string> {
  const cached = mergeMaps.get(merges);
  if (cached) return cached;
  const map = new Map<string, string>();
  for (const merge of merges) {
    const canonical = fold(merge.canonical);
    if (canonical && !map.has(canonical)) map.set(canonical, merge.canonical);
    for (const alias of merge.aliases) {
      const folded = fold(alias);
      if (folded && !map.has(folded)) map.set(folded, merge.canonical);
    }
  }
  mergeMaps.set(merges, map);
  return map;
}

export function canonicalName(name: string, merges: AuthorMerge[] = []): string {
  if (merges.length === 0) return name;
  return mergeMap(merges).get(fold(name)) ?? name;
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
    const names = (article.authors ?? "")
      .split(/\s*(?:;|&|\band\b)\s*/i)
      .map((name) => name.replace(/^(?:submitted|co-authored|written)\s+by\s+/i, "").trim())
      .filter(Boolean);
    for (const name of names) {
      const printed = clipByline(name) ?? name;
      const mapped = canonicalName(name, merges);
      const author = isCleanByline(printed) ? printed : isCleanByline(mapped) ? mapped : "";
      if (!author) continue;
      rows.push({
        author,
        title: article.title,
        issue: article.issue,
        issueDate: article.date,
        page: article.page_start,
        snippet: legibleSnippet(article.summary),
        topics: (article.topics ?? "").split(";").map((topic) => topic.trim()).filter(Boolean),
      });
    }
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

  return withDisplayNames(people).sort(
    (a, b) => lastName(a.name).localeCompare(lastName(b.name)) || a.name.localeCompare(b.name),
  );
}

export function contributorSlug(name: string) {
  const parts = name.split(/\s+/);
  const last = parts[parts.length - 1] ?? name;
  const first = parts[0] ?? "";
  return slugify(`${last} ${first}`);
}

/** One year when every article is from that year. A span uses an en dash. */
export function yearsActiveLabel(first: number | null, last: number | null): string {
  if (first == null || last == null) return "Years not recorded";
  return first === last ? String(first) : `${first}–${last}`;
}

/** Display names that carry a title. Slugs and URLs stay based on the catalog name. */
const DISPLAY_NAMES: Record<string, string> = {
  "sabzevari-adam": "Rabbi Adam Sabzevari",
  "livi-mixael": "Rabbi Michael Livi",
  "bitton-yosef": "Rabbi Yosef Bitton",
  "aziz-mosheh": "Rabbi Mosheh Aziz",
  "loloi-justin": "Dr. Justin Loloi",
  "nassim-ariel": "Dr. Ariel Nassim",
  "hakimi-mathew": "Dr. Mathew Hakimi",
  "ryder-patrick": "Commissioner Patrick Ryder",
};

export function displayNameForSlug(slug: string | undefined, fallback: string): string {
  return (slug && DISPLAY_NAMES[slug]) ?? fallback;
}

export function withDisplayNames(people: Contributor[]): Contributor[] {
  return people.map((person) => {
    const name = displayNameForSlug(person.slug, person.name);
    return name === person.name ? person : { ...person, name };
  });
}

export function lastName(name: string) {
  const parts = name.split(/\s+/);
  return parts[parts.length - 1] ?? name;
}

/** "Jane Cohen" is shown as "née Cohen". An empty value stays hidden. */
export function neeLabel(maidenName: string | undefined | null): string | null {
  const cleaned = (maidenName ?? "").replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  const surname = cleaned.split(" ").filter(Boolean).pop();
  return surname ? `née ${surname}` : null;
}

/** Attach a recorded maiden name, and every alias that already points at this profile. */
export function withRecordedNames(
  people: Contributor[],
  merges: AuthorMerge[] = [],
  maidens: { slug: string; maidenName: string }[] = [],
): Contributor[] {
  const maidenBySlug = new Map(maidens.filter((row) => row.maidenName.trim()).map((row) => [row.slug, row.maidenName.trim()]));
  return people.map((person) => {
    const extra = merges
      .filter((merge) => fold(merge.canonical) === fold(person.name))
      .flatMap((merge) => merge.aliases);
    const aliases = [...person.aliases];
    for (const alias of extra) {
      if (alias && alias !== person.name && !aliases.some((item) => fold(item) === fold(alias))) aliases.push(alias);
    }
    const maidenName = maidenBySlug.get(person.slug) ?? person.maidenName ?? "";
    return maidenName ? { ...person, aliases, maidenName } : { ...person, aliases };
  });
}

export function personKey(name: string): string | null {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length < 2) return null;
  const first = parts[0] ?? "";
  const firstLoose = looseKey(first);
  // A long consonant skeleton catches Adam/Adem-style OCR. Short skeletons collide (Mina/Minoo).
  const firstKey = firstLoose.length >= 4 ? firstLoose : fold(first);
  const surname = parts[parts.length - 1] ?? "";
  const lastLoose = looseKey(surname);
  // Short surnames such as Levy and Zar lose their vowels. Keep the folded spelling.
  const last = lastLoose.length >= 3 ? lastLoose : fold(surname);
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
