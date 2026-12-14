import { writeFileSync } from "node:fs";
import path from "node:path";
import { loadAuthorAliases, loadCatalog, loadMaidenNames } from "../src/lib/megillah-data";
import { contributorsFromCatalog, withRecordedNames } from "../src/lib/megillah-contributors";

const merges = loadAuthorAliases();
const people = withRecordedNames(
  contributorsFromCatalog(loadCatalog(), merges),
  merges,
  loadMaidenNames().map((row) => ({ slug: row.slug, maidenName: row.maidenName })),
);
const contributors = people.map((person) => ({
  name: person.name,
  slug: person.slug,
  count: person.count,
  firstYear: person.firstYear,
  lastYear: person.lastYear,
  aliases: person.aliases,
  maidenName: person.maidenName ?? "",
}));
const file = path.join(process.cwd(), "data", "contributors-list.json");
writeFileSync(file, JSON.stringify({ generatedAt: new Date().toISOString(), contributors }, null, 2) + "\n");
console.log("contributors", contributors.length);
