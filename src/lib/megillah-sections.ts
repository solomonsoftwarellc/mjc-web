import { canonicalName, contributorsFromCatalog, lastName, type AuthorMerge, type Contributor } from "./megillah-contributors";
import { fold } from "./megillah-text";
import { formatIssueDate } from "./megillah-public";

export type SectionDef = {
  slug: string;
  name: string;
  color: string;
  description: string;
};

/** Broad sections that cover the magazine. Each article belongs to one. */
export const SECTIONS: SectionDef[] = [
  { slug: "editorials-opinion", name: "Editorials & Opinion", color: "#3f3a64", description: "Editorials, letters, and argued points of view." },
  { slug: "dating-marriage", name: "Dating & Marriage", color: "#8c3a4b", description: "Dating, shidduch, and marriage." },
  { slug: "family-parenting", name: "Family & Parenting", color: "#6b4c7a", description: "Parents, children, and life at home." },
  { slug: "torah-religion", name: "Torah & Religion", color: "#1d4e89", description: "Torah, holidays, the kanissa, and Jewish practice." },
  { slug: "education-youth", name: "Education & Youth", color: "#3d5a80", description: "School, college, Talmud Torah, and youth programs." },
  { slug: "personal-stories", name: "Personal Stories", color: "#1e4d6b", description: "Interviews and first-person accounts." },
  { slug: "engagements-simchas", name: "Engagements & Simchas", color: "#9a3412", description: "Engagements, weddings, births, and other simchas." },
  { slug: "organization-reports", name: "Organization & Committee Reports", color: "#0d224f", description: "Synagogue boards, the central board, and committee reports." },
  { slug: "community-news", name: "Community News & Events", color: "#355070", description: "News, events, and the rest of community life." },
  { slug: "history-heritage", name: "History & Heritage", color: "#7c4a2d", description: "Mashhad, Iran, and the story of this community." },
  { slug: "health-wellness", name: "Health & Wellness", color: "#0e7490", description: "Medicine, wellness, and caring for the body." },
  { slug: "photo-spreads", name: "Photo Spreads", color: "#8a5a00", description: "Photo pages and pictured events." },
];

const SECTION_SLUGS = new Set(SECTIONS.map((section) => section.slug));

export function sectionBySlug(slug: string): SectionDef | undefined {
  return SECTIONS.find((section) => section.slug === slug);
}

export function isSectionSlug(slug: string): boolean {
  return SECTION_SLUGS.has(slug);
}

type Classifiable = { title: string; topics?: string; summary?: string };

/** One section for an article, chosen from its title and the topics already read from the text. */
export function classifySection(article: Classifiable): string {
  const title = article.title;
  const topics = new Set((article.topics ?? "").split(";").filter(Boolean));
  const blob = `${title} ${article.summary ?? ""}`;
  if (/\b(photo spreads?|photo pages?|in pictures|pictorial|party photos|photos?)\b/i.test(title)) return "photo-spreads";
  if (topics.has("simchas") || /\b(engagements?|weddings?|bar mitzvah|bat mitzvah|brit milah|mazal tov|newborn)\b/i.test(title)) return "engagements-simchas";
  if (topics.has("dating") || /\b(dating|shidduch|marriage)\b/i.test(title)) return "dating-marriage";
  if (topics.has("parenting") || /\b(parenting|as a parent|raising children)\b/i.test(title)) return "family-parenting";
  if (topics.has("health") || /\b(health|wellness|physician|doctor|medicine)\b/i.test(title)) return "health-wellness";
  if (topics.has("history-heritage") || /\b(mashhad|meshed|heritage|our ancestors|history of)\b/i.test(title)) return "history-heritage";
  if (topics.has("torah-holidays") || topics.has("kanissa") || /\b(torah|parasha|rabbi|shabbat|yom kippur|pesach|purim)\b/i.test(title)) return "torah-religion";
  if (/\b(board report|committee report|sisterhood report|central board|from the desk)\b/i.test(title)) return "organization-reports";
  if (topics.has("myc") && /\breport\b/i.test(title)) return "organization-reports";
  if (topics.has("interviews") || /\binterviews?\b/i.test(title)) return "personal-stories";
  if (topics.has("youth-education") || /\b(talmud torah|college|university|high school|students?)\b/i.test(title)) return "education-youth";
  if (topics.has("myc")) return "education-youth";
  if (topics.has("opinion") || /\b(editorial|opinion|from the editor)\b/i.test(title)) return "editorials-opinion";
  if (topics.has("zionism") && /\b(history|heritage|ancestors)\b/i.test(blob)) return "history-heritage";
  return "community-news";
}

export type IssuePiece = { title: string; page: number };
export type IssueSectionGroup = {
  slug: string;
  name: string;
  color: string;
  page: number;
  pieces: IssuePiece[];
};

export function sectionsForIssue(
  articles: { title: string; page_start: number; section?: string }[],
): IssueSectionGroup[] {
  const groups = new Map<string, IssuePiece[]>();
  for (const article of articles) {
    const slug = article.section && isSectionSlug(article.section) ? article.section : "community-news";
    const list = groups.get(slug) ?? [];
    list.push({ title: article.title, page: article.page_start });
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
  return [person.name, ...person.aliases];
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
    limit?: number;
  },
): EntitySearch {
  const query = options.q.replace(/\s+/g, " ").trim();
  const folded = fold(query);
  const limit = options.limit ?? 8;
  const people = contributorsFromCatalog(articles, options.merges ?? []);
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
        section: article.section && isSectionSlug(article.section) ? article.section : "community-news",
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
