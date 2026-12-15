import { readFileSync, writeFileSync } from "node:fs";
import { toCsv, type CatalogArticle } from "../src/lib/megillah-catalog";
import { classifySection, SECTIONS } from "../src/lib/megillah-sections";
import { firestoreCommit, firestoreQuery } from "../src/lib/firestore-rest";

const catalogPath = "data/megillah-articles.json";
const catalog = JSON.parse(readFileSync(catalogPath, "utf8")) as { generatedAt?: string; articles: CatalogArticle[] };
const counts = new Map<string, number>();
for (const article of catalog.articles) {
  article.section = classifySection(article);
  counts.set(article.section, (counts.get(article.section) ?? 0) + 1);
}
writeFileSync(catalogPath, JSON.stringify({ ...catalog, generatedAt: new Date().toISOString() }, null, 2));
writeFileSync("data/megillah-articles.csv", toCsv(catalog.articles));
writeFileSync("data/megillah-sections.json", JSON.stringify({ sections: SECTIONS }, null, 2));
for (const section of SECTIONS) console.log(`${section.slug} ${counts.get(section.slug) ?? 0}`);
console.log("classified", catalog.articles.length);

const live = await firestoreQuery({ collectionId: "megillahArticles", limit: 3000 });
const byId = new Map(catalog.articles.map((article) => [article.article_id, article.section]));
const writes = live
  .filter((row) => byId.has(row.id) && row.data.section !== byId.get(row.id))
  .map((row) => ({
    collectionId: "megillahArticles",
    id: row.id,
    data: { section: byId.get(row.id) ?? "community-news" },
    mask: ["section"],
  }));
for (let i = 0; i < writes.length; i += 400) {
  await firestoreCommit(writes.slice(i, i + 400));
  console.log("committed", Math.min(i + 400, writes.length), "of", writes.length);
}
console.log("firestore section patches", writes.length, "live", live.length);
