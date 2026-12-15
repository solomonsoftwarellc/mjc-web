/**
 * Download Megillah PDFs, extract text (OCR when a page has no text layer),
 * render page images, and write article + people records.
 *
 *   npm run ingest -- --issue 102
 *   npm run ingest -- --limit 5
 *   npm run ingest -- --force
 *
 * Image-only scans (issue 102 is one) are rendered and passed through Tesseract.
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildArticles, collectPeople, compactArticle, compactPeople, extractToc } from "../src/lib/megillah-text";
import {
  pageImagePath,
  storageMediaUrl,
  type IndexedPage,
  type IssueIndex,
} from "../src/lib/megillah-public";

const exec = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexDir = path.join(root, "data", "megillah-index");
const cacheDir = path.join("/tmp", "megillah-ingest");
const bucket = "megillah-data.firebasestorage.app";
const apiKey = "AIzaSyAvY0JjNesF1guRKnBz5glTgnEJz6eS1Vc";

type RemoteIssue = {
  issue: number;
  releaseDate: string | null;
  pdfPath: string | null;
};

const args = process.argv.slice(2);
const force = args.includes("--force");
const skipPeople = args.includes("--skip-people");
const issueArg = readArg("--issue");
const limitArg = readArg("--limit");
const onlyIssues = new Set(
  (issueArg ?? "")
    .split(",")
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isFinite(value) && value > 0),
);
const limit = limitArg ? Number(limitArg) : Infinity;

function readArg(flag: string) {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

async function main() {
  await mkdir(indexDir, { recursive: true });
  await mkdir(cacheDir, { recursive: true });
  const remote = await listIssues();
  let selected = remote.filter((issue) => issue.pdfPath);
  selected.sort((a, b) => b.issue - a.issue);
  if (onlyIssues.size > 0) selected = selected.filter((issue) => onlyIssues.has(issue.issue));
  const queue: RemoteIssue[] = [];
  for (const issue of selected) {
    if (queue.length >= limit) break;
    if (!force && (await alreadyDone(issue))) {
      console.log(`skip ${issue.issue} (already ingested)`);
      continue;
    }
    queue.push(issue);
  }
  console.log(`ingesting ${queue.length} issue(s): ${queue.map((issue) => issue.issue).join(", ") || "(none)"}`);
  const failures: { issue: number; error: string }[] = [];
  for (const issue of queue) {
    try {
      await ingestIssue(issue);
      if (!skipPeople) await writePeopleRollup();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`issue ${issue.issue} failed`, message);
      failures.push({ issue: issue.issue, error: message });
      await writeFile(
        path.join(root, "data", "megillah-ingest-failures.json"),
        JSON.stringify({ updatedAt: new Date().toISOString(), failures }, null, 2),
      );
    }
  }
  if (!skipPeople) await writePeopleRollup();
  if (failures.length === 0) {
    await rm(path.join(root, "data", "megillah-ingest-failures.json"), { force: true });
  }
}

async function listIssues(): Promise<RemoteIssue[]> {
  const url = `https://firestore.googleapis.com/v1/projects/megillah-data/databases/(default)/documents/megillahs?pageSize=300&key=${apiKey}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not list issues (${response.status})`);
  const body = (await response.json()) as {
    documents?: { fields?: Record<string, { stringValue?: string; integerValue?: string; timestampValue?: string }> }[];
  };
  return (body.documents ?? []).map((doc) => {
    const fields = doc.fields ?? {};
    const issue = Number(fields.issue?.integerValue ?? "0");
    return {
      issue,
      releaseDate: fields.releaseDate?.stringValue ?? fields.releaseDate?.timestampValue ?? null,
      pdfPath: fields.pdfPathOnFirebaseStorage?.stringValue ?? null,
    };
  });
}

async function alreadyDone(issue: RemoteIssue) {
  const file = path.join(indexDir, `${issue.issue}.json`);
  try {
    const parsed = JSON.parse(await readFile(file, "utf8")) as IssueIndex;
    return parsed.pdfPath === issue.pdfPath && parsed.images && parsed.articles.length > 0;
  } catch {
    return false;
  }
}

async function ingestIssue(issue: RemoteIssue) {
  if (!issue.pdfPath) return;
  console.log(`\n=== issue ${issue.issue} ===`);
  const pdf = await downloadPdf(issue);
  const pageCount = await pdfPageCount(pdf);
  console.log(`  ${pageCount} pages`);
  const layer = await textLayer(pdf, pageCount);
  const pages: IndexedPage[] = [];
  let ocrPages = 0;
  let textPages = 0;
  const work = path.join(cacheDir, `pages-${issue.issue}`);
  await mkdir(work, { recursive: true });
  const batch = 6;
  for (let start = 1; start <= pageCount; start += batch) {
    const end = Math.min(pageCount, start + batch - 1);
    await renderPages(pdf, work, start, end);
    for (let page = start; page <= end; page++) {
      const image = await findRender(work, page);
      let text = layer.get(page) ?? "";
      const letters = (text.match(/\p{L}/gu) ?? []).length;
      if (letters < 40) {
        text = await ocrImage(image);
        ocrPages += 1;
      } else {
        textPages += 1;
      }
      pages.push({ page, text: text.replace(/\u0000/g, "").trim() });
      await uploadImage(issue.issue, page, image);
      await rm(image, { force: true });
    }
    console.log(`  pages ${start}-${end} (text ${textPages}, ocr ${ocrPages})`);
  }
  await rm(work, { recursive: true, force: true });
  const textSource =
    ocrPages === 0 ? "text-layer" : textPages === 0 ? "ocr" : "mixed";
  const toc = extractToc(pages);
  const articles = buildArticles({
    issue: issue.issue,
    issueDate: issue.releaseDate,
    pages,
    toc,
  });
  const record: IssueIndex = {
    issue: issue.issue,
    releaseDate: issue.releaseDate,
    pdfPath: issue.pdfPath,
    pageCount,
    textSource,
    images: true,
    toc,
    pages,
    articles,
    ingestedAt: new Date().toISOString(),
  };
  await writeFile(
    path.join(indexDir, `${issue.issue}.json`),
    JSON.stringify(record, null, 2),
  );
  console.log(
    `  saved ${articles.length} articles, source ${textSource}, ${pages.reduce((sum, page) => sum + page.text.length, 0)} chars`,
  );
}

async function downloadPdf(issue: RemoteIssue) {
  const dest = path.join(cacheDir, `${issue.issue}.pdf`);
  try {
    const info = await stat(dest);
    if (info.size > 1000) return dest;
  } catch {
    // Download it.
  }
  const url = storageMediaUrl(issue.pdfPath!);
  console.log(`  downloading ${issue.pdfPath}`);
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new Error(`Download failed (${response.status}) for ${issue.pdfPath}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  await writeFile(dest, bytes);
  console.log(`  ${(bytes.length / 1e6).toFixed(1)} MB`);
  return dest;
}

async function pdfPageCount(file: string) {
  const { stdout } = await exec("pdfinfo", [file], { maxBuffer: 2_000_000 });
  const match = /^Pages:\s+(\d+)/m.exec(stdout);
  const count = Number(match?.[1] ?? "0");
  if (!count) throw new Error(`No page count for ${file}`);
  return count;
}

async function textLayer(file: string, pageCount: number) {
  const { stdout } = await exec("pdftotext", ["-layout", "-enc", "UTF-8", file, "-"], {
    maxBuffer: 40_000_000,
    timeout: 180_000,
    encoding: "utf8",
  });
  let parts = stdout.split("\f");
  if (parts.length > 0 && (parts[parts.length - 1] ?? "").trim() === "") parts = parts.slice(0, -1);
  const byPage = new Map<number, string>();
  if (parts.length === pageCount) {
    parts.forEach((text, index) => byPage.set(index + 1, text));
    return byPage;
  }
  console.log(`  text layer split ${parts.length} != ${pageCount} pages; reading page by page`);
  for (let page = 1; page <= pageCount; page++) {
    const { stdout: one } = await exec(
      "pdftotext",
      ["-layout", "-enc", "UTF-8", "-f", String(page), "-l", String(page), file, "-"],
      { maxBuffer: 5_000_000, timeout: 60_000, encoding: "utf8" },
    );
    byPage.set(page, one.replace(/\f/g, ""));
  }
  return byPage;
}

async function renderPages(pdf: string, dir: string, start: number, end: number) {
  const prefix = path.join(dir, "page");
  try {
    await exec(
      "pdftoppm",
      [
        "-jpeg",
        "-jpegopt",
        "quality=70",
        "-scale-to",
        "1600",
        "-f",
        String(start),
        "-l",
        String(end),
        pdf,
        prefix,
      ],
      { timeout: 180_000 },
    );
  } catch {
    await exec(
      "pdftoppm",
      ["-jpeg", "-scale-to", "1600", "-f", String(start), "-l", String(end), pdf, prefix],
      { timeout: 180_000 },
    );
  }
}

async function findRender(dir: string, page: number) {
  const files = await readdir(dir);
  const match = files.find((file) => {
    const found = /-(\d+)\.jpg$/.exec(file);
    return found != null && Number(found[1]) === page;
  });
  if (!match) throw new Error(`Missing render for page ${page}`);
  return path.join(dir, match);
}

async function ocrImage(file: string) {
  try {
    const { stdout } = await exec("tesseract", [file, "stdout", "--psm", "6", "-l", "eng"], {
      maxBuffer: 5_000_000,
      timeout: 90_000,
    });
    return stdout;
  } catch (error) {
    console.error(`  OCR failed for ${path.basename(file)}`, error);
    return "";
  }
}

async function uploadImage(issue: number, page: number, file: string) {
  const objectPath = pageImagePath(issue, page);
  const bytes = await readFile(file);
  const url = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o?uploadType=media&name=${encodeURIComponent(objectPath)}`;
  let detail = "";
  for (let attempt = 1; attempt <= 4; attempt++) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "image/jpeg" },
      body: bytes,
    });
    if (response.ok) return;
    detail = await response.text();
    await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
  }
  throw new Error(`Upload failed for ${objectPath}: ${detail.slice(0, 200)}`);
}

async function writePeopleRollup() {
  const files = (await readdir(indexDir)).filter((file) => file.endsWith(".json"));
  const articles = [];
  for (const file of files) {
    const parsed = JSON.parse(await readFile(path.join(indexDir, file), "utf8")) as IssueIndex;
    for (const article of parsed.articles) {
      articles.push(compactArticle({ ...article, issueDate: article.issueDate ?? parsed.releaseDate }, parsed.toc));
    }
  }
  const people = collectPeople(articles);
  const searchPeople = compactPeople(articles);
  await writeFile(
    path.join(root, "data", "megillah-people.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), people }, null, 2),
  );
  await writeFile(
    path.join(root, "data", "megillah-search.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      articles,
      people: searchPeople.people,
      popular: searchPeople.popular,
    }),
  );
  console.log(`\npeople index: ${people.length} names from ${articles.length} articles`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
