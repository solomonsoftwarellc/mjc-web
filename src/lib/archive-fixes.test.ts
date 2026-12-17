import assert from "node:assert/strict";
import { applyTitleFixes } from "./megillah-title-fixes";
import { isLegibleSnippet } from "./snippet-legibility";
import { quickSearch, type QuickIssue, type QuickPerson } from "./quick-search";
import type { CatalogArticle } from "./megillah-catalog";

function article(partial: Partial<CatalogArticle> & Pick<CatalogArticle, "article_id" | "title">): CatalogArticle {
  return {
    issue: 1,
    date: null,
    page_start: 1,
    page_end: 1,
    authors: "",
    contributor_slugs: "",
    topics: "",
    section: "feature-editorials",
    summary: "",
    confidence: "medium",
    ...partial,
  };
}

const fixed = applyTitleFixes(
  [
    article({
      article_id: "79-p2-custom-installation-available-around-the-country",
      title: "Custom Installation Available Around the country, in recent years, real estate developers Unlike many other communities in America, our young",
      summary: "WALL-TO-WALL CARPETING Long Term Care Editorial",
      authors: "",
      issue: 79,
    }),
    article({
      article_id: "64-p3-if-we-assume-that-all-of-these-singles-will-marr",
      title: "If we assume that all of these singles will marry each",
      summary: "If we assume that all of these singles will marry each a > other",
      issue: 64,
    }),
    article({
      article_id: "47-p5-movie-nights-two-movie-night",
      title: "Movie Nights: Two movie night",
      summary: "Recent Activities Movie Nights: Two movie night Youth Committee Report programs wereld",
      issue: 47,
    }),
    article({
      article_id: "44-p1-sample",
      title: "A real title",
      issue: 44,
      date: "1994-07-01T04:00:00.000Z",
    }),
  ],
  (row) => row,
);

assert.equal(fixed.find((row) => row.issue === 79)?.title, "Long Term Care");
assert.equal(fixed.find((row) => row.issue === 79)?.authors, "Mehran Etessami");
assert.equal(/carpet/i.test(fixed.find((row) => row.issue === 79)?.summary ?? "carpet"), false);
assert.equal(fixed.find((row) => row.issue === 64)?.title, "Silent Crisis: The Marriage Equation");
assert.equal(fixed.find((row) => row.issue === 64)?.summary, "");
assert.equal(fixed.find((row) => row.issue === 47)?.title, "Youth Committee Report");
assert.equal(fixed.find((row) => row.issue === 47)?.summary, "");
assert.equal(fixed.find((row) => row.issue === 44)?.date, "1994-04-01T04:00:00.000Z");

assert.equal(isLegibleSnippet("Around the country, developers have been building assisted living facilities for families."), true);
assert.equal(isLegibleSnippet("Recent Activities Movie Nights: Two movie night | sights in Sepember and Novenber"), false);
assert.equal(isLegibleSnippet("Se es Ballroom. Miss Yaghoubi has recently r 2 up # on myself."), false);

const people: QuickPerson[] = [
  { slug: "ismaili-gabriella", name: "Gabriella Ismaili", maiden: "Nassimiha", aliases: ["Gabriella Ismailinow"] },
  { slug: "dilmanian-farrox", name: "Farrokh Dilmanian", maiden: "", aliases: ["Farrox Dilmanian"] },
];
const issues: QuickIssue[] = [
  { issue: 6, date: "January 1984" },
  { issue: 63, date: "January 1999" },
  { issue: 64, date: "April 1999" },
];
const gabriella = quickSearch("Nassimiha", { people, issues });
assert.equal(gabriella.people[0]?.slug, "ismaili-gabriella");
assert.equal(quickSearch("Ismailinow", { people, issues }).people[0]?.slug, "ismaili-gabriella");
assert.equal(quickSearch("Farrox", { people, issues }).people[0]?.slug, "dilmanian-farrox");
assert.deepEqual(
  quickSearch("issue 63", { people, issues }).issues.map((item) => item.issue),
  [63],
);
assert.deepEqual(
  quickSearch("#63", { people, issues }).issues.map((item) => item.issue),
  [63],
);
assert.equal(quickSearch("zionism", { people, issues }).people.length, 0);
assert.equal(quickSearch("zionism", { people, issues }).issues.length, 0);

console.log("archive fixes ok");
