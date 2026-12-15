import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { toCsv, type CatalogArticle } from "../src/lib/megillah-catalog";
import { canonicalName, contributorSlug } from "../src/lib/megillah-contributors";
import { loadAuthorAliases } from "../src/lib/megillah-data";
import { clipByline, isCleanByline } from "../src/lib/megillah-text";
import { firestoreGet, firestoreSet } from "../src/lib/firestore-rest";

const root = process.cwd();
const merges = loadAuthorAliases();
const catalog = JSON.parse(readFileSync(path.join(root, "data/megillah-articles.json"), "utf8")) as { generatedAt: string; articles: CatalogArticle[] };

function slugsFor(author: string) {
  const names = author
    .split(/\s*(?:;|&|\band\b)\s*/i)
    .map((name) => name.replace(/^(?:submitted|co-authored|written|translation)\s+by\s+/i, "").replace(/^(?:rabbi|dr|mr|mrs|ms)\.?\s+/i, "").trim())
    .map((name) => clipByline(name) ?? name)
    .filter((name) => isCleanByline(name))
    .map((name) => canonicalName(name, merges));
  return [...new Set(names.map((name) => contributorSlug(name)))].join(";");
}

for (const article of catalog.articles) {
  article.contributor_slugs = article.authors ? slugsFor(article.authors) : "";
}
writeFileSync(path.join(root, "data/megillah-articles.json"), JSON.stringify(catalog, null, 2));
writeFileSync(path.join(root, "data/megillah-articles.csv"), toCsv(catalog.articles));
console.log("slugs", catalog.articles.filter((article) => article.contributor_slugs).length);

const maidens = [
  { name: "Ilene Levy", maiden: "Etessami", aliases: ["Ilene Etessami"] },
  { name: "Jennifer Pittleman", maiden: "Kohanim", aliases: ["Jennifer Kohanim", "Jennifer (Kohanim) Pittleman", "Jennifer Kohanim Pittleman"] },
  { name: "Sharleen Bassalali", maiden: "Pouladian", aliases: ["Sharleen Pouladian"] },
  { name: "Dana Bassali", maiden: "Rafinia", aliases: ["Dana Rafinia"] },
  { name: "Tina Livian", maiden: "Namdar", aliases: ["Tina Namdar"] },
  { name: "Tiffany Hakimian", maiden: "Rahmanan", aliases: ["Tiffany Rahmanan"] },
  { name: "Maya Bassaly", maiden: "Ebrahimi", aliases: ["Maya Ebrahimi"] },
  { name: "Laleh Zar", maiden: "Asher", aliases: ["Laleh Asher"] },
  { name: "Natascha Shaer", maiden: "Nassimi", aliases: [] as string[] },
  { name: "Ella Aziz", maiden: "Hakimian", aliases: ["Ella Hakimian"] },
  { name: "Pamela Kashanian", maiden: "Kashi", aliases: ["Pamela Kashi"] },
  { name: "Gabriella Ismaili", maiden: "Nassimiha", aliases: ["Gabriella Nassimiha", "Gabriella Ismailinow"] },
  { name: "Karen Koren", maiden: "Karmely", aliases: ["Karen Karmely"] },
  { name: "Kayla Gorjian", maiden: "Hakimian", aliases: ["Kayla Hakimian"] },
  { name: "Charlotte Kamali", maiden: "Dilmanian", aliases: ["Charlotte Dilmanian"] },
  { name: "Anna Carmili", maiden: "", aliases: ["Anna Carmi"] },
  { name: "Caroline Namdar", maiden: "Etessami", aliases: ["Caroline Etessami"] },
  { name: "Sofia Hadjibay", maiden: "Ijadi", aliases: ["Sofia Ijadi"] },
  { name: "Larry Levian", maiden: "", aliases: ["Lawrence Levian"] },
  { name: "Odelia Namdar", maiden: "Hakimi", aliases: ["Odelia Hakimi"] },
  { name: "Blanche Nassim", maiden: "Zabihi", aliases: ["Blanche Zabihi"] },
];

for (const person of maidens) {
  const slug = contributorSlug(person.name);
  const existing = await firestoreGet("contributors", slug).catch(() => null);
  const current = existing?.data ?? {};
  await firestoreSet("contributors", slug, {
    displayName: typeof current.displayName === "string" && current.displayName ? current.displayName : person.name,
    bio: typeof current.bio === "string" ? current.bio : "",
    photoPath: typeof current.photoPath === "string" ? current.photoPath : "",
    maidenName: person.maiden,
    updatedBy: "catalog",
    updatedAt: new Date().toISOString(),
  });
  for (const alias of person.aliases) {
    await firestoreSet("authorAliases", contributorSlug(alias), {
      alias,
      canonical: person.name,
      updatedBy: "catalog",
      updatedAt: new Date().toISOString(),
    });
  }
  console.log("profile", slug, "née", person.maiden);
}
