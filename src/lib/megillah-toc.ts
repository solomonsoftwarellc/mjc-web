import type { Article, IndexedPage } from "./megillah-public";
import { extractByline, fold, isFragmentTitle, isReadableTitle } from "./megillah-text";

export type Highlight = {
  title: string;
  /** PDF page index the reader should open. */
  page: number;
  author?: string;
  topics?: string[];
};

const SKIP =
  /^(mazal tov|simchas?|engagements?|births?|birth announcements?|staff|sponsored(?:\s+anonymously)?|advertisements?|private capital|community news|letters|classifieds|contents|table of contents|disclaimer|masthead|donors?|contributions|our supporters|health & family support|community & social support|in this issue)$/i;

/**
 * Main articles from a printed contents page, with the printed page number
 * mapped onto the PDF page. Falls back to readable article headings.
 * Returns nothing when there is no usable list, so the card can omit it.
 */
export function highlightEntries(
  pages: IndexedPage[],
  articles: Article[] = [],
  limit = 8,
): Highlight[] {
  const printed = parsePrintedContents(pages);
  const fromContents = printed.length >= 3 ? resolvePrinted(printed, pages) : [];
  const chosen = (fromContents.length >= 2 ? fromContents : fallbackHeadings(articles))
    .filter((entry) => keepHighlight(entry.title))
    .slice(0, limit);
  if (chosen.length < 2) return [];
  return chosen.map((entry) => {
    const pageText = pages.find((page) => page.page === entry.page)?.text ?? "";
    const author = extractByline(entry.title, pageText);
    return author ? { ...entry, author } : entry;
  });
}

function keepHighlight(title: string) {
  const cleaned = title.replace(/\s+/g, " ").trim();
  if (SKIP.test(cleaned) || /mazal tov|sponsored anonymously|private capital|private office|\bdj\b|cowork|salon/i.test(cleaned)) {
    return false;
  }
  if (/^(?:[IVX]{1,4}|\d+)\.\s/.test(cleaned)) return false;
  const letters = cleaned.replace(/[^A-Za-z]/g, "");
  const capitals = cleaned.replace(/[^A-Z]/g, "").length;
  if (letters.length >= 4 && capitals / letters.length > 0.7 && cleaned.split(/\s+/).length <= 6) return false;
  return isReadableTitle(cleaned) && !isFragmentTitle(cleaned);
}

function parsePrintedContents(pages: IndexedPage[]): { title: string; printed: number; contentsPage: number }[] {
  const entries: { title: string; printed: number; contentsPage: number }[] = [];
  const seen = new Set<string>();
  for (const page of pages) {
    if (page.page > 8) break;
    const leaders = (page.text.match(/(?:[.\u2026\u00b7]\s*){3,}/g) ?? []).length;
    if (!/table of contents|\bcontents\b/i.test(page.text) && leaders < 3) continue;
    for (const raw of page.text.split(/\n/)) {
      const line = raw.replace(/\s+/g, " ").trim();
      const match = /^(.{4,90}?)(?:[.\u2026\u00b7]\s*){2,}(\d{1,3})\b/.exec(line);
      if (!match) continue;
      const title = (match[1] ?? "").replace(/[.\u2026\u00b7\s]+$/g, "").trim();
      const printed = Number(match[2]);
      if (!title || !Number.isFinite(printed) || printed < 1 || printed > 200) continue;
      const key = fold(title);
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({ title, printed, contentsPage: page.page });
    }
  }
  return entries;
}

function resolvePrinted(
  entries: { title: string; printed: number; contentsPage: number }[],
  pages: IndexedPage[],
): Highlight[] {
  const located: { title: string; printed: number; page: number }[] = [];
  for (const entry of entries) {
    const page = findTitlePage(entry.title, pages, entry.contentsPage);
    if (page != null) located.push({ title: entry.title, printed: entry.printed, page });
  }
  const offsets = located.map((entry) => entry.page - entry.printed).filter((offset) => offset >= -2 && offset <= 8);
  const offset = mode(offsets);
  const pageCount = pages.reduce((max, page) => Math.max(max, page.page), 0);
  const results: Highlight[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const found = located.find((item) => fold(item.title) === fold(entry.title));
    const page = found?.page ?? (offset == null ? null : entry.printed + offset);
    if (page == null || page < 1 || page > pageCount) continue;
    const key = `${page}|${fold(entry.title)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({ title: entry.title, page });
  }
  return results;
}

function findTitlePage(title: string, pages: IndexedPage[], contentsPage: number): number | null {
  const needle = fold(title).slice(0, 42);
  if (needle.length < 8) return null;
  let best: { page: number; score: number } | null = null;
  for (const page of pages) {
    if (page.page <= contentsPage) continue;
    const head = fold(page.text.slice(0, 500));
    if (!head.includes(needle)) continue;
    const score = head.startsWith(needle) ? 2 : 1;
    if (!best || score > best.score) best = { page: page.page, score };
  }
  return best?.page ?? null;
}

function fallbackHeadings(articles: Article[]): Highlight[] {
  const results: Highlight[] = [];
  const seen = new Set<string>();
  for (const article of articles) {
    if (!keepHighlight(article.title)) continue;
    const key = fold(article.title);
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({ title: article.title.trim(), page: article.pageStart });
  }
  return results;
}

function mode(values: number[]): number | null {
  if (values.length === 0) return null;
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null;
}
