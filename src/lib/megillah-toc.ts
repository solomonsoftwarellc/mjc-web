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
  const fromToc = fromContents.filter((entry) => keepHighlight(entry.title));
  const seen = new Set(fromToc.map((entry) => fold(entry.title)));
  const filled = [...fromToc];
  if (filled.length < 6) {
    for (const entry of fallbackHeadings(articles)) {
      const key = fold(entry.title);
      if (seen.has(key) || filled.some((item) => item.page === entry.page)) continue;
      seen.add(key);
      filled.push(entry);
      if (filled.length >= 6) break;
    }
  }
  const chosen = (filled.length > 0 ? filled : fallbackHeadings(articles)).slice(0, limit);
  if (chosen.length < 1) return [];
  return chosen
    .map((entry) => {
      const pageText = pages.find((page) => page.page === entry.page)?.text ?? "";
      const title = tidyTitle(preferPageHeading(entry.title, pages, entry.page));
      if (!keepHighlight(title)) return null;
      const author = extractByline(title, pageText);
      return author ? { ...entry, title, author } : { ...entry, title };
    })
    .filter((entry): entry is Highlight => entry != null)
    .slice(0, limit);
}

const TITLE_TAIL = new Set(
  "board photos party east west north south war day days price women men advice education committee youth news report issue megillah corner magic health food israel torah purim shabbat passover victory middle passion matter college community".split(" "),
);

function tidyTitle(title: string) {
  let cleaned = title
    .replace(/\s+/g, " ")
    .replace(/(?:\s+[A-Z][A-Z'-]{3,})+\s*$/, "")
    .replace(/\s+[-–—]\s*$/, "")
    .trim();
  const words = cleaned.split(/\s+/);
  if (words.length >= 5) {
    const tail = words.slice(-2);
    const ordinary = tail.some((word) => TITLE_TAIL.has(word.toLowerCase().replace(/[^a-z]/g, "")));
    if (!ordinary && looksLikeName(tail.join(" "))) cleaned = words.slice(0, -2).join(" ");
  }
  return cleaned;
}

function looksLikeName(text: string) {
  return /^(?:Rabbi|Mr|Mrs|Ms|Dr)\.?\s+[A-Z]/i.test(text) || /^(?:[A-Z][a-z.'’]+)(?:\s+[A-Z][a-z.'’]+){1,3}$/.test(text.trim());
}

function keepHighlight(title: string) {
  const cleaned = tidyTitle(title);
  if (!cleaned || /[,:;&\-–—]$/.test(cleaned) || /^[a-z]\b/.test(cleaned) || /^[^A-Za-z]/.test(cleaned)) return false;
  if (/\d/.test(cleaned)) return false;
  if (SKIP.test(cleaned) || /mazal tov|sponsored anonymously|private capital|private office|\bdj\b|cowork|salon|committe/i.test(cleaned)) {
    return false;
  }
  if (/^(?:[IVX]{1,4}|\d+)\.\s/.test(cleaned)) return false;
  const words = cleaned.split(/\s+/);
  if (words.length < 2 || words.length > 14 || cleaned.length > 90) return false;
  if (/^(?:Rabbi|Mr|Mrs|Ms|Dr)\.?\s/i.test(cleaned)) return false;
  if (/^(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(cleaned) && words.length <= 3) return false;
  if (words.some((word) => /^[a-z]{1,3}$/.test(word) && !/^(a|an|of|to|in|on|or|is|as|at|by|be|do|it|the|and|for|you|our|her|his|its|was|are|but|not|all|can|may|who|how)$/.test(word))) return false;
  if (words.some((word) => /^[A-Z]{2,3}$/.test(word) && !/^(MYC|USA|NYC|CEO|FAQ|DNA|AI|US|UN|UK|NY|NJ|LA)$/.test(word))) return false;
  if (words.some((word) => {
    const letters = word.replace(/[^A-Za-z]/g, "");
    return letters.length > 0 && letters.length <= 2 && !/^(a|an|of|to|in|on|or|is|as|at|by|be|do|it|my|we|he|me|us|un|uk|ny|nj|la|ai)$/i.test(letters);
  })) return false;
  const functionWords = words.filter((word) => /^(the|a|an|of|and|in|for|to|our|you|your|how|what|why|from|with|on|is|are|or|it)$/i.test(word)).length;
  const nameWords = words.filter((word) => /^[A-Z][a-z.'’]{2,}$/.test(word)).length;
  if (nameWords >= 5 && functionWords <= 1) return false;
  if (/ & /.test(cleaned) && functionWords === 0) return false;
  if (words.some((word) => word.length > 3 && word === word.toUpperCase() && /[A-Z]/.test(word))) return false;
  if (/\b(the|a|an|of|and|in|for|to|our|your)\s*$/i.test(cleaned)) return false;
  const letters = cleaned.replace(/[^A-Za-z]/g, "");
  const capitals = cleaned.replace(/[^A-Z]/g, "").length;
  if (letters.length >= 4 && capitals / letters.length > 0.7 && words.length <= 6) return false;
  if (letters.length >= 8) {
    const vowels = letters.match(/[aeiouy]/gi)?.length ?? 0;
    if (vowels / letters.length < 0.28) return false;
  }
  return isReadableTitle(cleaned) && !isFragmentTitle(cleaned);
}

function parsePrintedContents(pages: IndexedPage[]): { title: string; printed: number; contentsPage: number }[] {
  const entries: { title: string; printed: number; contentsPage: number }[] = [];
  const seen = new Set<string>();
  for (const page of pages) {
    if (page.page > 8) break;
    const leaders = (page.text.match(/(?:[.\u2026\u00b7]\s*){3,}/g) ?? []).length;
    if (!/table of contents|\bcontents\b/i.test(page.text) && leaders < 3) continue;
    let buffer = "";
    const lines = page.text.split(/\n/).map((line) => line.replace(/[ \t]+$/g, "")).filter((line) => line.trim().length > 0);
    for (const raw of lines) {
      const pageMatch = /(?:^|\s)(\d{1,2})\s*$/.exec(raw);
      const printed = pageMatch ? Number(pageMatch[1]) : NaN;
      const looksNumbered = Number.isFinite(printed) && printed >= 1 && printed <= 80 && !/\(\d{3}\)/.test(raw);
      const left = (looksNumbered ? raw.slice(0, pageMatch?.index ?? raw.length) : raw)
        .replace(/\s{2,}.*$/, "")
        .replace(/\s+/g, " ")
        .trim();
      if (/megillah staff|editor-in-chief|associate editors|managing editors|copy editor/i.test(left)) continue;
      if (!looksNumbered) {
        if (isContinuation(left) && entries.length > 0 && !buffer) {
          const previous = entries[entries.length - 1];
          if (previous) previous.title = joinTitle(previous.title, left);
          continue;
        }
        if (!looksLikeName(left)) buffer = joinTitle(buffer, left);
        continue;
      }
      const before = left;
      const title = joinTitle(buffer, looksLikeName(before) ? "" : before);
      buffer = "";
      if (!title || title.length < 8) continue;
      const key = fold(title);
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({ title, printed, contentsPage: page.page });
    }
  }
  return entries;
}

function joinTitle(current: string, next: string) {
  const extra = next.replace(/[.\u2026\u00b7\s]+$/g, "").trim();
  if (!extra || /^(megillah|table of contents|contents)$/i.test(extra)) return current;
  if (!current) return extra;
  if (looksLikeName(extra) && current.split(/\s+/).length >= 3) return current;
  if (/[,:&-]$/.test(current) || /^(at|in|of|the|and|a|our|to)$/i.test(extra)) return `${current} ${extra}`;
  if (extra.length <= 24 && !/[.!?]$/.test(current)) return `${current} ${extra}`;
  return current.endsWith(extra) ? current : `${current} ${extra}`;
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
    const resolved = page != null && page <= entry.contentsPage ? (entry.printed > entry.contentsPage ? entry.printed : null) : page;
    if (resolved == null || resolved < 1 || resolved > pageCount) continue;
    const key = `${resolved}|${fold(entry.title)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({ title: preferPageHeading(entry.title, pages, resolved), page: resolved });
  }
  return results;
}

function findTitlePage(title: string, pages: IndexedPage[], contentsPage: number): number | null {
  const needle = fold(title).slice(0, 22);
  if (needle.length < 10) return null;
  for (const page of pages) {
    if (page.page <= contentsPage) continue;
    const heading = pageHeading(page.text);
    if (heading && fold(heading).startsWith(needle.slice(0, 12))) return page.page;
    if (fold(page.text.slice(0, 350)).includes(needle)) return page.page;
  }
  return null;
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

function preferPageHeading(tocTitle: string, pages: IndexedPage[], page: number) {
  const heading = pageHeading(pages.find((item) => item.page === page)?.text ?? "");
  if (!heading || !keepHighlight(heading)) return tocTitle;
  const toc = fold(tocTitle);
  const head = fold(heading);
  const truncated = /[,:&-]$/.test(tocTitle) || /\b(the|a|of|and|in|our|your|to)$/i.test(tocTitle) || tocTitle.split(/\s+/).length <= 3;
  if (head.startsWith(toc.slice(0, Math.min(toc.length, 24))) && head.length > toc.length + 4) return heading;
  if (truncated && toc.length >= 8 && head.includes(toc.slice(0, 12))) return heading;
  if (toc.startsWith(head.slice(0, Math.min(head.length, 18))) && toc.length > head.length + 8) return heading;
  return keepHighlight(tocTitle) ? tidyTitle(tocTitle) : heading;
}

function isContinuation(line: string) {
  const words = line.split(/\s+/);
  return words.length <= 4 && line.length <= 28 && !line.includes(":");
}

function pageHeading(text: string) {
  const lines = text
    .split(/\n/)
    .map((line) => line.replace(/\s{2,}.*$/, "").replace(/\s+/g, " ").trim())
    .filter((line) => line.length >= 2 && !/^\d+$/.test(line));
  let title = "";
  for (const line of lines.slice(0, 8)) {
    const piece = line;
    if (!piece || /^(inspiration|cooking|by)\b/i.test(piece)) {
      if (title) break;
      continue;
    }
    if (/^\d/.test(piece)) continue;
    if (title && piece.split(/\s+/).length === 1 && piece.length < 12) continue;
    if (!/[a-z]/.test(piece) && piece.length < 14) continue;
    if (title && piece.length > 40) {
      const clip = (piece.split(/[“"]/)[0] ?? piece).trim();
      if (clip.length <= 42) title = joinTitle(title, clip);
      break;
    }
    title = joinTitle(title, piece);
    if (/[?!.]$/.test(title)) break;
  }
  const finished = tidyTitle(title);
  return finished && keepHighlight(finished) ? finished : null;
}

function mode(values: number[]): number | null {
  if (values.length === 0) return null;
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null;
}
