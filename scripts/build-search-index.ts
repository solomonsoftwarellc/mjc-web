import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { compactArticle, compactPeople } from "../src/lib/megillah-text";
import type { IssueIndex } from "../src/lib/megillah-public";

const dir = path.join(process.cwd(), "data", "megillah-index");
const files = (await readdir(dir)).filter((file) => file.endsWith(".json"));
const articles = [];
for (const file of files) {
  try {
    const record = JSON.parse(await readFile(path.join(dir, file), "utf8")) as IssueIndex;
    for (const article of record.articles) {
      articles.push(compactArticle({ ...article, issueDate: article.issueDate ?? record.releaseDate }, record.toc));
    }
  } catch {
    console.log("skip", file);
  }
}
const { people, popular } = compactPeople(articles);
await writeFile(
  path.join(process.cwd(), "data", "megillah-search.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), articles, people, popular }),
);
console.log("search articles", articles.length, "people", people.length);
