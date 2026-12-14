import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { IssueIndex } from "../src/lib/megillah-public";
import { highlightEntries } from "../src/lib/megillah-toc";

const dir = path.join(process.cwd(), "data", "megillah-index");
const files = (await readdir(dir)).filter((file) => file.endsWith(".json"));
const issues: Record<string, ReturnType<typeof highlightEntries>> = {};
for (const file of files) {
  try {
    const record = JSON.parse(await readFile(path.join(dir, file), "utf8")) as IssueIndex;
    const highlights = highlightEntries(record.pages, record.articles);
    if (highlights.length > 0) issues[String(record.issue)] = highlights;
  } catch {
    console.log("skip", file);
  }
}
await writeFile(
  path.join(process.cwd(), "data", "megillah-highlights.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), issues }),
);
console.log("highlight issues", Object.keys(issues).length);
for (const issue of ["100", "99", "107"]) {
  console.log(issue, (issues[issue] ?? []).map((entry) => `${entry.page}:${entry.title}${entry.author ? " / " + entry.author : ""}`).join(" | "));
}
