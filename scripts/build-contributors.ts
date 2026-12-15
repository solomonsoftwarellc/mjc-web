import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { IssueIndex } from "../src/lib/megillah-public";
import { groupBylines, type BylineRow } from "../src/lib/megillah-contributors";
import { classifyBlock, extractByline, isCleanByline } from "../src/lib/megillah-text";

const dir = path.join(process.cwd(), "data", "megillah-index");
const files = (await readdir(dir)).filter((file) => file.endsWith(".json"));
const rows: BylineRow[] = [];
for (const file of files) {
  let record: IssueIndex;
  try {
    record = JSON.parse(await readFile(path.join(dir, file), "utf8")) as IssueIndex;
  } catch {
    console.log("skip", file);
    continue;
  }
  for (const article of record.articles) {
    if (classifyBlock(article.title, article.text) !== "article") continue;
    const fromAuthor = article.authors.find((name) => isCleanByline(name));
    const author = fromAuthor ?? extractByline(article.title, article.text);
    if (!author) continue;
    const snippet = article.text.replace(/\s+/g, " ").trim().slice(0, 180);
    rows.push({
      author,
      title: article.title.trim(),
      issue: record.issue,
      issueDate: article.issueDate ?? record.releaseDate,
      page: article.pageStart,
      snippet,
    });
  }
}
const contributors = groupBylines(rows);
await writeFile(
  path.join(process.cwd(), "data", "megillah-contributors.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), contributors }),
);
console.log("contributors", contributors.length, "articles", rows.length);
console.log(contributors.slice(0, 8).map((person) => `${person.name} (${person.count})`).join(" | "));
