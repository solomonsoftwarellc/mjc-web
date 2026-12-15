import {
  type Article,
  type BlockKind,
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
  if (a === b) return true;
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  // Prefix only: "Hakim" matches "Hakimian". A short piece inside another name does not.
  if (shorter.length >= 4 && longer.startsWith(shorter)) return true;
  const la = looseToken(a);
  const lb = looseToken(b);
  if (la.length >= 3 && la === lb) return true;
  if (la.length < 3 || lb.length < 3) return false;
  const [shortKey, longKey] = la.length <= lb.length ? [la, lb] : [lb, la];
  return longKey.startsWith(shortKey) && longKey.length - shortKey.length <= 2 && shortKey.length >= 3;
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

const BIRTH_TITLE = /\bbirths?\b|\bbrit milah\b|\bnewborn\b|\bbaby\b/i;

export function tagText(title: string, text: string): string[] {
  const body = articleBody(text);
  return TAG_RULES.filter((rule) => {
    if (rule.tag === "obituary/tribute" || rule.tag === "editorial") return rule.re.test(title);
    // "was Born" is a story, not a birth announcement.
    if (rule.tag === "birth") {
      if (BIRTH_TITLE.test(title)) return true;
      return countMatches(body, BIRTH_TITLE) >= 2;
    }
    if (rule.re.test(title)) return true;
    return countMatches(body, rule.re) >= 3;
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

/** Contents pages, ads, donor lists, simcha lists, and mastheads are not articles. */
export function classifyBlock(title: string, text: string): BlockKind {
  const cleaned = title.trim();
  const head = text.slice(0, 700);
  const leaders = (text.match(/(?:[.\u2026\u00b7]\s*){4,}/g) ?? []).length;
  if (/table of contents/i.test(head) || (/\bcontents\b/i.test(head) && leaders >= 2) || leaders >= 5) {
    return "toc";
  }
  if (/^(mazal tov|simchas?|engagements?|births?|community news|letters|classifieds)\b/i.test(cleaned)) {
    return "listing";
  }
  if (/^(contributions|donors|our supporters|sponsor(?:ed)?(?:\s+anonymously)?)\b/i.test(cleaned)) {
    return "sponsor";
  }
  if (/committe/i.test(cleaned) || /committe/i.test(head.slice(0, 280))) return "listing";
  const couples = (text.match(/\s&\s/g) ?? []).length;
  const kin = (text.match(/\b(?:son|daughter) of\b/gi) ?? []).length;
  if (couples >= 4 || kin >= 3) return "listing";
  if (/^(staff|megillah staff|masthead|disclaimer|published by)\b/i.test(cleaned)) return "masthead";
  if (
    /^(sponsored|advertisement|private capital|health & family support|community & social support)\b/i.test(
      cleaned,
    ) ||
    /sponsored anonymously|private capital/i.test(head.slice(0, 180))
  ) {
    return "ad";
  }
  return "article";
}

const NOT_A_NAME = new Set(
  `loan modification discovery trip war zone health philosophy memory preferences vocabulary cosmetic cultures center centre platinum inspiration meeting mecting after real soy junior withheld fake editor anticancer redneck asymmetrical mashadi jewish megillah youth committee board report staff photos photo the and for from with this that name on in of to a an inspection village israel central approached perhaps assembly according different birthplace reputation shits legalizing documentation chadasha god pesach time value makes all ohr magazine share tova`.split(" "),
);

/** Words of a byline, stopping when the next token is a title rather than a name. */
export function clipByline(raw: string, surnames?: ReadonlySet<string>): string | null {
  const stripped = raw
    .replace(/^(?:by|written by)[:\s]+/i, "")
    .replace(/^(?:rabbi|mr|mrs|ms|dr|president)\.?\s+/i, "")
    .replace(/[.,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const kept: string[] = [];
  for (const word of stripped.split(/\s+/)) {
    const plain = word.toLowerCase().replace(/[.'’]/g, "");
    if (!plain || NOT_A_NAME.has(plain) || plain.length < 3) break;
    if (!/^[A-Z][a-z'’-]{2,}$/.test(word)) break;
    if (kept.length === 2 && !surnames?.has(plain)) break;
    kept.push(word);
    if (kept.length === 3) break;
  }
  return kept.length >= 2 ? kept.join(" ") : null;
}

/**
 * A byline from its own line. `fromBy` is a line that started with "By".
 * Without that, the surname has to be one already seen on By-lines.
 */
export function acceptByline(name: string, fromBy: boolean, surnames?: ReadonlySet<string>): boolean {
  if (!cleanByline(name)) return false;
  const parts = name.split(/\s+/);
  if (parts.some((part) => NOT_A_NAME.has(part.toLowerCase().replace(/[.'’]/g, "")))) return false;
  if (fromBy) {
    const last = parts[parts.length - 1]?.toLowerCase() ?? "";
    if (surnames && surnames.size > 0 && !surnames.has(last) && /(?:tion|sion|ment|ing|ness|ville|place)$/i.test(last)) return false;
    return true;
  }
  const last = parts[parts.length - 1]?.toLowerCase() ?? "";
  return Boolean(surnames?.has(last));
}

/** A byline only when it is a clean personal name, not a staff credit. */
export function extractByline(title: string, text: string, surnames?: ReadonlySet<string>): string | null {
  const lines = text
    .split(/\n/)
    .map((line) => line.replace(/\s{2,}.*$/, "").replace(/\s+/g, " ").trim())
    .filter((line) => line.length >= 2);
  for (const line of lines.slice(0, 16)) {
    if (!/^(?:by|written by)\b/i.test(line)) continue;
    const name = clipByline(line, surnames);
    if (name && acceptByline(name, true, surnames)) return name;
  }
  const titleFold = fold(title);
  const at = lines.findIndex((line) => {
    const folded = fold(line);
    return folded === titleFold || (titleFold.length >= 12 && folded.startsWith(titleFold.slice(0, 18)));
  });
  const next = at >= 0 ? lines[at + 1] : undefined;
  if (next) {
    const name = clipByline(next, surnames);
    if (name && acceptByline(name, false, surnames)) return name;
  }
  const authored = extractAuthors(text)[0];
  if (authored) {
    const name = clipByline(authored, surnames);
    if (name && acceptByline(name, true, surnames)) return name;
  }
  return null;
}

export function isCleanByline(name: string) {
  return cleanByline(name);
}

function cleanByline(name: string) {
  if (!/^[A-Z][a-z'’.-]+(?:\s+[A-Z][a-z'’.-]+){1,2}$/.test(name)) return false;
  if (/staff|committee|editor|megillah|board|council|synagogue|organization|magazine/i.test(name)) return false;
  // "God." is a sentence fragment. "M." is a middle initial.
  if (name.split(/\s+/).some((word) => /[.]/.test(word) && word.replace(/[.]/g, "").length > 1)) return false;
  const words = name.toLowerCase().split(/\s+/);
  const common = new Set(
    "creating lasting impact very important special edition community values family career financial goals life market delivering housing young about after before during through under over into more most other such than then them these those what when where which while will would year years your our their this that with from".split(" "),
  );
  if (words.some((word) => common.has(word) || NOT_A_NAME.has(word.replace(/[.'’]/g, "")) || word.replace(/[.'’]/g, "").length < 2 || !/[aeiouy]/.test(word.replace(/[.]/g, "")))) return false;
  return true;
}

const NOT_PHRASES = /^(mazal tov|shabbat shalom|shanah tovah|baruch hashem|yom kippur|rosh hashanah|l['’]?iluy nishmat)$/i;

export function isReadableTitle(title: string) {
  const cleaned = title.replace(/[.…]+$/g, "").trim();
  if (/[:;]$/.test(cleaned) || /\d$/.test(cleaned)) return false;
  if (/[;|]/.test(cleaned) || /^by\b/i.test(cleaned)) return false;
  if (/\b(and|the|of|for|with|a|to|as|at|in|on|or)$/i.test(cleaned)) return false;
  if (cleaned.length < 6 || cleaned.length > 90) return false;
  if (/[|@=<>{}[\]]/.test(cleaned)) return false;
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > 12) return false;
  const short = words.filter((word) => word.replace(/[^A-Za-z]/g, "").length <= 2).length;
  if (short > words.length / 2) return false;
  const alpha = words.map((word) => word.replace(/[^A-Za-z']/g, "")).filter((word) => word.length >= 3);
  if (alpha.length === 0) return false;
  if (alpha.some((word) => /(.)\1\1/i.test(word) || /[bcdfghjklmnpqrstvwxyz]{5,}/i.test(word))) return false;
  if (alpha.filter((word) => /[aeiouy]/i.test(word)).length < Math.ceil(alpha.length * 0.8)) return false;
  const letters = cleaned.replace(/[^A-Za-z]/g, "");
  const capitals = cleaned.replace(/[^A-Z]/g, "").length;
  if (letters.length >= 8 && capitals / letters.length > 0.8) return false;
  const uncapped = alpha.filter(
    (word) => /^[a-z]/.test(word) && !/^(of|the|and|a|to|for|in|on|with|from|by|or|was|were|is|are|as|at|be|an|its|our|their|has|have|been|into|over|after|before|vs)$/.test(word),
  );
  return uncapped.length === 0;
}

export function isFragmentTitle(title: string) {
  const words = title.trim().split(/\s+/);
  if (/^(as|for|and|but|or|the|this|that|with|from|in|on)\b/i.test(title) && words.length > 5) return true;
  return /,\s/.test(title) && words.length > 7;
}

export function goodTitle(title: string) {
  const cleaned = title.trim();
  return isReadableTitle(cleaned) && !isGenericTitle(cleaned) && !isFragmentTitle(cleaned);
}

/** First lines of a page, joined when the headline wraps. Null when nothing readable is there. */
export function headingFromText(text: string): string | null {
  const lines = text
    .split(/\n/)
    .map((line) => line.replace(/\s{2,}.*$/, "").replace(/\s+/g, " ").trim())
    .filter((line) => line.length >= 2 && !/^\d+$/.test(line) && !/^_+$/.test(line));
  if (lines.length < 2) {
    const flat = (lines[0] ?? text).replace(/\s+/g, " ").trim();
    const sentence = flat.split(/(?<=[.!?])\s+/)[0]?.trim() ?? "";
    const candidate = sentence.replace(/[.!]+$/, "").trim();
    return goodTitle(candidate) ? candidate : null;
  }
  const personLine = (line: string) => /^(?:[A-Z][a-z.'’]+)(?:\s+[A-Z][a-z.'’]+){1,2}$/.test(line);
  let title = "";
  for (const line of lines.slice(0, 6)) {
    if (/^(inspiration|cooking|by)\b/i.test(line)) {
      if (title) break;
      continue;
    }
    if (/^\d/.test(line)) continue;
    if (title && goodTitle(title) && (personLine(line) || line.length > 42 || (/^[a-z]/.test(line) && line.split(/\s+/).length > 6))) break;
    if (title && line.split(/\s+/).length === 1 && line.length < 12) continue;
    if (!/[a-z]/.test(line) && line.length < 14) continue;
    if (title && line.length > 42) {
      const clip = (line.split(/[“"]/)[0] ?? line).trim();
      if (clip.length > 0 && clip.length <= 42 && clip.split(/\s+/).length <= 8) {
        title = `${title} ${clip}`.replace(/\s+/g, " ").trim();
      }
      break;
    }
    title = `${title} ${line}`.replace(/\s+/g, " ").trim();
    if (/[?!]$/.test(line) && goodTitle(title.replace(/[.!]+$/, ""))) break;
  }
  const finished = title.replace(/[.!]+$/, "").replace(/\s+/g, " ").trim();
  return goodTitle(finished) ? finished : null;
}

/** Keep the stored title. A "Page N" title is replaced only by a heading that reads as one. */
export function displayTitle(title: string, page: number, heading?: string | null, text?: string) {
  const cleaned = title.replace(/\s+/g, " ").trim();
  const fromText = text ? headingFromText(text) : null;
  const confident = [heading, fromText].find((item) => item && goodTitle(item));
  if (/^page\s+\d+$/i.test(cleaned) && confident) return confident.trim();
  if (cleaned) return cleaned;
  if (confident) return confident.trim();
  return `Page ${page}`;
}

export type SearchPerson = {
  name: string;
  kind: EntityKind;
  count: number;
  keys: string[];
};

export function nameKeys(name: string): string[] {
  return [...new Set(fold(name).split(" ").filter((token) => token.length >= 3))];
}

function headingFor(toc: { title: string; page: number }[], page: number) {
  const match = [...toc]
    .filter((entry) => entry.page <= page && page - entry.page <= 1 && goodTitle(entry.title))
    .at(-1);
  return match?.title ?? null;
}

/** Fields the search route reads instead of folding every page on each query. */
export function compactArticle(article: Article, toc: { title: string; page: number }[] = []): Article {
  const text = article.text.replace(/[\u0590-\u08FF]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 1800);
  const byline = article.authors.length > 0 ? null : extractByline(article.title, article.text);
  const authors = byline ? [byline] : article.authors;
  const mentions = article.mentions.slice(0, 24).map((mention) => ({
    ...mention,
    keys: mention.keys ?? nameKeys(mention.name),
  }));
  return {
    ...article,
    issueDate: article.issueDate,
    authors,
    text,
    tags: tagText(article.title, article.text),
    block: classifyBlock(article.title, article.text),
    mentions,
    heading: article.heading ?? headingFromText(article.text) ?? headingFor(toc, article.pageStart),
    foldedTitle: fold(article.title),
    foldedText: fold(text),
    foldedAuthors: authors.map((author) => fold(author)).join(" "),
  };
}

export function compactPeople(articles: Article[]): { people: SearchPerson[]; popular: { name: string; kind: EntityKind }[] } {
  const merged = new Map<string, { name: string; count: number; best: number }>();
  for (const person of collectPeople(articles)) {
    if (!isSuggestablePerson(person.name, person.kind)) continue;
    const key = looseKey(person.name);
    const count = person.mentions.length;
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, { name: person.name, count, best: count });
      continue;
    }
    existing.count += count;
    if (count > existing.best) {
      existing.name = person.name;
      existing.best = count;
    }
  }
  const people = [...merged.values()]
    .filter((person) => person.count >= 2)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .map((person) => ({
      name: person.name,
      kind: "person" as const,
      count: person.count,
      keys: nameKeys(person.name),
    }));
  return {
    people,
    popular: people
      .filter((person) => person.count >= 3)
      .slice(0, 8)
      .map((person) => ({ name: person.name, kind: person.kind })),
  };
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
  "north", "south", "east", "west", "shore", "prime", "minister", "bar", "mitzvah",
  "york", "jersey", "angeles", "island", "neck", "road", "street", "avenue",
  "city", "county", "village", "school", "center", "centre", "club", "news", "mill",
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
  if (NOT_PHRASES.test(name.replace(/[!.?,]+$/g, "").trim())) return false;
  if (/^(mazal tov|congratulations|happy birthday|shabbat shalom)\b/i.test(name)) return false;
  if (/\b(road|street|avenue|boulevard|drive|lane|highway|plaza|magazine|committee|organization|synagogue|university|temple)\b/i.test(name)) return false;
  if (
    parts.some((part) => {
      const word = part.toLowerCase().replace(/[.'’]/g, "");
      return STOP_WORDS.has(word) || NOT_NAMES.has(word) || word.length < 2 || /\d/.test(word);
    })
  ) {
    return false;
  }
  const letters = (name.match(/\p{L}/gu) ?? []).length;
  if (letters / name.length < 0.8) return false;
  const words = parts.map((part) => part.toLowerCase().replace(/[^a-z]/g, ""));
  return words.some((word) => word.length >= 4);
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
    .replace(/[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+/g, " ")
    .replace(/[|¦]+/g, " ")
    .replace(/[{}[\]<>]+/g, " ")
    .replace(/(?:[.\u2026\u00b7]\s*){3,}/g, " ")
    .replace(/\btable of contents\b/gi, " ")
    .replace(/[—–_]{2,}/g, " ")
    .replace(/(?:\b\p{L}{1,2}\b[\s,.]*){3,}/gu, " ")
    .replace(/\b(?:[A-Za-z]\s+){4,}(?=[A-Za-z]\b)/g, " ")
    .replace(/\b[bcdfghjklmnpqrstvwxyz]{5,}\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sentenceQuality(sentence: string) {
  const letters = sentence.replace(/[^A-Za-z]/g, "");
  if (letters.length < 40) return 0;
  const vowels = (letters.match(/[aeiouy]/gi) ?? []).length;
  if (vowels / letters.length < 0.3) return 0;
  const words = sentence.split(/\s+/);
  if (words.filter((word) => word.length > 2 && word === word.toUpperCase() && /[A-Z]/.test(word)).length > 1) return 0;
  if (words.some((word) => /[A-Z]{4,}/.test(word) || (word.replace(/[^A-Za-z]/g, "").length >= 4 && !/[aeiouy]/i.test(word)))) return 0;
  if ((sentence.match(/\d/g) ?? []).length > 6) return 0;
  return letters.length;
}

function polishSnippet(sentence: string) {
  return sentence
    .replace(/^(?:by:?\s+)?(?:[A-Z][a-z'’.-]+\s+){1,3}(?=[A-Z])/, "")
    .replace(/^by:\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function clipSnippet(sentence: string) {
  const cleaned = sentence.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 220) return cleaned;
  return `${cleaned.slice(0, 210).trim()}…`;
}

function snippetAround(text: string, needle: string): string {
  const clean = cleanDisplayText(text);
  if (!clean) return "";
  const target = fold(needle);
  const parts = clean
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const ranked = parts
    .map((sentence) => polishSnippet(sentence))
    .filter(Boolean)
    .map((sentence) => ({
      sentence,
      quality: sentenceQuality(sentence),
      hit: Boolean(target) && fold(sentence).includes(target),
    }))
    .filter((row) => row.quality > 0);
  const match = ranked.find((row) => row.hit);
  if (match) return clipSnippet(match.sentence);
  if (!target) return ranked[0] ? clipSnippet(ranked[0].sentence) : "";
  return "";
}

export type SearchHit = {
  articleId: string;
  title: string;
  authors: string[];
  page: number;
  snippet: string;
  tags: string[];
  matchedName?: string;
  /** Byline match, or the name shows up in the article. */
  role?: "byline" | "mention";
  topics?: string[];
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
    sort?: "relevance" | "newest" | "oldest";
    people?: SearchPerson[];
  },
): SearchResponse {
  const query = (options.q ?? "").trim();
  const foldedQuery = fold(query);
  const queryTokens = foldedQuery.split(" ").filter((token) => token.length >= 3);
  const suggestionMap = new Map<string, { name: string; kind: EntityKind; count: number }>();
  const suggestFrom = (name: string, kind: EntityKind, count: number, keys: string[]) => {
    if (count < 2) return;
    const hit = queryTokens.some((token) => keys.some((key) => tokenMatch(token, key)));
    if (!hit) return;
    const key = looseKey(name);
    const existing = suggestionMap.get(key);
    if (!existing || count > existing.count) {
      suggestionMap.set(key, { name, kind, count: (existing?.count ?? 0) + count });
    } else {
      existing.count += count;
    }
  };
  if (foldedQuery.length >= 2) {
    if (options.people) {
      for (const person of options.people) suggestFrom(person.name, person.kind, person.count, person.keys);
    } else {
      for (const person of collectPeople(articles)) {
        if (!isSuggestablePerson(person.name, person.kind)) continue;
        suggestFrom(person.name, "person", person.mentions.length, nameKeys(person.name));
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

  const best = new Map<
    string,
    { article: Article; page: number; score: number; matchedName?: string; title: string; role: "byline" | "mention" }
  >();

  const consider = (
    article: Article,
    page: number,
    score: number,
    matchedName: string | undefined,
    title: string,
    role: "byline" | "mention",
  ) => {
    const key = article.id;
    const current = best.get(key);
    if (!current || score > current.score || (score === current.score && !goodTitle(current.title) && goodTitle(title))) {
      best.set(key, { article, page, score, matchedName, title, role });
    }
  };

  for (const article of articles) {
    if (article.issue === 98) continue;
    const foldedTitle = article.foldedTitle ?? fold(article.title);
    if (tag && !article.tags.includes(tag)) continue;
    if (decade && decadeLabel(article.issueDate) !== decade) continue;
    if (options.year && issueYear(article.issueDate) !== options.year) continue;
    if (authorQuery && !(article.foldedAuthors ?? article.authors.map((author) => fold(author)).join(" ")).includes(authorQuery)) {
      continue;
    }
    if (!query) {
      if (!goodTitle(article.title)) continue;
      if (tag !== "" || decade !== "" || options.year != null || authorQuery !== "") {
        consider(article, article.pageStart, 5, undefined, displayTitle(article.title, article.pageStart, article.heading, article.text), "mention");
      }
      continue;
    }

    let nameScore = 0;
    let matchedName: string | undefined;
    let matchedPage = article.pageStart;
    for (const mention of article.mentions) {
      const keys = mention.keys ?? nameKeys(mention.name);
      if (!queryTokens.some((token) => keys.some((key) => tokenMatch(token, key)))) continue;
      nameScore += 8;
      if (!matchedName || isSuggestablePerson(mention.name, mention.kind)) {
        matchedName = mention.name;
        matchedPage = mention.page;
      }
    }
    const foldedText = article.foldedText ?? fold(article.text);
    const foldedAuthors = article.foldedAuthors ?? article.authors.map((author) => fold(author)).join(" ");
    const titleMatch = foldedQuery.length > 0 && foldedTitle.includes(foldedQuery);
    const block = classifyBlock(article.title, article.text);
    if (block !== "article" && !titleMatch) continue;
    const bylineHit =
      article.authors.some((author) => namesFuzzyMatch(query, author)) ||
      (foldedAuthors.length > 0 && foldedAuthors.includes(foldedQuery));
    const textMatch = titleMatch || foldedText.includes(foldedQuery) || bylineHit;
    if (nameScore === 0 && !textMatch) continue;
    const role = bylineHit ? "byline" : "mention";
    const score =
      (bylineHit ? 80 : 0) +
      nameScore +
      (titleMatch ? 30 : 0) +
      (textMatch ? 10 : 0) +
      (goodTitle(article.title) ? 15 : -40) +
      (block === "article" ? 0 : -200);
    consider(
      article,
      bylineHit ? article.pageStart : nameScore > 0 ? matchedPage : article.pageStart,
      score,
      matchedName,
      displayTitle(article.title, bylineHit ? article.pageStart : nameScore > 0 ? matchedPage : article.pageStart, article.heading, article.text),
      role,
    );
  }

  const ranked = [...best.values()].sort((a, b) => {
    const roleRank = (role: "byline" | "mention") => (role === "byline" ? 1 : 0);
    if (options.sort === "newest") return b.article.issue - a.article.issue || roleRank(b.role) - roleRank(a.role) || b.score - a.score;
    if (options.sort === "oldest") return a.article.issue - b.article.issue || roleRank(b.role) - roleRank(a.role) || b.score - a.score;
    return roleRank(b.role) - roleRank(a.role) || b.score - a.score || b.article.issue - a.article.issue || a.page - b.page;
  });
  const offset = Math.max(0, options.offset ?? 0);
  const pageSize = options.limit ?? 24;
  const window = ranked.slice(offset, offset + pageSize);
  const groups: SearchGroup[] = [];
  for (const row of window) {
    let group = groups.find((item) => item.issue === row.article.issue);
    if (!group) {
      group = {
        issue: row.article.issue,
        dateLabel: formatIssueDate(row.article.issueDate),
        decade: decadeLabel(row.article.issueDate),
        year: issueYear(row.article.issueDate),
        items: [],
      };
      groups.push(group);
    }
    group.items.push({
      articleId: row.article.id,
      title: row.title,
      authors: row.article.authors,
      page: row.page,
      snippet: snippetAround(row.article.text ? row.article.text : row.article.title, row.matchedName ?? query),
      tags: row.article.tags,
      matchedName: row.matchedName,
      role: row.role,
    });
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

  const blurbOf = new Map(issues.map((issue) => [issue.issue, issue.blurb]));
  const headline = (title: string, issue: number, page: number) => {
    if (goodTitle(title)) return title;
    const blurb = blurbOf.get(issue)?.trim();
    return blurb ? blurb : `Issue ${issue}, page ${page}`;
  };

  const datedArticles = articles.filter((article) => {
    if (article.issue === 98) return false;
    const eventYear = issueYear(article.eventDate);
    const eventMonth = issueMonth(article.eventDate);
    return eventMonth === month && eventYear != null && eventYear < year;
  });
  for (const article of datedArticles) {
    const key = `a:${article.id}`;
    if (used.has(key)) continue;
    used.add(key);
    const title = headline(article.title, article.issue, article.pageStart);
    if (items.some((item) => item.issue === article.issue && item.title === title)) continue;
    items.push({
      issue: article.issue,
      dateLabel: formatIssueDate(article.eventDate),
      title,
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
    const article = articles.find(
      (item) =>
        item.issue === issue.issue &&
        isReadableTitle(item.title) &&
        !isGenericTitle(item.title) &&
        !isFragmentTitle(item.title),
    );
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
        title: issue.blurb?.trim() ? issue.blurb : `Issue ${issue.issue}`,
        detail: "From the Megillah archive.",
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
      const article = articles.find(
        (item) =>
          item.issue === issue.issue &&
          isReadableTitle(item.title) &&
          !isGenericTitle(item.title) &&
          !isFragmentTitle(item.title),
      );
      chosen = [
        {
          issue: issue.issue,
          dateLabel: formatIssueDate(issue.releaseDate),
          title: article ? article.title : headline(`Issue ${issue.issue}`, issue.issue, 1),
          detail: issue.blurb ?? "From the Megillah archive.",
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
      : `This Month in Megillah history — ${monthName}`,
    "",
    ...chosen.map(
      (item) =>
        `Issue ${item.issue} (${item.dateLabel}): ${item.title}${item.detail ? ` — ${item.detail}` : ""}\nhttps://www.mashadi.io/megillah/${item.issue}?page=${item.page}`,
    ),
  ];
  return { fallback, items: chosen, socialText: lines.join("\n") };
}
