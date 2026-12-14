import { writeFileSync } from "node:fs";
import path from "node:path";
import { loadAuthorAliases, loadCatalog } from "../src/lib/megillah-data";
import { contributorsFromCatalog } from "../src/lib/megillah-contributors";

const people = contributorsFromCatalog(loadCatalog(), loadAuthorAliases());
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
