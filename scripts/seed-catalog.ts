import { readFileSync } from "node:fs";
import path from "node:path";
import { firestoreCommit } from "../src/lib/firestore-rest";
import type { CatalogArticle, TopicDef } from "../src/lib/megillah-catalog";

const root = process.cwd();
const articles = (
  JSON.parse(readFileSync(path.join(root, "data", "megillah-articles.json"), "utf8")) as {
    articles: CatalogArticle[];
  }
).articles;
const topics = JSON.parse(readFileSync(path.join(root, "data", "megillah-topics.json"), "utf8")) as TopicDef[];

const writes = [
  ...topics.map((topic) => ({
    collectionId: "megillahTopics",
    id: topic.slug,
    data: { name: topic.name, color: topic.color, description: topic.description, deleted: false },
  })),
  ...articles.map((article) => ({
    collectionId: "megillahArticles",
    id: article.article_id,
    data: {
      issue: article.issue,
      date: article.date ?? "",
      pageStart: article.page_start,
      pageEnd: article.page_end,
      title: article.title,
      authors: article.authors,
      contributorSlugs: article.contributor_slugs,
      topics: article.topics.split(";").filter(Boolean),
      summary: article.summary,
      confidence: article.confidence,
      reviewed: false,
      editedBy: "",
      editedAt: "",
    },
  })),
];

for (let i = 0; i < writes.length; i += 400) {
  const batch = writes.slice(i, i + 400);
  await firestoreCommit(batch);
  console.log("committed", i + batch.length, "of", writes.length);
}
console.log("seeded", articles.length, "articles and", topics.length, "topics");
