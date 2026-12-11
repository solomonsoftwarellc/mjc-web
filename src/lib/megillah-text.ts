import {
  type Article,
  type EntityKind,
  type Mention,
  type PersonRecord,
  type TocEntry,
  decadeLabel,
  formatIssueDate,
  issueMonth,
  issueYear,
} from "./megillah-public";

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "of", "for", "to", "in", "on", "at", "by",
  "when", "where", "what", "which", "while", "after", "before", "during",
  "their", "there", "these", "those", "have", "been", "were", "was", "will",
  "would", "could", "should", "about", "into", "over", "under", "also", "only",
  "just", "than", "then", "them", "they", "your", "our", "his", "her", "its",
  "not", "but", "are", "you", "all", "any", "can", "may", "one", "two", "day",
  "year", "years", "who", "how", "why", "had", "has", "did", "does",
  "with", "from", "our", "we", "you", "your", "this", "that", "these", "those",
  "megillah", "table", "contents", "page", "pages", "issue", "number", "volume",
  "published", "staff", "editor", "editors", "editorial", "managing", "associate",
  "article", "contributors", "contributor", "board", "report", "committee",
  "youth", "jewish", "community", "mashadi", "new", "york", "great", "neck",
  "photo", "photos", "section", "central", "message", "dear", "sincerely",
  "january", "february", "march", "april", "may", "june", "july", "august",
  "september", "october", "november", "december", "summer", "winter", "spring",
  "fall", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday",
  "sunday", "rabbi", "mr", "mrs", "ms", "dr", "president", "honoring", "special",
  "edition", "cover", "inside", "continued", "advertisement", "disclaimer",
]);

const DICTIONARY: { name: string; kind: EntityKind; re: RegExp }[] = [
  { name: "Israel", kind: "place", re: /\bisrael\b/i },
  { name: "Jerusalem", kind: "place", re: /\bjerusalem\b/i },
  { name: "Great Neck", kind: "place", re: /\bgreat neck\b/i },
  { name: "New York", kind: "place", re: /\bnew york\b/i },
  { name: "Poland", kind: "place", re: /\bpoland\b/i },
  { name: "Auschwitz", kind: "place", re: /\bauschwitz\b/i },
  { name: "Washington", kind: "place", re: /\bwashington\b/i },
  { name: "Gaza", kind: "place", re: /\bgaza\b/i },
  { name: "Syria", kind: "place", re: /\bsyria\b/i },
  { name: "Tehran", kind: "place", re: /\btehran\b/i },
  { name: "Mashhad", kind: "place", re: /\bmashhad\b/i },
  { name: "Long Island", kind: "place", re: /\blong island\b/i },
  { name: "United States", kind: "place", re: /\bunited states\b/i },
  { name: "Tel Aviv", kind: "place", re: /\btel aviv\b/i },
  { name: "Los Angeles", kind: "place", re: /\blos angeles\b/i },
  { name: "New Jersey", kind: "place", re: /\bnew jersey\b/i },
  { name: "UMJCA", kind: "organization", re: /\bUMJCA\b/ },
  { name: "MYC", kind: "organization", re: /\bMYC\b/ },
  { name: "AIPAC", kind: "organization", re: /\bAIPAC\b/ },
  { name: "Mashadi Youth Committee", kind: "organization", re: /mashadi youth committee/i },
  { name: "Shaare Rachamim", kind: "organization", re: /shaare rachamim/i },
  { name: "Shaare Shalom", kind: "organization", re: /shaare shalom/i },
  { name: "Shaare Tova", kind: "organization", re: /shaare tova/i },
  { name: "Ohr Esther", kind: "organization", re: /ohr esther/i },
  { name: "Mashadi Magic", kind: "organization", re: /mashadi magic/i },
  { name: "Angel Fund", kind: "organization", re: /angel fund/i },
  { name: "Branches of Bracha", kind: "organization", re: /branches of bracha/i },
  { name: "Magen Ephraim", kind: "organization", re: /magen ephraim/i },
  { name: "Camp MJC", kind: "organization", re: /camp mjc/i },
  { name: "Talmud Torah", kind: "organization", re: /\btalmud torah\b/i },
  { name: "IVREAD", kind: "organization", re: /\bIVREAD\b/ },
];

const TAG_RULES: { tag: string; re: RegExp }[] = [
  { tag: "engagement", re: /\bengagements?\b|\bengaged\b/i },
  { tag: "wedding", re: /\bwedding|\bmarried\b|\bmarriages?\b/i },
  { tag: "birth", re: /\bbirths?\b|\bborn\b|\bbrit milah\b|\bbaby\b|\bnewborn\b/i },
  {
    tag: "obituary/tribute",
    re: /z["”'״]l|\btribute\b|\bobituary\b|\bin memory\b|\bpassed away\b|\bof blessed memory\b/i,
  },
  { tag: "election", re: /\belections?\b|\belected\b|\bballot\b/i },
  { tag: "trip", re: /\btrips?\b|\bdiscovery trip\b/i },
  {
    tag: "sports",
    re: /\bolympics?\b|\btournament\b|\bchampionship\b|\bmashadi magic\b|\bdouble-?\s*ot\b|\bbasketball\b/i,
  },
  { tag: "Israel", re: /\bisrael|\bjersualem\b|\bjersusalem\b|\bjerusalem\b|\bgaza\b|\bhostage\b|\bidf\b/i },
  {
    tag: "holiday",
    re: /\bpurim\b|\bpesach\b|\bpassover\b|\brosh hashanah\b|\byom kippur\b|\bhanukkah\b|\bchanukah\b|\bsukkot\b|\bshabbat\b|\bshavuot\b/i,
  },
  { tag: "editorial", re: /\beditorial\b|\bfrom the editor\b/i },
  { tag: "interview", re: /\binterview\b/i },
  { tag: "MYC", re: /\bMYC\b|youth committee/i },
  { tag: "UMJCA", re: /\bUMJCA\b/ },
];

const TOC_SKIP =
  /^(table of contents|contents|megillah staff|disclaimer|published by|masthead)$/i;

/** Fold Latin text so transliterations and partial names can match. */
export function fold(input: string): string {
  return foldWithMap(input).folded;
}

export function foldWithMap(input: string): { folded: string; map: number[] } {
  const map: number[] = [];
  let folded = "";
  const source = input.toLowerCase();
  for (let i = 0; i < source.length; i++) {
    const ch = source[i] ?? "";
    const base = ch.normalize("NFD").replace(/\p{M}/gu, "");
    if (/[a-z0-9]/.test(base)) {
      folded += base;
      map.push(i);
    } else if (/\s/.test(ch) || ch === "-" || ch === "'" || ch === "’" || ch === "/") {
      if (!folded.endsWith(" ")) {
        folded += " ";
        map.push(i);
      }
    }
  }
  return applyDigraphs(folded, map);
}

const DIGRAPHS: Record<string, string> = {
  kh: "x",
  ch: "x",
  gh: "g",
  ph: "f",
  oo: "u",
  ou: "u",
  ee: "i",
  aa: "a",
};

function applyDigraphs(folded: string, map: number[]) {
  let out = "";
  const outMap: number[] = [];
  for (let i = 0; i < folded.length; i++) {
    const two = folded.slice(i, i + 2);
    const replacement = DIGRAPHS[two];
    if (replacement && map[i] != null) {
      out += replacement;
      outMap.push(map[i]!);
      i += 1;
      continue;
    }
    const ch = folded[i];
    const origin = map[i];
    if (ch == null || origin == null) continue;
    out += ch;
    outMap.push(origin);
  }
  let collapsed = "";
  const collapsedMap: number[] = [];
  for (let i = 0; i < out.length; i++) {
    if (out[i] === " " && (collapsed.length === 0 || collapsed.endsWith(" "))) continue;
    const origin = outMap[i];
    if (origin == null) continue;
    collapsed += out[i];
    collapsedMap.push(origin);
  }
  if (collapsed.endsWith(" ")) {
    collapsed = collapsed.slice(0, -1);
    collapsedMap.pop();
  }
  return { folded: collapsed, map: collapsedMap };
}

/** Consonant skeleton used to compare Hakimi/Hakimy and Dilamani/Dilmanian. */
export function looseKey(name: string): string {
  const folded = fold(name).replace(/[^a-z]/g, "");
  return folded.replace(/[aeiouy]/g, "").replace(/(.)\1+/g, "$1");
}

function looseToken(token: string) {
  return token.replace(/[aeiouy]/g, "").replace(/(.)\1+/g, "$1");
}

function tokenMatch(a: string, b: string) {
  if (a.length < 3 || b.length < 3) return false;
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  if (shorter.length >= 4 && longer.includes(shorter)) return true;
  if (longer.startsWith(shorter)) return true;
  const la = looseToken(a);
  const lb = looseToken(b);
  if (la.length >= 3 && la === lb) return true;
  if (la.length < 3 || lb.length < 3) return false;
  const [shortKey, longKey] = la.length <= lb.length ? [la, lb] : [lb, la];
  return longKey.startsWith(shortKey) && longKey.length - shortKey.length <= 2;
}

export function namesFuzzyMatch(a: string, b: string): boolean {
  const left = fold(a).split(" ").filter((token) => token.length >= 3);
  const right = fold(b).split(" ").filter((token) => token.length >= 3);
  if (left.length === 0 || right.length === 0) return false;
  return left.some((token) => right.some((other) => tokenMatch(token, other)));
}

export function slugify(input: string): string {
  const slug = fold(input)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const clipped = slug.slice(0, 48);
  return clipped ? clipped : "article";
}

export function extractToc(pages: { page: number; text: string }[]): TocEntry[] {
  const contentsIndexes = pages
    .map((page, index) =>
      /table of contents|\bcontents\b/i.test(page.text) ? index : -1,
    )
    .filter((index) => index >= 0);
  const windows = new Set<number>();
  for (const index of contentsIndexes) {
    windows.add(index);
    if (pages[index + 1]) windows.add(index + 1);
    if (pages[index + 2]) windows.add(index + 2);
  }
  const source = windows.size > 0 ? [...windows].map((index) => pages[index]!) : pages;
  const entries: TocEntry[] = [];
  const seen = new Set<string>();
  for (const page of source) {
    for (const rawLine of page.text.split(/\n/)) {
      const line = rawLine.replace(/\s+/g, " ").trim();
      const match = /^(.+?)(?:[.\u2026\u00b7]\s*){3,}(\d{1,3})\b/.exec(line);
      if (!match) continue;
      const title = cleanTitle(match[1] ?? "");
      const pageNumber = Number(match[2]);
      if (!plausibleTitle(title)) continue;
      if (!Number.isFinite(pageNumber) || pageNumber < 1 || pageNumber > 400) continue;
      const key = `${fold(title)}|${pageNumber}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({ title, page: pageNumber });
    }
  }
  if (entries.length >= 3) return entries;
  return fallbackHeadings(pages);
}

function cleanTitle(value: string) {
  return value
    .replace(/[.\u2026\u00b7\s]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Drop OCR noise and staff-column mashups that are not article titles. */
function plausibleTitle(title: string) {
  if (title.length < 5 || title.length > 90) return false;
  if (TOC_SKIP.test(title)) return false;
  if (/^[^A-Za-z]/.test(title)) return false;
  if (/[|@=<>]/.test(title) || (title.match(/:/g) ?? []).length > 1) return false;
  if (/managing editors|associate editors|editorial staff|table of contents/i.test(title)) return false;
  const words = title.split(/\s+/).filter(Boolean);
  if (words.filter((word) => word.length === 1).length >= 2) return false;
  const letters = (title.match(/\p{L}/gu) ?? []).length;
  const minimum = words.length === 1 ? 5 : 8;
  if (letters < minimum || letters / title.length < 0.55) return false;
  return true;
}

function fallbackHeadings(pages: { page: number; text: string }[]): TocEntry[] {
  const entries: TocEntry[] = [];
  const seen = new Set<string>();
  for (const page of pages) {
    const lines = page.text
      .split(/\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const heading = lines.find((line) => {
      if (/megillah|page\s+\d|number\s+#?\d|published by|disclaimer/i.test(line))
        return false;
      if ((line.match(/\s/g) ?? []).length > 10) return false;
      return plausibleTitle(cleanTitle(line));
    });
    if (!heading) continue;
    const title = cleanTitle(heading);
    const key = fold(title);
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({ title, page: page.page });
    if (entries.length >= 24) break;
  }
  return entries;
}

function articleBody(text: string) {
  return text
    .split("\n")
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed) return false;
      // Running headers and contents leaders mention every subject in the issue.
      if (/^megillah\b/i.test(trimmed)) return false;
      if (/(?:[.\u2026\u00b7]\s*){4,}\d{1,3}\s*$/.test(trimmed)) return false;
      return true;
    })
    .join("\n")
    .slice(0, 4000);
}

export function tagText(title: string, text: string): string[] {
  const body = articleBody(text);
  return TAG_RULES.filter((rule) => {
    if (rule.re.test(title)) return true;
    // A passing z"l or the word "editorial" in a staff list is not the subject.
    if (rule.tag === "obituary/tribute" || rule.tag === "editorial") return false;
    return countMatches(body, rule.re) >= 2;
  }).map((rule) => rule.tag);
}

function countMatches(text: string, pattern: RegExp) {
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  return [...text.matchAll(new RegExp(pattern.source, flags))].length;
}

/** Ads, staff lists, and standing sections are not article titles. */
export function isGenericTitle(title: string) {
  const cleaned = title.trim();
  if (
    /^(staff|editorial|photos?|community news|central board report|mazal tov|private capital|sponsored anonymously|table of contents|contents|disclaimer|advertisement|health & family support|community & social support)$/i.test(
      cleaned,
    )
  ) {
    return true;
  }
  return /board report$/i.test(cleaned) || /committee report$/i.test(cleaned) || /^sponsored\b/i.test(cleaned);
}

export function extractEventDate(text: string, issueDate: string | null): string | null {
  const issue = issueDate ? new Date(issueDate) : null;
  const issueMonthIndex = issue && !Number.isNaN(issue.getTime()) ? issue.getUTCMonth() : null;
  const issueYearNumber = issue && !Number.isNaN(issue.getTime()) ? issue.getUTCFullYear() : null;
  const pattern =
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*((?:19|20)\d{2}))?/gi;
  for (const match of text.matchAll(pattern)) {
    const monthName = (match[1] ?? "").toLowerCase();
    const monthIndex = MONTHS.indexOf(monthName);
    if (monthIndex < 0) continue;
    const day = Math.min(28, Math.max(1, Number(match[2] ?? "1")));
    let year = match[3] ? Number(match[3]) : issueYearNumber;
    if (year == null) continue;
    if (!match[3] && issueMonthIndex != null && monthIndex > issueMonthIndex) {
      year -= 1;
    }
    if (
      match[3] &&
      year === issueYearNumber &&
      monthIndex === issueMonthIndex
    ) {
      continue;
    }
    if (!match[3] && monthIndex === issueMonthIndex) continue;
    const iso = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return iso;
  }
  return null;
}

const NOT_NAMES = new Set([
  "dating", "reading", "empire", "disaster", "chair", "high", "baby", "girls",
  "chicken", "index", "price", "consumer", "medical", "emergency", "certified",
  "development", "ancient", "advanced", "contests", "models", "times", "deep",
  "love", "story", "within", "report", "board", "section", "photos", "humor",
  "advice", "education", "women", "snakes", "return", "message", "committee",
  "youth", "persian", "blue", "sky", "charcoal", "sales", "boost", "free",
  "rides", "year", "community", "through", "endowment", "future", "securing",
  "united", "states", "aviv", "america", "capital", "sponsored", "anonymously",
]);

export function extractAuthors(text: string): string[] {
  const head = text.replace(/\s+/g, " ").slice(0, 500);
  const match =
    /(?:^|\.\s+)[Bb]y[:\s]+(?:(?:Mr|Mrs|Ms|Dr|Rabbi|President)\.?\s+)?([A-Z][a-z'’.-]+(?:\s+[A-Z][a-z'’.-]+){1,2})/.exec(
      head,
    );
  const name = cleanPersonName(match?.[1] ?? "");
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length < 2) return [];
  if (parts.some((part) => part.endsWith("-") || part.length < 2)) return [];
  if (parts.some((part) => STOP_WORDS.has(part.toLowerCase()) || NOT_NAMES.has(part.toLowerCase()))) {
    return [];
  }
  return [name];
}

function cleanPersonName(value: string) {
  return value
    .replace(/\s+z["”'״]l\.?$/i, "")
    .replace(/[.,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function titleCaseToken(value: string) {
  if (/^[A-Z0-9]{2,6}$/.test(value)) return value;
  return value
    .toLowerCase()
    .replace(/(^|[-'’])(\p{L})/gu, (_all, lead: string, ch: string) =>
      `${lead}${ch.toUpperCase()}`,
    );
}

export function extractMentions(pages: { page: number; text: string }[]): Mention[] {
  const mentions: Mention[] = [];
  const seen = new Set<string>();
  const push = (name: string, kind: EntityKind, page: number) => {
    const cleaned = cleanPersonName(name);
    if (cleaned.length < 2) return;
    const key = `${page}|${kind}|${fold(cleaned)}`;
    if (seen.has(key)) return;
    seen.add(key);
    mentions.push({ name: cleaned, kind, page });
  };

  for (const page of pages) {
    const softened = page.text.replace(
      /\b[A-Z]{3,}(?:\s+[A-Z]{3,}){1,2}\b/g,
      (caps) => caps.split(/\s+/).map(titleCaseToken).join(" "),
    );
    for (const entry of DICTIONARY) {
      if (entry.re.test(page.text)) push(entry.name, entry.kind, page.page);
    }
    for (const match of softened.matchAll(
      /\b([A-Z][a-z'’-]{2,}(?:\s+[A-Z][a-z'’-]{2,})?)\s+[Ff]amily\b/g,
    )) {
      const family = cleanPersonName(match[1] ?? "")
        .split(/\s+/)
        .filter((part) => !STOP_WORDS.has(part.toLowerCase()))
        .join(" ");
      if (family) push(`${family} family`, "family", page.page);
    }
    for (const match of softened.matchAll(
      /\b(?:Mr|Mrs|Ms|Dr|Rabbi|President)\.?\s+([A-Z][a-z'’-]{2,}(?:\s+[A-Z][a-z'’-]{2,}){0,2})\b/g,
    )) {
      considerPerson(match[1] ?? "", page.page, push, true);
    }
    for (const match of softened.matchAll(
      /\b([A-Z][a-z'’-]{2,}\s+[A-Z][a-z'’-]{2,})\b/g,
    )) {
      considerPerson(match[1] ?? "", page.page, push, false);
    }
  }
  return mentions.slice(0, 80);
}

function considerPerson(
  raw: string,
  page: number,
  push: (name: string, kind: EntityKind, page: number) => void,
  titled: boolean,
) {
  const name = cleanPersonName(raw);
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length < (titled ? 1 : 2) || parts.length > (titled ? 3 : 2)) return;
  if (parts.some((part) => part.length > 18 || part.endsWith("-") || /(.)\1\1/i.test(part))) return;
  if (
    parts.some((part) => {
      const word = part.toLowerCase().replace(/[.'’]/g, "");
      return STOP_WORDS.has(word) || NOT_NAMES.has(word);
    })
  ) {
    return;
  }
  if (DICTIONARY.some((entry) => fold(entry.name) === fold(name))) return;
  if (!parts.every((part) => /\p{L}/u.test(part))) return;
  push(name, "person", page);
}

function nextTitleOnSameOrLater(sorted: TocEntry[], index: number) {
  return sorted[index + 1]?.title ?? null;
}

/** Keep the words that belong to this title when several articles share a page. */
function excerptForTitle(joined: string, title: string, nextTitle: string | null) {
  const haystack = joined.toLowerCase();
  const needle = title.toLowerCase().slice(0, 40);
  const start = needle.length >= 8 ? haystack.indexOf(needle) : -1;
  if (start < 0) return joined;
  let end = joined.length;
  if (nextTitle) {
    const nextNeedle = nextTitle.toLowerCase().slice(0, 40);
    if (nextNeedle.length >= 8) {
      const nextAt = haystack.indexOf(nextNeedle, start + needle.length);
      if (nextAt > start) end = nextAt;
    }
  }
  const excerpt = joined.slice(start, end).trim();
  return excerpt.length >= 40 ? excerpt : joined;
}

export function buildArticles(input: {
  issue: number;
  issueDate: string | null;
  pages: { page: number; text: string }[];
  toc?: TocEntry[];
}): Article[] {
  const maxPage = input.pages.reduce((max, page) => Math.max(max, page.page), 1);
  const toc = (input.toc ?? extractToc(input.pages)).filter(
    (entry) => entry.page >= 1 && entry.page <= maxPage,
  );
  const ranges = toc.length > 0 ? toc : [{ title: `Issue ${input.issue}`, page: 1 }];
  const sorted = [...ranges].sort((a, b) => a.page - b.page || a.title.localeCompare(b.title));
  const lastPage = input.pages[input.pages.length - 1]?.page ?? maxPage;
  const articles: Article[] = [];
  const usedIds = new Set<string>();

  sorted.forEach((entry, index) => {
    const next = sorted.slice(index + 1).find((item) => item.page > entry.page);
    const pageStart = entry.page;
    const pageEnd = next ? Math.max(pageStart, next.page - 1) : Math.max(pageStart, lastPage);
    const slice = input.pages.filter((page) => page.page >= pageStart && page.page <= pageEnd);
    const joined = slice
      .map((page) => page.text.trim())
      .filter(Boolean)
      .join("\n\n");
    const text = excerptForTitle(joined, entry.title, nextTitleOnSameOrLater(sorted, index)).slice(0, 100_000);
    let id = `${input.issue}-p${pageStart}-${slugify(entry.title)}`;
    if (usedIds.has(id)) id = `${id}-${index + 1}`;
    usedIds.add(id);
    articles.push({
      id,
      issue: input.issue,
      title: entry.title,
      authors: extractAuthors(text),
      pageStart,
      pageEnd,
      issueDate: input.issueDate,
      eventDate: extractEventDate(text, input.issueDate),
      tags: tagText(entry.title, text),
      text,
      mentions: extractMentions(slice),
    });
  });
  return articles;
}

export function collectPeople(articles: Article[]): PersonRecord[] {
  const groups = new Map<string, PersonRecord>();
  for (const article of articles) {
    for (const mention of article.mentions) {
      const key = `${mention.kind}|${fold(mention.name)}`;
      let record = groups.get(key);
      if (!record) {
        record = {
          name: mention.name,
          kind: mention.kind,
          looseKey: looseKey(mention.name),
          aliases: [],
          mentions: [],
        };
        groups.set(key, record);
      }
      if (!record.aliases.includes(mention.name) && mention.name !== record.name) {
        record.aliases.push(mention.name);
      }
      record.mentions.push({
        issue: article.issue,
        articleId: article.id,
        page: mention.page,
        title: article.title,
      });
    }
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Names that show up most often, for an empty search box. */
export function popularPeople(articles: Article[], limit = 8) {
  const merged = new Map<string, { name: string; count: number; best: number; kind: EntityKind }>();
  for (const person of collectPeople(articles)) {
    if (!isSuggestablePerson(person.name, person.kind)) continue;
    const key = looseKey(person.name);
    const count = person.mentions.length;
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, { name: person.name, count, best: count, kind: "person" });
      continue;
    }
    existing.count += count;
    if (count > existing.best) {
      existing.name = person.name;
      existing.best = count;
    }
  }
  return [...merged.values()]
    .filter((person) => person.count >= 3)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map((person) => ({ name: person.name, kind: person.kind }));
}

function isSuggestablePerson(name: string, kind: EntityKind) {
  if (kind !== "person") return false;
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length < 2 || parts.length > 3) return false;
  if (DICTIONARY.some((entry) => entry.kind !== "person" && fold(entry.name) === fold(name))) return false;
  if (
    parts.some((part) => {
      const word = part.toLowerCase().replace(/[.'’]/g, "");
      return STOP_WORDS.has(word) || NOT_NAMES.has(word) || word.length < 2 || /\d/.test(word);
    })
  ) {
    return false;
  }
  const letters = (name.match(/\p{L}/gu) ?? []).length;
  return letters / name.length >= 0.8;
}

export type ArticleEdit = {
  title?: string;
  authors?: string[];
  tags?: string[];
  people?: string[];
};

export function applyArticleEdit(article: Article, edit: ArticleEdit | null | undefined): Article {
  if (!edit) return article;
  const people = edit.people?.map((name) => name.trim()).filter(Boolean);
  return {
    ...article,
    title: edit.title?.trim() ? edit.title.trim() : article.title,
    authors: edit.authors ?? article.authors,
    tags: edit.tags ?? article.tags,
    mentions: people
      ? people.map((name) => ({
          name,
          kind: name.toLowerCase().endsWith(" family")
            ? ("family" as const)
            : (DICTIONARY.find((entry) => fold(entry.name) === fold(name))?.kind ?? "person"),
          page: article.pageStart,
        }))
      : article.mentions,
  };
}

function cleanDisplayText(text: string) {
  return text
    .replace(/[|¦]+/g, " ")
    .replace(/[{}[\]<>]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function snippetAround(text: string, needle: string): string {
  const clean = cleanDisplayText(text);
  if (!clean) return "";
  const { folded, map } = foldWithMap(clean);
  const target = fold(needle);
  const at = target ? folded.indexOf(target) : -1;
  const looseAt = at < 0 ? folded.indexOf(looseKey(needle)) : at;
  const index = at >= 0 ? at : looseAt;
  if (index < 0 || map[index] == null) {
    return clean.slice(0, 180);
  }
  const origin = map[index] ?? 0;
  const from = Math.max(0, origin - 70);
  const to = Math.min(clean.length, origin + Math.max(needle.length, 8) + 90);
  const snippet = clean.slice(from, to).trim();
  return `${from > 0 ? "…" : ""}${snippet}${to < clean.length ? "…" : ""}`;
}

export type SearchHit = {
  articleId: string;
  title: string;
  authors: string[];
  page: number;
  snippet: string;
  tags: string[];
  matchedName?: string;
};

export type SearchGroup = {
  issue: number;
  dateLabel: string;
  decade: string;
  year: number | null;
  items: SearchHit[];
};

export type SearchResponse = {
  suggestions: { name: string; kind: EntityKind }[];
  matchedPeople: string[];
  groups: SearchGroup[];
  total: number;
  offset: number;
};

export function searchArticles(
  articles: Article[],
  options: {
    q?: string;
    tag?: string;
    decade?: string;
    year?: number;
    author?: string;
    limit?: number;
    offset?: number;
  },
): SearchResponse {
  const query = (options.q ?? "").trim();
  const foldedQuery = fold(query);
  const people = collectPeople(articles).filter((person) =>
    isSuggestablePerson(person.name, person.kind),
  );
  const suggestionMap = new Map<string, { name: string; kind: EntityKind; count: number }>();
  if (foldedQuery.length >= 2) {
    for (const person of people) {
      const matches =
        namesFuzzyMatch(query, person.name) ||
        person.aliases.some((alias) => namesFuzzyMatch(query, alias));
      if (!matches || person.mentions.length < 2) continue;
      const key = looseKey(person.name);
      const existing = suggestionMap.get(key);
      if (!existing || person.mentions.length > existing.count) {
        suggestionMap.set(key, {
          name: person.name,
          kind: "person",
          count: (existing?.count ?? 0) + person.mentions.length,
        });
      } else {
        existing.count += person.mentions.length;
      }
    }
  }
  const suggestions = [...suggestionMap.values()]
    .filter((person) => person.count >= 2)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 8)
    .map((person) => ({ name: person.name, kind: person.kind }));

  const matchedPeople = suggestions.map((person) => person.name);
  const authorQuery = fold(options.author ?? "");
  const decade = options.decade && options.decade !== "all" ? options.decade : "";
  const tag = options.tag && options.tag !== "all" ? options.tag : "";

  const best = new Map<string, { hit: SearchHit; issue: number; score: number }>();

  const accept = (article: Article) => {
    if (article.issue === 98 || (isGenericTitle(article.title) && !fold(article.title).includes(foldedQuery))) return false;
    if (tag && !article.tags.includes(tag)) return false;
    if (decade && decadeLabel(article.issueDate) !== decade) return false;
    if (options.year && issueYear(article.issueDate) !== options.year) return false;
    if (
      authorQuery &&
      !article.authors.some((author) => fold(author).includes(authorQuery))
    ) {
      return false;
    }
    return true;
  };

  const consider = (article: Article, hit: SearchHit, score: number) => {
    const key = `${article.issue}|${hit.page}`;
    const current = best.get(key);
    if (!current || score > current.score || (score === current.score && isGenericTitle(current.hit.title) && !isGenericTitle(hit.title))) {
      best.set(key, { hit, issue: article.issue, score });
    }
  };

  for (const article of articles) {
    if (!accept(article)) continue;
    if (!query) {
      if (tag !== "" || decade !== "" || options.year != null || authorQuery !== "") {
        consider(
          article,
          {
            articleId: article.id,
            title: article.title,
            authors: article.authors,
            page: article.pageStart,
            snippet: snippetAround(article.text, article.title),
            tags: article.tags,
          },
          5,
        );
      }
      continue;
    }

    let nameScore = 0;
    let matchedName: string | undefined;
    let matchedPage = article.pageStart;
    for (const mention of article.mentions) {
      if (!namesFuzzyMatch(query, mention.name)) continue;
      nameScore += 8;
      if (!matchedName || isSuggestablePerson(mention.name, mention.kind)) {
        matchedName = mention.name;
        matchedPage = mention.page;
      }
    }
    const titleMatch = fold(article.title).includes(foldedQuery);
    const textMatch =
      titleMatch ||
      fold(article.text).includes(foldedQuery) ||
      article.authors.some((author) => fold(author).includes(foldedQuery));
    if (nameScore === 0 && !textMatch) continue;
    const score = nameScore + (titleMatch ? 30 : 0) + (textMatch ? 10 : 0) + (isGenericTitle(article.title) ? -40 : 15);
    consider(
      article,
      {
        articleId: article.id,
        title: article.title,
        authors: article.authors,
        page: nameScore > 0 ? matchedPage : article.pageStart,
        snippet: snippetAround(article.text ? article.text : article.title, matchedName ?? query),
        tags: article.tags,
        matchedName,
      },
      score,
    );
  }

  const ranked = [...best.values()].sort(
    (a, b) => b.score - a.score || b.issue - a.issue || a.hit.page - b.hit.page,
  );
  const offset = Math.max(0, options.offset ?? 0);
  const pageSize = options.limit ?? 24;
  const window = ranked.slice(offset, offset + pageSize);
  const groups: SearchGroup[] = [];
  for (const row of window) {
    const sample = articles.find((article) => article.issue === row.issue);
    let group = groups.find((item) => item.issue === row.issue);
    if (!group) {
      group = {
        issue: row.issue,
        dateLabel: formatIssueDate(sample?.issueDate),
        decade: decadeLabel(sample?.issueDate),
        year: issueYear(sample?.issueDate),
        items: [],
      };
      groups.push(group);
    }
    group.items.push(row.hit);
  }

  return { suggestions, matchedPeople, groups, total: ranked.length, offset };
}

export type ThrowbackItem = {
  issue: number;
  dateLabel: string;
  title: string;
  detail: string;
  page: number;
  year: number | null;
  kind: "article" | "issue";
};

export function selectThrowbacks(
  issues: { issue: number; releaseDate: string | null; blurb?: string | null }[],
  articles: Article[],
  now = new Date(),
): { fallback: boolean; items: ThrowbackItem[]; socialText: string } {
  const month = now.getUTCMonth();
  const year = now.getUTCFullYear();
  const items: ThrowbackItem[] = [];
  const used = new Set<string>();

  const datedArticles = articles.filter((article) => {
    if (article.issue === 98 || isGenericTitle(article.title)) return false;
    const eventYear = issueYear(article.eventDate);
    const eventMonth = issueMonth(article.eventDate);
    return eventMonth === month && eventYear != null && eventYear < year;
  });
  for (const article of datedArticles) {
    const key = `a:${article.id}`;
    if (used.has(key)) continue;
    used.add(key);
    items.push({
      issue: article.issue,
      dateLabel: formatIssueDate(article.eventDate),
      title: article.title,
      detail: article.authors.length ? `By ${article.authors.join(", ")}` : "",
      page: article.pageStart,
      year: issueYear(article.eventDate),
      kind: "article",
    });
  }

  const monthIssues = issues.filter((issue) => {
    if (issue.issue === 98) return false;
    const issueYearNumber = issueYear(issue.releaseDate);
    return issueMonth(issue.releaseDate) === month && issueYearNumber != null && issueYearNumber < year;
  });
  for (const issue of monthIssues.sort((a, b) => (issueYear(b.releaseDate) ?? 0) - (issueYear(a.releaseDate) ?? 0))) {
    if (items.some((item) => item.issue === issue.issue)) continue;
    const article = articles.find((item) => item.issue === issue.issue && !isGenericTitle(item.title));
    if (article) {
      items.push({
        issue: issue.issue,
        dateLabel: formatIssueDate(issue.releaseDate),
        title: article.title,
        detail: issue.blurb ?? "",
        page: article.pageStart,
        year: issueYear(issue.releaseDate),
        kind: "article",
      });
    } else {
      items.push({
        issue: issue.issue,
        dateLabel: formatIssueDate(issue.releaseDate),
        title: issue.blurb ? `Issue ${issue.issue}` : `Issue ${issue.issue}`,
        detail: issue.blurb ?? "From the Megillah archive.",
        page: 1,
        year: issueYear(issue.releaseDate),
        kind: "issue",
      });
    }
  }

  let chosen = items.slice(0, 4);
  let fallback = false;
  if (chosen.length === 0) {
    fallback = true;
    const pool = issues.filter(
      (issue) =>
        issue.issue !== 98 &&
        (Boolean(issue.blurb) || articles.some((article) => article.issue === issue.issue && !isGenericTitle(article.title))),
    );
    const source = pool.length > 0 ? pool : issues;
    if (source.length > 0) {
      const seed = `${now.getUTCFullYear()}-${now.getUTCMonth()}-${now.getUTCDate()}`;
      let hash = 0;
      for (const char of seed) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
      const issue = source[hash % source.length]!;
      const article = articles.find((item) => item.issue === issue.issue && !isGenericTitle(item.title));
      chosen = [
        {
          issue: issue.issue,
          dateLabel: formatIssueDate(issue.releaseDate),
          title: article?.title ?? `Issue ${issue.issue}`,
          detail: issue.blurb ?? article?.text.slice(0, 180) ?? "From the Megillah archive.",
          page: article?.pageStart ?? 1,
          year: issueYear(issue.releaseDate),
          kind: article ? "article" : "issue",
        },
      ];
    }
  }

  const monthName = now.toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const lines = [
    fallback
      ? `From the Megillah archive (${monthName} ${year})`
      : `Today in Megillah history — ${monthName}`,
    "",
    ...chosen.map(
      (item) =>
        `Issue ${item.issue} (${item.dateLabel}): ${item.title}${item.detail ? ` — ${item.detail}` : ""}\nhttps://www.mashadi.io/megillah/${item.issue}?page=${item.page}`,
    ),
  ];
  return { fallback, items: chosen, socialText: lines.join("\n") };
}
