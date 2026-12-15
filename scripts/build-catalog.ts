import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { catalogRow, toCsv } from "../src/lib/megillah-catalog";
import { groupBylines, type BylineRow } from "../src/lib/megillah-contributors";
import type { IssueIndex } from "../src/lib/megillah-public";
import { classifyBlock, extractByline, isCleanByline } from "../src/lib/megillah-text";

const dir = path.join(process.cwd(), "data", "megillah-index");
const files = (await readdir(dir)).filter((file) => file.endsWith(".json"));
const rows = [];
const bylines: BylineRow[] = [];
for (const file of files) {
  let record: IssueIndex;
  try {
    record = JSON.parse(await readFile(path.join(dir, file), "utf8")) as IssueIndex;
  } catch {
    console.log("skip", file);
    continue;
  }
  if (record.issue === 98) continue;
  for (const article of record.articles) {
    if (classifyBlock(article.title, article.text) !== "article") continue;
    const row = catalogRow(article, record.releaseDate);
    rows.push(row);
    const author = article.authors.find((name) => isCleanByline(name)) ?? extractByline(article.title, article.text);
    if (author && isCleanByline(author)) {
      bylines.push({
        author,
        title: row.title,
        issue: row.issue,
        issueDate: row.date,
        page: row.page_start,
        snippet: row.summary || article.text.replace(/\s+/g, " ").trim().slice(0, 180),
        topics: row.topics.split(";").filter(Boolean),
      });
    }
  }
}
rows.sort((a, b) => a.issue - b.issue || a.page_start - b.page_start);
const contributors = groupBylines(bylines);
await writeFile(path.join(process.cwd(), "data", "megillah-articles.csv"), toCsv(rows));
await writeFile(
  path.join(process.cwd(), "data", "megillah-articles.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), articles: rows }, null, 2),
);
await writeFile(
  path.join(process.cwd(), "data", "megillah-contributors.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), contributors }),
);
const counts = new Map<string, number>();
for (const row of rows) {
  const primary = row.topics.split(";")[0] ?? "community-news";
  counts.set(primary, (counts.get(primary) ?? 0) + 1);
}
console.log("articles", rows.length, "low", rows.filter((row) => row.confidence === "low").length);
console.log([...counts.entries()].sort((a, b) => b[1] - a[1]).map(([slug, n]) => `${slug} ${n}`).join("\n"));
console.log("contributors", contributors.length);
