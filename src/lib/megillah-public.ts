/** Shared types and helpers safe to import from client components. */

export const MEGILLAH_BUCKET = "megillah-data.firebasestorage.app";

export const SUBJECT_TAGS = [
  "engagement",
  "wedding",
  "birth",
  "obituary/tribute",
  "election",
  "trip",
  "sports",
  "Israel",
  "holiday",
  "editorial",
  "interview",
  "MYC",
  "UMJCA",
] as const;

export type SubjectTag = (typeof SUBJECT_TAGS)[number];

export type EntityKind = "person" | "family" | "place" | "organization";

export type Mention = {
  name: string;
  kind: EntityKind;
  page: number;
  /** Folded name tokens, stored on the compact search index so a query does not re-fold every mention. */
  keys?: string[];
};

export type BlockKind = "article" | "toc" | "ad" | "sponsor" | "listing" | "masthead";

export type Article = {
  id: string;
  issue: number;
  title: string;
  authors: string[];
  pageStart: number;
  pageEnd: number;
  /** Issue release date, ISO or null. */
  issueDate: string | null;
  /** A date mentioned in the article, YYYY-MM-DD, when it differs from the issue month. */
  eventDate: string | null;
  tags: string[];
  /** What this record is, so search can skip contents pages, ads, and lists. */
  block?: BlockKind;
  text: string;
  mentions: Mention[];
  /** Readable table-of-contents heading for this page, when the OCR title is not usable. */
  heading?: string | null;
  /** Precomputed by scripts/build-search-index.ts. Absent on the full issue files. */
  foldedTitle?: string;
  foldedText?: string;
  foldedAuthors?: string;
};

export type TocEntry = { title: string; page: number };

export type IndexedPage = { page: number; text: string };

export type IssueIndex = {
  issue: number;
  releaseDate: string | null;
  pdfPath: string | null;
  pageCount: number;
  textSource: "text-layer" | "ocr" | "mixed" | "none";
  images: boolean;
  toc: TocEntry[];
  pages: IndexedPage[];
  articles: Article[];
  ingestedAt: string;
};

export type BlurbRecord = {
  issue: number;
  date?: string | null;
  blurb: string;
  source_notes?: string;
};

export type PersonRecord = {
  name: string;
  kind: EntityKind;
  looseKey: string;
  aliases: string[];
  mentions: {
    issue: number;
    articleId: string;
    page: number;
    title: string;
  }[];
};

export function pageImagePath(issue: number, page: number) {
  return `megillah-pages/${issue}/${page}.jpg`;
}

export function pageImageUrl(issue: number, page: number) {
  const path = pageImagePath(issue, page);
  return `https://firebasestorage.googleapis.com/v0/b/${MEGILLAH_BUCKET}/o/${encodeURIComponent(path)}?alt=media`;
}

export function storageMediaUrl(objectPath: string) {
  return `https://firebasestorage.googleapis.com/v0/b/${MEGILLAH_BUCKET}/o/${encodeURIComponent(objectPath)}?alt=media`;
}

export function formatIssueDate(value: Date | string | null | undefined): string {
  if (!value) return "No date recorded";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "No date recorded";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function issueYear(value: Date | string | null | undefined): number | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.getUTCFullYear();
}

export function issueMonth(value: Date | string | null | undefined): number | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.getUTCMonth();
}

/** Decade label such as "1990s", or "Undated". */
export function decadeLabel(value: Date | string | null | undefined): string {
  const year = issueYear(value);
  if (year == null) return "Undated";
  return `${Math.floor(year / 10) * 10}s`;
}

export function decadeSlug(label: string) {
  return label.toLowerCase().replace(/\s+/g, "-");
}
