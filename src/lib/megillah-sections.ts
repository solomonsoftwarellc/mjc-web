import { canonicalName, contributorSlug, contributorsFromCatalog, lastName, withRecordedNames, type AuthorMerge, type Contributor } from "./megillah-contributors";
import { clipByline, fold, isCleanByline } from "./megillah-text";
import { formatIssueDate } from "./megillah-public";

export type SectionDef = {
  slug: string;
  name: string;
  color: string;
  description: string;
};

/** The five categories. Colors stay the same on every issue. */
export const SECTIONS: SectionDef[] = [
  { slug: "feature-editorials", name: "Feature Articles", color: "#0d224f", description: "Essays, editorials, interviews, Torah, and personal stories." },
  { slug: "community-updates", name: "Community Updates", color: "#7a3048", description: "Reports, announcements, simchas, and community news." },
  { slug: "israel-news", name: "Israel News", color: "#0072b0", description: "News and reporting about Israel." },
  { slug: "photos", name: "Photos", color: "#1f6b4a", description: "Photo spreads and pictured events." },
  { slug: "humor", name: "Humor", color: "#8a5a12", description: "Columns, letters, and pieces written to be funny." },
];

const SECTION_SLUGS = new Set(SECTIONS.map((section) => section.slug));

export function sectionBySlug(slug: string): SectionDef | undefined {
  return SECTIONS.find((section) => section.slug === slug);
}

export function isSectionSlug(slug: string): boolean {
  return SECTION_SLUGS.has(slug);
}

type Classifiable = { title: string; topics?: string; summary?: string };

const JUNK_TITLE =
  /^(table of contents|contents|megillah staff|staff|masthead|disclaimer|advertisements?|ads|our supporters|sponsored anonymously)$/i;

/** Drop ads, the masthead, donor lists, and the contents page itself. */
export function isJunkTitle(title: string): boolean {
  const cleaned = title.replace(/\s+/g, " ").trim();
  if (!cleaned || JUNK_TITLE.test(cleaned)) return true;
  if (/thank you to our supporters|table of contents|editorial staff of megillah would like to thank/i.test(cleaned)) return true;
  return false;
}

/**
 * One of the five categories, from the printed title and the opening of the page.
 * A photo page with almost no prose is Photos even when the title is an event name.
 */
export function classifySection(article: Classifiable & { pageText?: string }): string {
  const title = article.title.replace(/\s+/g, " ").trim();
  const pageText = article.pageText ?? article.summary ?? "";
  const letters = (pageText.match(/[A-Za-z]/g) ?? []).length;
  if (/\b(fake editor|trivia|satire|parody|eccentric corner|faux flattery|silly)\b/i.test(title) || /\bhumor\b/i.test(title)) return "humor";
  if (/\b(photos?|pictorial|photo spread|gallery)\b/i.test(title)) return "photos";
  if (/\b(party|picnic|foodfest|soir[eé]e|jamaati)\b/i.test(title) && letters > 0 && letters < 400) return "photos";
  const personalIsrael = /\bmy israel\b/i.test(title);
  const israelTrip = /\bisrael\b/i.test(title) && /\btrip\b/i.test(title);
  if (!personalIsrael && (israelTrip || /\b(hostage|gaza|idf\b|aliyah|fallen soldiers|am israel chai|war on|yom ha.?atzmaut)\b/i.test(title) || (/\bisrael/i.test(title) && !/\b(decision|experience)\b/i.test(title)))) {
    return "israel-news";
  }
  if (/\b(report|community news|mazal tov|engagements?|elections?|statistics|winners|recap|announcement|committee|board|sisterhood|picnic|bingo|soir[eé]e|jamaati|graduation|honors|ceremony|senior club|bar mitzvah|bat mitzvah)\b/i.test(title) || /\b(message from the|letter from (?:the |myc|umjca))/i.test(title)) {
    return "community-updates";
  }
  return "feature-editorials";
}

export type IssueAuthor = { name: string; slug?: string };
export type IssuePiece = { title: string; page: number; authors?: IssueAuthor[] };

const ORG_BYLINE = /staff|committee|board|council|sisterhood|\bmyc\b|editorial|branches of bracha|fake editor|synagogue|organization|umjca|kanissa/i;

function pieceAuthors(raw: string | undefined, slugsRaw?: string): IssueAuthor[] | undefined {
  const text = raw?.replace(/\s+/g, " ").trim();
  if (!text) return undefined;
  const parts = text
    .split(/\s*(?:;|&|\band\b)\s*/i)
    .map((name) => name.replace(/^(?:submitted|co-authored|written|translation)\s+by\s+/i, "").trim())
    .filter((name) => name && name !== "-" && name !== "—");
  if (parts.length === 0) return undefined;
  const slugs = (slugsRaw ?? "").split(";").filter(Boolean);
  let slugAt = 0;
  return parts.map((name) => {
    if (ORG_BYLINE.test(name)) return { name };
    const person = clipByline(name.replace(/^(?:rabbi|dr|mr|mrs|ms)\.?\s+/i, "")) ?? clipByline(name);
    if (!person || !isCleanByline(person)) return { name };
    const slug = slugs[slugAt] ?? contributorSlug(canonicalName(person));
    slugAt += 1;
    return { name, slug };
  });
}
export type IssueSectionGroup = {
  slug: string;
  name: string;
  color: string;
  page: number;
  pieces: IssuePiece[];
};

export function sectionsForIssue(
  articles: { title: string; page_start: number; section?: string; authors?: string; contributor_slugs?: string }[],
): IssueSectionGroup[] {
  const groups = new Map<string, IssuePiece[]>();
  for (const article of articles) {
    const slug = article.section && isSectionSlug(article.section) ? article.section : "community-updates";
    const list = groups.get(slug) ?? [];
    const authors = pieceAuthors(article.authors, article.contributor_slugs);
    list.push(authors ? { title: article.title, page: article.page_start, authors } : { title: article.title, page: article.page_start });
    groups.set(slug, list);
  }
  return SECTIONS.flatMap((section) => {
    const pieces = groups.get(section.slug);
    if (!pieces || pieces.length === 0) return [];
    const ordered = [...pieces].sort((a, b) => a.page - b.page || a.title.localeCompare(b.title));
    return [{ slug: section.slug, name: section.name, color: section.color, page: ordered[0]?.page ?? 1, pieces: ordered }];
  });
}

export type SearchPersonHit = {
  name: string;
  slug: string;
  aliases: string[];
  count: number;
  articles: { title: string; issue: number; page: number }[];
};

export type SearchArticleHit = {
  title: string;
  issue: number;
  page: number;
  author: string;
  section: string;
};

export type SearchTopicHit = { slug: string; name: string; kind: "section" | "topic" };

export type SearchIssueHit = { issue: number; dateLabel: string };

export type EntitySearch = {
  people: SearchPersonHit[];
  articles: SearchArticleHit[];
  topics: SearchTopicHit[];
  issues: SearchIssueHit[];
  suggestions: { label: string; kind: "person" | "section" | "topic" | "issue" }[];
};

type CatalogRow = {
  title: string;
  authors: string;
  issue: number;
  date: string | null;
  page_start: number;
  summary: string;
  topics: string;
  section?: string;
};

function namesOf(person: Contributor): string[] {
  return [person.name, ...person.aliases, ...(person.maidenName ? [person.maidenName] : [])];
}

/** Full-name match. A one-word query matches a first or last name, and each person stays separate. */
export function personQueryMatches(person: Contributor, query: string): boolean {
  const q = fold(query).replace(/\s+/g, " ").trim();
  const tokens = q.split(" ").filter(Boolean);
  if (tokens.length === 0) return false;
  return namesOf(person).some((name) => {
    const folded = fold(name);
    if (tokens.length >= 2) return folded === q || folded.startsWith(`${q}`);
    const parts = folded.split(" ").filter(Boolean);
    const token = tokens[0] ?? "";
    if (token.length < 3) return false;
    return parts[0] === token || parts[parts.length - 1] === token;
  });
}

export function searchEntities(
  articles: CatalogRow[],
  options: {
    q: string;
    merges?: AuthorMerge[];
    topics?: { slug: string; name: string }[];
    maidens?: { slug: string; maidenName: string }[];
    limit?: number;
  },
): EntitySearch {
  const query = options.q.replace(/\s+/g, " ").trim();
  const folded = fold(query);
  const limit = options.limit ?? 8;
  const people = withRecordedNames(contributorsFromCatalog(articles, options.merges ?? []), options.merges ?? [], options.maidens ?? []);
  const matchedPeople = people
    .filter((person) => personQueryMatches(person, query))
    .sort((a, b) => lastName(a.name).localeCompare(lastName(b.name)) || a.name.localeCompare(b.name))
    .slice(0, 12)
    .map((person) => ({
      name: canonicalName(person.name, options.merges ?? []),
      slug: person.slug,
      aliases: person.aliases,
      count: person.count,
      articles: person.articles.slice(0, 6).map((article) => ({ title: article.title, issue: article.issue, page: article.page })),
    }));

  const issueMatch = /^(?:issue\s*#?\s*)?(\d{1,3})$/i.exec(query);
  const issueNumber = issueMatch ? Number(issueMatch[1]) : null;
  const issues: SearchIssueHit[] = [];
  if (issueNumber != null && articles.some((article) => article.issue === issueNumber)) {
    const dated = articles.find((article) => article.issue === issueNumber);
    issues.push({ issue: issueNumber, dateLabel: formatIssueDate(dated?.date ?? null) });
  }

  const titleHits: SearchArticleHit[] = [];
  if (!issueMatch && folded.length >= 3) {
    for (const article of articles) {
      if (!fold(article.title).includes(folded)) continue;
      titleHits.push({
        title: article.title,
        issue: article.issue,
        page: article.page_start,
        author: article.authors,
        section: article.section && isSectionSlug(article.section) ? article.section : "community-updates",
      });
      if (titleHits.length >= 40) break;
    }
    titleHits.sort((a, b) => b.issue - a.issue || a.page - b.page);
    titleHits.splice(limit);
  }

  const topicHits: SearchTopicHit[] = [];
  if (folded.length >= 3 && !issueMatch) {
    for (const section of SECTIONS) {
      if (fold(section.name).includes(folded) || section.slug.includes(folded.replace(/ /g, "-"))) {
        topicHits.push({ slug: section.slug, name: section.name, kind: "section" });
      }
    }
    for (const topic of options.topics ?? []) {
      if (fold(topic.name).includes(folded)) topicHits.push({ slug: topic.slug, name: topic.name, kind: "topic" });
    }
  }

  const suggestions: EntitySearch["suggestions"] = [];
  if (folded.length >= 2) {
    for (const person of people) {
      if (!namesOf(person).some((name) => fold(name).startsWith(folded) || fold(name).includes(` ${folded}`))) continue;
      if (!personQueryMatches(person, query) && fold(person.name).startsWith(folded) === false && !namesOf(person).some((name) => fold(name).startsWith(folded))) continue;
      suggestions.push({ label: person.name, kind: "person" });
      if (suggestions.length >= 6) break;
    }
    for (const section of SECTIONS) {
      if (fold(section.name).includes(folded)) suggestions.push({ label: section.name, kind: "section" });
    }
    if (issueNumber != null) suggestions.push({ label: `Issue ${issueNumber}`, kind: "issue" });
  }

  return { people: matchedPeople, articles: titleHits, topics: topicHits.slice(0, 8), issues, suggestions: suggestions.slice(0, 8) };
}
