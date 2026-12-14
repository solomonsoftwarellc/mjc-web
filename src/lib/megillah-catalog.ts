import type { Article } from "./megillah-public";
import { classifySection } from "./megillah-sections";
import { acceptByline, classifyBlock, displayTitle, extractByline, fold, headingFromText, isCleanByline } from "./megillah-text";
import { contributorSlug, personKey } from "./megillah-contributors";

export type TopicDef = {
  slug: string;
  name: string;
  color: string;
  description: string;
};

export type Confidence = "high" | "medium" | "low";

export type CatalogArticle = {
  article_id: string;
  issue: number;
  date: string | null;
  page_start: number;
  page_end: number;
  title: string;
  authors: string;
  contributor_slugs: string;
  topics: string;
  /** One broad section. See SECTIONS in megillah-sections.ts. */
  section: string;
  summary: string;
  confidence: Confidence;
};

type Signal = { slug: string; re: RegExp; weight: number };

/** Phrases read from the article, not a single stray word. Title hits count double. */
const SIGNALS: Signal[] = [
  { slug: "israel", re: /\b(state of israel|in israel|aliyah|jerusalem|tel aviv|idf\b|gaza|hostage)/i, weight: 3 },
  { slug: "zionism", re: /\b(zionis[mt]|herzl|kibbutz galuyot|love of zion)\b/i, weight: 4 },
  { slug: "torah-holidays", re: /\b(torah|shabbat|pesach|passover|rosh hashanah|yom kippur|purim|hanukkah|chanukah|sukkot|shavuot|rabbi .{0,40}\b(writes|teaches|shiur))\b/i, weight: 3 },
  { slug: "kanissa", re: /\b(kanissa|synagogue|shaare (rachamim|shalom|tova)|minyan|sanctuary)\b/i, weight: 3 },
  { slug: "myc", re: /\b(mashadi youth committee|\bmyc\b|youth committee (report|president|board|election))/i, weight: 4 },
  { slug: "mashadi-magic", re: /\bmashadi magic\b|\b(varsity|junior varsity).{0,40}basketball\b/i, weight: 5 },
  { slug: "youth-education", re: /\b(talmud torah|college|university|graduat|high school|higher education|students?)\b/i, weight: 3 },
  { slug: "parenting", re: /\b(parenting|raising (our |a )?child|as a parent|your children)\b/i, weight: 4 },
  { slug: "dating", re: /\b(dating|shidduch|single (men|women|scene)|finding a (spouse|partner)|on a date)\b/i, weight: 4 },
  { slug: "simchas", re: /\b(engagement|wedding|bar mitzvah|bat mitzvah|brit milah|newborn|mazal tov)\b/i, weight: 3 },
  { slug: "history-heritage", re: /\b(mashhad|meshed|iran|persian jews|our ancestors|left iran|heritage)\b/i, weight: 3 },
  { slug: "community-news", re: /\b(board report|committee report|community news|sisterhood report)\b/i, weight: 3 },
  { slug: "interviews", re: /\b(interviews?|we sat down with|in conversation with|profile of|i asked (him|her))\b/i, weight: 4 },
  { slug: "opinion", re: /\b(editorial|from the editor|i believe|in my opinion|we must|point of view)\b/i, weight: 3 },
  { slug: "chesed", re: /\b(tzedakah|charity|chesed|angel fund|donat\w+|branches of bracha)\b/i, weight: 3 },
  { slug: "health", re: /\b(physician|doctor|surgery|cancer|diabetes|mental health|wellness|hospital)\b/i, weight: 3 },
  { slug: "food", re: /\b(recipe|tablespoon|ingredients|kosher kitchen|what to eat)\b/i, weight: 4 },
  { slug: "business", re: /\b(career|profession|business|entrepreneur|finance|wall street|real estate)\b/i, weight: 3 },
  { slug: "women", re: /\b(mashadi women|women of|for women|women’s|women's)\b/i, weight: 4 },
];

export function classifyArticle(title: string, text: string): { topics: string[]; summary: string; confidence: Confidence } {
  const body = text.replace(/[\u0590-\u08FF]+/g, " ").replace(/\s+/g, " ").trim();
  const titleScore = new Map<string, number>();
  const add = (slug: string, amount: number) => titleScore.set(slug, (titleScore.get(slug) ?? 0) + amount);
  for (const signal of SIGNALS) {
    const inTitle = signal.re.test(title);
    const hits = countHits(body, signal.re);
    if (inTitle) add(signal.slug, signal.weight + 2);
    if (hits >= 2) add(signal.slug, signal.weight);
    else if (hits === 1 && body.length > 400) add(signal.slug, 1);
  }
  const ranked = [...titleScore.entries()].sort((a, b) => b[1] - a[1]);
  const topics = ranked.filter(([, score]) => score >= 3).slice(0, 3).map(([slug]) => slug);
  if (topics.length === 0 && ranked[0] && ranked[0][1] >= 2) topics.push(ranked[0][0]);
  if (topics.length === 0) topics.push("community-news");
  const top = ranked[0]?.[1] ?? 0;
  const second = ranked[1]?.[1] ?? 0;
  const letters = (body.match(/[a-z]/gi) ?? []).length;
  let confidence: Confidence = "high";
  if (top < 4 || top - second < 2 || letters < 280) confidence = "medium";
  if (top < 3 || letters < 120 || classifyBlock(title, text) !== "article") confidence = "low";
  return { topics, summary: summarize(body), confidence };
}

export function catalogRow(
  article: Article,
  issueDate: string | null,
  surnames?: ReadonlySet<string>,
): CatalogArticle {
  const parsed = extractByline(article.title, article.text, surnames);
  const author = parsed ?? article.authors.find((name) => isCleanByline(name) && acceptByline(name, true));
  const judged = classifyArticle(article.title, article.text);
  const slug = author && personReady(author) ? contributorSlug(author) : "";
  return {
    article_id: article.id,
    issue: article.issue,
    date: article.issueDate ?? issueDate,
    page_start: article.pageStart,
    page_end: article.pageEnd,
    title: displayTitle(article.title, article.pageStart, headingFromText(article.text)),
    authors: author ?? "",
    contributor_slugs: slug,
    topics: judged.topics.join(";"),
    section: classifySection({ title: article.title, topics: judged.topics.join(";"), summary: judged.summary }),
    summary: judged.summary,
    confidence: judged.confidence,
  };
}

export function toCsv(rows: CatalogArticle[]): string {
  const header = [
    "article_id",
    "issue",
    "date",
    "page_start",
    "page_end",
    "title",
    "authors",
    "contributor_slugs",
    "topics",
    "section",
    "summary",
    "confidence",
  ];
  return [header.join(","), ...rows.map((row) => header.map((key) => csvCell(row[key as keyof CatalogArticle])).join(","))].join("\n") + "\n";
}

function personReady(name: string) {
  return isCleanByline(name) && personKey(name) != null;
}

function summarize(body: string) {
  const sentences = body.split(/(?<=[.!?])\s+/).filter((sentence) => sentence.length > 50 && /[aeiou]/i.test(sentence));
  return sentences.slice(0, 2).join(" ").slice(0, 240);
}

function countHits(text: string, pattern: RegExp) {
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  return [...text.matchAll(new RegExp(pattern.source, flags))].length;
}

function csvCell(value: string | number | null) {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function foldTitle(title: string) {
  return fold(title);
}
