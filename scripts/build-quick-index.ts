import { readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { loadAuthorAliases, loadCatalog, loadMaidenNames } from "../src/lib/megillah-data";
import { contributorsFromCatalog, withRecordedNames } from "../src/lib/megillah-contributors";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function dateLabel(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const month = MONTHS[date.getUTCMonth()] ?? "";
  return month ? `${month} ${date.getUTCFullYear()}` : "";
}

const merges = loadAuthorAliases();
const catalog = loadCatalog();
const people = withRecordedNames(
  contributorsFromCatalog(catalog, merges),
  merges,
  loadMaidenNames().map((row) => ({ slug: row.slug, maidenName: row.maidenName })),
)
  .map((person) => ({
    slug: person.slug,
    name: person.name,
    maiden: person.maidenName ?? "",
    aliases: person.aliases,
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

const dates = new Map<number, string | null>();
for (const article of catalog) {
  if (!dates.has(article.issue)) dates.set(article.issue, article.date);
}
const indexDir = path.join(process.cwd(), "data", "megillah-index");
for (const file of readdirSync(indexDir)) {
  const issue = Number(file.replace(/\.json$/, ""));
  if (Number.isInteger(issue) && issue > 0 && !dates.has(issue)) dates.set(issue, null);
}
const issues = [...dates.entries()]
  .sort((a, b) => a[0] - b[0])
  .map(([issue, iso]) => ({ issue, date: dateLabel(iso) }));

const out = path.join(process.cwd(), "data", "megillah-quick-index.json");
writeFileSync(out, `${JSON.stringify({ people, issues })}\n`);
console.log("people", people.length, "issues", issues.length);
