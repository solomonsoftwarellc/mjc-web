import assert from "node:assert/strict";
import { classifySection, personQueryMatches, photoGroupOf, photoYearOf, searchEntities } from "./megillah-sections";
import { contributorsFromCatalog } from "./megillah-contributors";

const articles = [
  { title: "Peace In Our Time", authors: "Mehran Etessami", issue: 104, date: "2024-01-01T05:00:00.000Z", page_start: 6, summary: "", topics: "opinion", section: "editorials-opinion" },
  { title: "College Days", authors: "Janet Etessami", issue: 80, date: "2004-01-01T05:00:00.000Z", page_start: 4, summary: "", topics: "youth-education", section: "education-youth" },
  { title: "The Challenges that Loom", authors: "Eddie Levian", issue: 100, date: "2022-03-01T05:00:00.000Z", page_start: 5, summary: "", topics: "opinion", section: "editorials-opinion" },
  { title: "A note", authors: "Edmond Levian", issue: 66, date: "1999-10-01T04:00:00.000Z", page_start: 8, summary: "", topics: "community-news", section: "community-news" },
  { title: "Issue 97 reunion", authors: "", issue: 90, date: "2010-01-01T05:00:00.000Z", page_start: 2, summary: "", topics: "community-news", section: "community-news" },
];
const merges = [{ canonical: "Eddie Levian", aliases: ["Edmond Levian"] }];
const people = contributorsFromCatalog(articles, merges);
const eddie = people.find((person) => person.name === "Eddie Levian");
assert.ok(eddie);
assert.equal(personQueryMatches(eddie, "Eddie Levian"), true);
assert.equal(personQueryMatches(eddie, "Edmond Levian"), true);
assert.equal(personQueryMatches(eddie, "Mehran Etessami"), false);

const full = searchEntities(articles, { q: "Mehran Etessami", merges });
assert.deepEqual(full.people.map((person) => person.name), ["Mehran Etessami"]);
assert.equal(full.people.some((person) => person.name === "Janet Etessami"), false);

const surname = searchEntities(articles, { q: "Etessami", merges });
assert.deepEqual(surname.people.map((person) => person.name).sort(), ["Janet Etessami", "Mehran Etessami"]);
assert.equal(surname.articles.length, 0);

const issue = searchEntities(articles, { q: "Issue 104", merges });
assert.equal(issue.issues[0]?.issue, 104);
assert.equal(issue.people.length, 0);

const topic = searchEntities(articles, { q: "Feature", merges });
assert.ok(topic.topics.some((item) => item.name === "Featured Articles" && item.kind === "section"));

const humor = searchEntities(articles, { q: "Humor", merges });
assert.ok(humor.topics.some((item) => item.name === "Humor" && item.kind === "section"));

const maidenArticles = [
  ...articles,
  { title: "A letter home", authors: "Jane Cohen", issue: 40, date: "1992-01-01T05:00:00.000Z", page_start: 4, summary: "", topics: "", section: "feature-editorials" },
  { title: "After the wedding", authors: "Jane Etessami", issue: 70, date: "2002-01-01T05:00:00.000Z", page_start: 6, summary: "", topics: "", section: "feature-editorials" },
];
const maidenMerges = [...merges, { canonical: "Jane Etessami", aliases: ["Jane Cohen"] }];
const byMaiden = searchEntities(maidenArticles, {
  q: "Jane Cohen",
  merges: maidenMerges,
  maidens: [{ slug: "etessami-jane", maidenName: "Jane Cohen" }],
});
assert.deepEqual(byMaiden.people.map((person) => person.name), ["Jane Etessami"]);
assert.equal(byMaiden.people.some((person) => person.name === "Janet Etessami"), false);
const byMarried = searchEntities(maidenArticles, { q: "Jane Etessami", merges: maidenMerges, maidens: [{ slug: "etessami-jane", maidenName: "Jane Cohen" }] });
assert.deepEqual(byMarried.people.map((person) => person.name), ["Jane Etessami"]);

assert.equal(classifySection({ title: "World News Update: The War on Iran" }), "israel-news");
assert.equal(classifySection({ title: "Names of Hostages" }), "israel-news");
assert.equal(classifySection({ title: "MYC Israel Discovery Trip Photos", pageText: " " }), "photos");
assert.equal(classifySection({ title: "Recap of the 2025 Israel Discovery Trip", pageText: "The group spent the week in Jerusalem and Tel Aviv. ".repeat(40) }), "community-updates");
assert.equal(classifySection({ title: "Mashadi Youth Volunteer Trip to Israel", pageText: "We volunteered in the south. ".repeat(30) }), "community-updates");
assert.equal(classifySection({ title: "A Mother's Letter from Israel" }), "feature-editorials");
assert.equal(classifySection({ title: "Fake Letters to the Fake Editor" }), "humor");
assert.equal(classifySection({ title: "The Party Problem: How to Remake Mashadi Weddings?" }), "feature-editorials");
assert.equal(classifySection({ title: "Youth Committee Report" }), "community-updates");
assert.equal(classifySection({ title: "MYC Winter Trip Photos" }), "photos");
assert.equal(classifySection({ title: "Community Bar Mitzvah in Jerusalem" }), "photos");
assert.equal(classifySection({ title: "Community Bar Mitzvah Trip Recap" }), "community-updates");
assert.equal(photoGroupOf("MYC Winter Trip Photos"), "winter-trip");
assert.equal(photoGroupOf("MYC S'winter Trip to Greek Peak"), "winter-trip");
assert.equal(photoGroupOf("MYC Purim Party"), "myc-purim");
assert.equal(photoGroupOf("MYC & Friendship Circle Purim Carnival Photos"), "myc-purim");
assert.equal(photoGroupOf("Gallery: Bat Mitzvah Jamaati: August 2022"), "jamaati");
assert.equal(photoGroupOf("Community Bar Mitzvah in Jerusalem"), "bar-mitzvah-trip");
assert.equal(photoGroupOf("MYC Israel Discovery Trip Photos"), "discovery-trip");
assert.equal(photoGroupOf("Recap of the 2025 Israel Discovery Trip"), "other");
assert.equal(photoGroupOf("MYC Summer Trip: Camp Seneca"), "seneca");
assert.equal(photoGroupOf("Senior Club Picnic"), "other");
assert.equal(photoYearOf("Gallery: Bat Mitzvah Jamaati: August 2022", "2022-09-01T04:00:00.000Z"), 2022);
assert.equal(photoYearOf("MYC Summer Trip", "2023-04-01T04:00:00.000Z", 102, 22), 2022);
assert.equal(photoYearOf("Community Bar Mitzvah in Jerusalem", "2025-02-01T05:00:00.000Z", 105, 37), 2024);
assert.equal(photoYearOf("Bat Mitzvah Jamaati", "2026-06-01T04:00:00.000Z", 107, 38), 2025);
assert.equal(photoYearOf("MYC Winter Trip", "2026-06-01T04:00:00.000Z", 107, 50), 2026);

const ellaArticles = [
  { title: "March For Israel in Washington D.C.", authors: "Ella Hakimian", issue: 104, date: "2024-04-01T04:00:00.000Z", page_start: 28, summary: "", topics: "", section: "israel-news" },
];
const ellaMerges = [{ canonical: "Ella Aziz", aliases: ["Ella Hakimian"] }];
const ellaMaiden = [{ slug: "aziz-ella", maidenName: "Hakimian" }];
const ellaByMaiden = searchEntities(ellaArticles, { q: "Ella Hakimian", merges: ellaMerges, maidens: ellaMaiden });
assert.deepEqual(ellaByMaiden.people.map((person) => person.name), ["Ella Aziz"]);
const ellaByMarried = searchEntities(ellaArticles, { q: "Ella Aziz", merges: ellaMerges, maidens: ellaMaiden });
assert.deepEqual(ellaByMarried.people.map((person) => person.name), ["Ella Aziz"]);
assert.equal(ellaByMarried.people.some((person) => person.name === "Ella Hakimian"), false);

const pamelaMerges = [{ canonical: "Pamela Kashanian", aliases: ["Pamela Kashi"] }];
const pamelaMaiden = [{ slug: "kashanian-pamela", maidenName: "Kashi" }];
const pamelaArticles = [
  { title: "A fashion show", authors: "Pamela Kashi", issue: 64, date: "1999-04-01T05:00:00.000Z", page_start: 15, summary: "", topics: "", section: "feature-editorials" },
];
const byKashi = searchEntities(pamelaArticles, { q: "Pamela Kashi", merges: pamelaMerges, maidens: pamelaMaiden });
assert.deepEqual(byKashi.people.map((person) => person.name), ["Pamela Kashanian"]);
const byKashanian = searchEntities(pamelaArticles, { q: "Pamela Kashanian", merges: pamelaMerges, maidens: pamelaMaiden });
assert.deepEqual(byKashanian.people.map((person) => person.name), ["Pamela Kashanian"]);
assert.equal(contributorsFromCatalog([{ title: "Shavuot", authors: "God. In Pesach", issue: 10, date: "1984-06-01T04:00:00.000Z", page_start: 5, summary: "", topics: "" }]).length, 0);
assert.equal(contributorsFromCatalog([{ title: "Permit", authors: "Time Value", issue: 45, date: "1994-07-01T04:00:00.000Z", page_start: 1, summary: "", topics: "" }]).length, 0);

console.log("megillah-sections tests passed");
