import { copyFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const source = "/cursor/stores/bot/megillah-blurbs/blurbs.json";
const dest = fileURLToPath(new URL("../data/megillah-blurbs.json", import.meta.url));
if (!existsSync(source)) {
  console.log("No blurb store file at", source);
  process.exit(0);
}
copyFileSync(source, dest);
console.log("Copied blurbs into data/megillah-blurbs.json");
