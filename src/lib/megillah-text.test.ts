import assert from "node:assert/strict";
import { acceptByline, buildArticles, displayTitle, extractToc, isReadableTitle, namesFuzzyMatch, searchArticles } from "./megillah-text";

const tocPage = `
TABLE OF CONTENTS
The Return of Megillah …………………………..… 3
A Message from the Youth Committee ………….... 3
Overcoming the Snakes ………….......................... 4
College Education & Mashadi Women ………..… 4
Engagements ………………………………………. 19
A Tribute to Mrs. Behnaz Dilmanian …………… 12
`.trim();

const toc = extractToc([
  { page: 1, text: "Megillah Number 100" },
  { page: 2, text: tocPage },
]);
assert.ok(toc.some((entry) => entry.title.startsWith("The Return of Megillah") && entry.page === 3));
assert.ok(toc.some((entry) => entry.title === "Engagements" && entry.page === 19));
assert.ok(toc.some((entry) => /Dilmanian/.test(entry.title)));

assert.equal(namesFuzzyMatch("Hakimi", "Hakimy"), true);
assert.equal(namesFuzzyMatch("Dilamani", "Dilmanian"), true);
assert.equal(namesFuzzyMatch("Hakim", "Kayla Hakimian"), true);
assert.equal(namesFuzzyMatch("Lev", "Orange"), false);
assert.equal(namesFuzzyMatch("Dilmanian", "Ania Nassimi"), false);
assert.equal(isReadableTitle("Memories of the Yom Kippur War"), true);
assert.equal(isReadableTitle("vga MR OE eee. em"), false);
assert.equal(isReadableTitle("ss EEE EEE"), false);
assert.equal(isReadableTitle("The Housing Crisis:"), false);
assert.equal(displayTitle("Page 4", 4, "Community Values"), "Community Values");
assert.equal(displayTitle("vga MR OE eee. em", 4, "Community Values"), "vga MR OE eee. em");
assert.equal(displayTitle("Staff", 11), "Staff");
assert.equal(displayTitle("Page 11", 11), "Page 11");
assert.equal(acceptByline("Shira Chadasha", true), false);

const articles = buildArticles({
  issue: 100,
  issueDate: "2022-03-01T05:00:00.000Z",
  toc,
  pages: [
    { page: 2, text: tocPage },
    {
      page: 3,
      text: "The Return of Megillah\nBy Adam Etessami\nWelcome back. The Hakimian family celebrated the return.",
    },
    {
      page: 12,
      text: "A Tribute to Mrs. Behnaz Dilmanian z\"l\nShe was remembered in Great Neck.",
    },
    {
      page: 19,
      text: "Engagements\nKayla Hakimian and Michael Livi\nThe Hakimian family celebrated.",
    },
  ],
});

const tribute = articles.find((article) => /Dilmanian/.test(article.title));
assert.ok(tribute);
assert.ok(tribute.tags.includes("obituary/tribute"));
assert.ok(tribute.mentions.some((mention) => mention.name.includes("Dilmanian")));

const engagements = articles.find((article) => article.title === "Engagements");
assert.ok(engagements?.tags.includes("engagement"));
assert.ok(
  engagements?.mentions.some(
    (mention) => mention.kind === "family" && /Hakimian/.test(mention.name),
  ),
);

const results = searchArticles(articles, { q: "Hakimy" });
assert.ok(results.groups.some((group) => group.issue === 100));
assert.ok(
  results.matchedPeople.some((name) => /Hakimian/i.test(name)) ||
    results.groups.some((group) =>
      group.items.some((item) => /Hakimian/i.test(item.matchedName ?? "") || /Hakimian/i.test(item.snippet)),
    ),
);

console.log("megillah-text tests passed");
