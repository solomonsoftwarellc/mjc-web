import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { toCsv, type CatalogArticle } from "../src/lib/megillah-catalog";
import { SECTIONS } from "../src/lib/megillah-sections";
import { firestoreCommit, firestoreQuery } from "../src/lib/firestore-rest";

/**
 * Community News articles whose page text (not the title) is a more specific
 * section. Each id was read from the issue page. Mixed pages, ads, contents
 * lists, and uncertain OCR stay in community news.
 */
const MOVES: Record<string, string> = {
  // Editorials and opinion columns. The page is the essay, even when the stored title is a body line.
  "31-p2-advertiser-ty-544-2972-and-preparation-of-budget": "editorials-opinion",
  "31-p7-fake-letters-to-the-fake-editor": "editorials-opinion",
  "47-p2-kato-obs-alr-pap-ere-ale-gleaned": "editorials-opinion",
  "48-p2-strategic-information-city-starvation-and-diseas": "editorials-opinion",
  "56-p2-sd-by-debbie-hakimian": "editorials-opinion",
  "74-p2-oboslai-3-ob-obro-translated-from-the-farsi-orig": "editorials-opinion",
  "76-p2-imelevant-they-don-t-want-to-remember-how-mux-ur": "editorials-opinion",
  "80-p2-hy-packets-gf-guet-nid-if-the-world-wuld-l": "editorials-opinion",
  "82-p2-nid-for-spirituality-but-rather-just-the-opposit": "editorials-opinion",
  "85-p2-i-lpan-aterm-don-t-wor-tien-claim-oe-bred-boredo": "editorials-opinion",
  "106-p25-common-javab-rukie-mistakes-to-avoid-at-all-cost": "editorials-opinion",
  "107-p12-the-husing-crisis": "editorials-opinion",
  // Interview.
  "59-p8-famili-ith-wi-wring-the-shul": "personal-stories",
  // Simcha listings (births, engagements, bar mitzvahs), not a news story that mentions mazal tov.
  "58-p6-if-a-oy-sa-oh": "engagements-simchas",
  "74-p8-collected-by-elena-hajibai-rs-peas-3": "engagements-simchas",
  "80-p11-damian-son-of-naz-babak-xafiian-bi-bay-ez-ws": "engagements-simchas",
  "85-p12-ss-ie-ie": "engagements-simchas",
  // Board, committee, and financial reports.
  "32-p4-first-prize-whix-was-two-rund-trip-tickets-to-is": "organization-reports",
  "38-p5-josef-ebrahimoff": "organization-reports",
  "38-p24-sococesocosconsocosuosesoso-sccosccececoccocccue": "organization-reports",
  "39-p3-follow-all-pertinent-issues-regarding-the-new-co": "organization-reports",
  "44-p13-ly-we-bear-py-cores-ie-tim-encom": "organization-reports",
  "50-p3-kt-a4-a-ja-ray-le": "organization-reports",
  "50-p15-ysse-ts-yasls-lat-edda-dddd-4434-t-std-stsiadd": "organization-reports",
  "53-p21-a4a5-nae-ai-ie-tn-oa-i-ges": "organization-reports",
};

const apply = process.argv.includes("--apply");
const root = process.cwd();
const catalogPath = path.join(root, "data", "megillah-articles.json");
const catalog = JSON.parse(readFileSync(catalogPath, "utf8")) as { generatedAt?: string; articles: CatalogArticle[] };
const known = new Set(catalog.articles.map((article) => article.article_id));
for (const id of Object.keys(MOVES)) {
  if (!known.has(id)) throw new Error(`missing article ${id}`);
  if (!SECTIONS.some((section) => section.slug === MOVES[id])) throw new Error(`bad section for ${id}`);
}

const moves: { id: string; to: string; title: string; issue: number; page: number }[] = [];
for (const article of catalog.articles) {
  const next = MOVES[article.article_id];
  if (!next) continue;
  if (article.section !== "community-news" && article.section !== next) {
    throw new Error(`${article.article_id} is ${article.section}, not community-news`);
  }
  if (article.section === next) continue;
  moves.push({ id: article.article_id, to: next, title: article.title, issue: article.issue, page: article.page_start });
  if (apply) article.section = next;
}

console.log(apply ? "applied" : "proposed", moves.length);
for (const section of SECTIONS) {
  const total = catalog.articles.filter((article) => article.section === section.slug).length;
  console.log(`${section.slug} ${total}`);
}
for (const move of moves) console.log(`${move.to}\t${move.issue} p${move.page}\t${move.id}`);

if (!apply) process.exit(0);
writeFileSync(catalogPath, JSON.stringify({ ...catalog, generatedAt: new Date().toISOString() }, null, 2));
writeFileSync(path.join(root, "data", "megillah-articles.csv"), toCsv(catalog.articles));
const live = await firestoreQuery({ collectionId: "megillahArticles", limit: 3000 });
const nextById = new Map(moves.map((move) => [move.id, move.to]));
const writes = live
  .filter((row) => nextById.has(row.id) && row.data.section !== nextById.get(row.id))
  .map((row) => ({
    collectionId: "megillahArticles",
    id: row.id,
    data: { section: nextById.get(row.id) ?? "community-news" },
    mask: ["section"],
  }));
const missing = moves.filter((move) => !live.some((row) => row.id === move.id));
if (missing.length) console.log("not in firestore", missing.map((move) => move.id).join(", "));
for (let i = 0; i < writes.length; i += 400) await firestoreCommit(writes.slice(i, i + 400));
console.log("firestore patches", writes.length);
