import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildArticles, collectPeople, extractToc } from "../src/lib/megillah-text";
import type { IssueIndex } from "../src/lib/megillah-public";

const dir = path.join(process.cwd(), "data", "megillah-index");
const files = (await readdir(dir)).filter((file) => file.endsWith(".json"));
const articles = [];
for (const file of files) {
  const record = JSON.parse(await readFile(path.join(dir, file), "utf8")) as IssueIndex;
  record.toc = extractToc(record.pages);
  record.articles = buildArticles({
    issue: record.issue,
    issueDate: record.releaseDate,
    pages: record.pages,
    toc: record.toc,
  });
  await writeFile(path.join(dir, file), JSON.stringify(record, null, 2));
  articles.push(...record.articles);
  console.log(file, record.articles.length);
}
await writeFile(
  path.join(process.cwd(), "data", "megillah-people.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), people: collectPeople(articles) }, null, 2),
);
console.log("people", collectPeople(articles).length);
