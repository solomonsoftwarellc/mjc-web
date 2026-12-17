import { displayNameForSlug, canonicalName, contributorSlug, contributorsFromCatalog, lastName, withRecordedNames, type AuthorMerge, type Contributor } from "./megillah-contributors";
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
  { slug: "feature-editorials", name: "Featured Articles", color: "#0d224f", description: "Essays, editorials, interviews, Torah, and personal stories." },
  { slug: "community-updates", name: "Community Updates", color: "#7a3048", description: "Reports, announcements, simchas, and community news." },
  { slug: "israel-news", name: "Israel News", color: "#0072b0", description: "Israel, Zionism, antisemitism, war, hostages, and Israeli politics." },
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

const HUMOR_RE = /\b(fake editor|fake letters|eccentric corner|faux flattery|satire|parody|trivia time|pari'?s corner|\briddles?\b)\b/i;
const PHOTO_RE = /\b(photos?|pictorial|photo spread|\bgallery\b)\b/i;
const PHOTO_EVENT_RE = /\b(party|picnic|food\s?fest|soir[eé]e|carnival|jamaati|winter trip|bingo)\b/i;
const TRIP_RE = /\b(discovery trip|israel trip|israel tour|birthright|volunteer trip|solidarity trip|bar mitzvah trip|bat mitzvah trip|trip recap|trip photos|tour registration|myc israel)\b/i;
const PERSONAL_ISRAEL_RE = /\b(my israel|letter from israel|mother'?s letter|from israel\b.*\bletter)\b/i;
const ISRAEL_SUBJECT_RE = /\b(hostages?|gaza|antisemit|zionis|\bidf\b|hamas|hezbollah|knesset|netanyahu|fallen soldiers|israeli (politics|democracy|peace)|peace process|yom ha.?atzmaut|am israel chai|war on|the war|middle east)\b/i;
const COMMUNITY_RE = /\b(reports?|community news|elections?|obituar|in memory|condolences?|tributes?|announcements?|committee|board|sisterhood|kanissa|graduation|honors|ceremony|senior club|recaps?|schedules?|central board|minyan|talmud torah|mazal tov)\b/i;
const LISTING_RE = /\b(engagements?|weddings?|births?|marriages?)\b/i;

/**
 * One of the five categories, from the printed title and the opening of the page.
 * Israel News is only Israel, Zionism, antisemitism, war, hostages, and Israeli politics.
 * A trip, a trip recap, or trip photos is Community Updates or Photos.
 */
export function classifySection(article: Classifiable & { pageText?: string }): string {
  const title = article.title.replace(/\s+/g, " ").trim();
  const pageText = (article.pageText ?? article.summary ?? "").replace(/\s+/g, " ").trim();
  const opening = pageText.slice(0, 500);
  const letters = (pageText.match(/[A-Za-z]/g) ?? []).length;

  if (HUMOR_RE.test(title) || HUMOR_RE.test(opening)) return "humor";

  const trip = TRIP_RE.test(title) || TRIP_RE.test(opening.slice(0, 240));
  const photoWords = PHOTO_RE.test(title) || (letters > 0 && PHOTO_RE.test(opening.slice(0, 180)));
  const eventTitle = PHOTO_EVENT_RE.test(title) && !/\?|\bhow to\b|\bproblem\b|\brecap\b/i.test(title) && title.split(/\s+/).length <= 10;
  const thinEvent = letters > 0 && letters < 900 && PHOTO_EVENT_RE.test(opening.slice(0, 220));
  if (/bar mitzvah in jerusalem/i.test(title) && !/\brecap\b/i.test(title)) return "photos";
  if (photoWords || eventTitle || thinEvent || (trip && (photoWords || (letters > 0 && letters < 550)))) return "photos";
  if (trip) return "community-updates";

  const personal = PERSONAL_ISRAEL_RE.test(title);
  const israelTitle = !personal && (ISRAEL_SUBJECT_RE.test(title) || (/\bisrael\b/i.test(title) && /\b(news|update|war|democracy|peace|politics|economy|stock market|fifty|50th|anniversary)\b/i.test(title)));
  if (israelTitle) return "israel-news";

  const listing = LISTING_RE.test(title) && !/\?|\bhow\b/i.test(title) && title.split(/\s+/).length <= 6;
  if (listing || COMMUNITY_RE.test(title) || /\b(message from the|letter from (?:the |myc|umjca)|reported by)\b/i.test(title)) return "community-updates";
  if (!/[A-Za-z]{4}/.test(title) || title.length < 8) {
    if (COMMUNITY_RE.test(opening)) return "community-updates";
    if (ISRAEL_SUBJECT_RE.test(opening) && !TRIP_RE.test(opening)) return "israel-news";
  }
  return "feature-editorials";
}

export const PHOTO_GROUPS = [
  { slug: "myc-purim", name: "MYC Purim Party" },
  { slug: "jamaati", name: "Bat Mitzvah Jamaati" },
  { slug: "bar-mitzvah-trip", name: "Israel Bar Mitzvah Trip" },
  { slug: "discovery-trip", name: "Israel Discovery Trip" },
  { slug: "seneca", name: "MYC Seneca Trip" },
  { slug: "winter-trip", name: "MYC Winter Trip" },
  { slug: "other", name: "Other photos" },
] as const;

export type PhotoGroupSlug = (typeof PHOTO_GROUPS)[number]["slug"];

/** Years read off the photo page when they are not the issue’s release year. */
const PHOTO_YEAR_ON_PAGE: Record<string, number> = {
  "100:21": 2019,
  "102:22": 2022,
  "103:31": 2023,
  "104:37": 2023,
  "105:37": 2024,
  "107:38": 2025,
};

const PHOTO_GROUP_ON_PAGE: Record<string, PhotoGroupSlug> = {
  "100:21": "myc-purim",
  "108:42": "discovery-trip",
  "108:45": "seneca",
};

export function photoGroupOf(title: string, issue?: number, page?: number): PhotoGroupSlug {
  const forced = issue != null && page != null ? PHOTO_GROUP_ON_PAGE[`${issue}:${page}`] : undefined;
  if (forced) return forced;
  const text = title.replace(/\s+/g, " ");
  if (/purim\s+(party|carnival)/i.test(text) && /\bmyc\b|friendship circle/i.test(text)) return "myc-purim";
  if (/jamaati/i.test(text)) return "jamaati";
  if (/bar mitzvah/i.test(text) && /jerusalem|israel/i.test(text) && !/\brecap\b/i.test(text)) return "bar-mitzvah-trip";
  if (/discovery trip/i.test(text) && /photo|gallery/i.test(text)) return "discovery-trip";
  if (/seneca/i.test(text) || /myc summer trip/i.test(text)) return "seneca";
  if (/winter trip|s['’]?winter/i.test(text)) return "winter-trip";
  return "other";
}

export function photoGroupName(slug: string): string {
  return PHOTO_GROUPS.find((group) => group.slug === slug)?.name ?? "Other photos";
}

/** A year printed on the title or the photo page. Otherwise the issue’s release year. */
export function photoYearOf(title: string, issueDate: string | null | undefined, issue?: number, page?: number): number | null {
  const printed = issue != null && page != null ? PHOTO_YEAR_ON_PAGE[`${issue}:${page}`] : undefined;
  if (printed) return printed;
  const inTitle = title.match(/\b(?:19|20)\d{2}\b/g);
  const fromTitle = inTitle?.[inTitle.length - 1];
  if (fromTitle) return Number(fromTitle);
  if (!issueDate) return null;
  const year = new Date(issueDate).getUTCFullYear();
  return Number.isFinite(year) ? year : null;
}

export type IssueAuthor = { name: string; slug?: string };
export type IssuePiece = {
  title: string;
  page: number;
  authors?: IssueAuthor[];
  photoGroup?: PhotoGroupSlug;
  photoYear?: number | null;
};

const ORG_BYLINE = /staff|committee|board|council|sisterhood|\bmyc\b|editorial|branches of bracha|fake editor|synagogue|organization|umjca|kanissa/i;

export function articleAuthors(raw: string | undefined, slugsRaw?: string): IssueAuthor[] | undefined {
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
    return { name: displayNameForSlug(slug, name), slug };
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
  articles: { title: string; page_start: number; section?: string; authors?: string; contributor_slugs?: string; date?: string | null; issue?: number }[],
): IssueSectionGroup[] {
  const groups = new Map<string, IssuePiece[]>();
  for (const article of articles) {
    const slug = article.section && isSectionSlug(article.section) ? article.section : "community-updates";
    const list = groups.get(slug) ?? [];
    const authors = articleAuthors(article.authors, article.contributor_slugs);
    const piece: IssuePiece = authors
      ? { title: article.title, page: article.page_start, authors }
      : { title: article.title, page: article.page_start };
    if (slug === "photos") {
      piece.photoGroup = photoGroupOf(article.title, article.issue, article.page_start);
      piece.photoYear = photoYearOf(article.title, article.date, article.issue, article.page_start);
    }
    list.push(piece);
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

const HONORIFIC = /^(?:rabbi|dr|mr|mrs|ms|commissioner)\.?\s+/i;

function namesOf(person: Contributor): string[] {
  const names = [person.name, ...person.aliases, ...(person.maidenName ? [person.maidenName] : [])];
  const bare = names
    .map((name) => name.replace(HONORIFIC, "").trim())
    .filter((name) => name.length > 0 && !names.some((existing) => fold(existing) === fold(name)));
  return [...names, ...bare];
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
      name: person.name,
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
        author: articleAuthors(article.authors, (article as { contributor_slugs?: string }).contributor_slugs)?.map((author) => author.name).join(" & ") ?? article.authors,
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
