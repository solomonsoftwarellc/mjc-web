import assert from "node:assert/strict";
import { personQueryMatches, searchEntities } from "./megillah-sections";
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

const topic = searchEntities(articles, { q: "Torah", merges, topics: [{ slug: "torah-holidays", name: "Torah & Holidays" }] });
assert.ok(topic.topics.some((item) => item.name === "Torah & Holidays" && item.kind === "topic"));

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

console.log("megillah-sections tests passed");
