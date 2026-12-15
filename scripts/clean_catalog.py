"""Rebuild the catalog from printed contents pages and readable headlines."""
import importlib.util
import json
import re
import subprocess
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from PIL import Image

ROOT = Path("/workspace")
spec = importlib.util.spec_from_file_location("title_quality", ROOT / "scripts/title_quality.py")
quality = importlib.util.module_from_spec(spec)
spec.loader.exec_module(quality)

IMG = Path("/tmp/megillah-pages")
CACHE = Path("/tmp/headline-cache")
CACHE.mkdir(parents=True, exist_ok=True)
IMG.mkdir(parents=True, exist_ok=True)

text = (ROOT / "scripts/complete-catalog.py").read_text()
ns: dict = {}
exec(text[text.index("TOC = {") : text.index("\ndef fold")], ns)
TOC = ns["TOC"]

AD = re.compile(
    r"sem nexus|award-winning full-service|made possible|our sponsors|our supporters|"
    r"special thank you|thank you to our|table of contents|megillah staff|masthead|"
    r"advertisement|platinum capital|\bwww\.|call now|sponsored anonymously",
    re.I,
)
HUMOR = re.compile(r"fake editor|fake letters|eccentric corner|faux flattery|satire|parody|trivia time|pari'?s corner|\bhumor\b|\briddles?\b", re.I)
PHOTO = re.compile(r"\b(photos?|pictorial|photo spread|\bgallery\b)\b", re.I)
EVENT = re.compile(r"\b(party|picnic|food\s?fest|soir[eé]e|carnival|jamaati|winter trip|summer trip|s'winter trip|bingo)\b", re.I)
TRIP = re.compile(r"discovery trip|israel trip|israel tour|birthright|volunteer trip|solidarity trip|bar mitzvah trip|bat mitzvah trip|trip recap|trip photos|tour registration|myc israel", re.I)
PERSONAL = re.compile(r"my israel|letter from israel|mother'?s letter", re.I)
ISRAEL = re.compile(r"hostages?|gaza|antisemit|zionis|\bidf\b|hamas|hezbollah|knesset|fallen soldiers|yom ha.?atzmaut|am israel chai|war on|the war|middle east|stands with israel|march for israel|yom kippur war", re.I)
COMMUNITY = re.compile(r"reports?|community news|elections?|obituar|in memory|condolences?|tributes?|eulog|mourns|announcements?|committee|board|council|sisterhood|kanissa|graduation|honors|ceremony|senior club|recaps?|schedules?|central board|minyan|talmud torah|mazal tov|message from|letter from", re.I)
LISTING = re.compile(r"\b(engagements?|weddings?|births?|marriages?)\b", re.I)
ORG = re.compile(r"staff|committee|board|council|sisterhood|\bmyc\b|editorial|branches of bracha|fake editor|synagogue|organization|umjca|kanissa|supervisory", re.I)


def classify(title: str) -> str:
    if HUMOR.search(title):
        return "humor"
    trip = bool(TRIP.search(title))
    photo = bool(PHOTO.search(title))
    event = bool(EVENT.search(title)) and not re.search(r"\?|\bhow to\b|\bproblem\b|\brecap\b", title, re.I) and len(title.split()) <= 10
    if photo or event or (trip and photo):
        return "photos"
    if trip:
        return "community-updates"
    if not PERSONAL.search(title) and (ISRAEL.search(title) or (re.search(r"\bisrael\b", title, re.I) and re.search(r"news|update|war|democracy|peace|politics", title, re.I))):
        return "israel-news"
    if (LISTING.search(title) and not re.search(r"\?|\bhow\b", title, re.I) and len(title.split()) <= 6) or COMMUNITY.search(title):
        return "community-updates"
    return "feature-editorials"


def clean_author(raw: str) -> str:
    text = re.sub(r"\s+", " ", raw or "").strip(" -—|,")
    text = re.sub(r"^(submitted|co-authored|written|reported|translation)\s+by\s+", "", text, flags=re.I)
    text = re.sub(r",?\s+(esq|ph\.?d|m\.?d)\.?$", "", text, flags=re.I)
    text = re.sub(r"\s+\b[A-Z]{2}$", "", text)
    if not text or text in {"-", "—"}:
        return ""
    parts = [part.strip(" ,") for part in re.split(r"\s*(?:;|&|,|\band\b)\s*", text) if part.strip(" ,")]
    kept = []
    for part in parts:
        part = re.sub(r"\s+\b[A-Z]{2}$", "", part).strip()
        if not part:
            continue
        if ORG.search(part) and len(part.split()) <= 10:
            kept.append(part)
            continue
        check = re.sub(r"\([^)]*\)", " ", part)
        words = [word.strip(".") for word in check.split() if word.lower().strip(".") not in {"rabbi", "dr", "mr", "mrs", "ms", "esq"}]
        words = [word for word in words if word]
        if 2 <= len(words) <= 5 and all(re.match(r"^[A-Z]([A-Za-z'’.-]+)?$", word) for word in words):
            kept.append(re.sub(r"\s+", " ", part).strip())
    return " & ".join(dict.fromkeys(kept))


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug[:48] or "article"


def ocr_page(issue: int, page: int) -> str:
    dest = CACHE / f"{issue}-{page}.txt"
    if dest.exists():
        return dest.read_text()
    img = IMG / f"{issue}-{page}.jpg"
    if not img.exists() or img.stat().st_size < 2000:
        url = (
            "https://firebasestorage.googleapis.com/v0/b/megillah-data.firebasestorage.app/o/"
            f"megillah-pages%2F{issue}%2F{page}.jpg?alt=media"
        )
        try:
            urllib.request.urlretrieve(url, img)
        except Exception:
            dest.write_text("")
            return ""
    try:
        image = Image.open(img).convert("L")
        width, height = image.size
        if issue != 102:
            image = image.crop((0, 0, width, int(height * 0.42)))
        if image.size[0] > 700:
            scale = 700 / image.size[0]
            image = image.resize((700, max(1, int(image.size[1] * scale))))
        image.save(f"/tmp/ocr-{issue}-{page}.jpg", quality=50)
        text = subprocess.check_output(
            ["tesseract", f"/tmp/ocr-{issue}-{page}.jpg", "stdout", "--psm", "6"],
            stderr=subprocess.DEVNULL,
            timeout=20,
        ).decode("utf-8", "replace")
    except subprocess.TimeoutExpired:
        return ""
    except Exception:
        text = ""
    if text.strip():
        dest.write_text(text)
    return text


def page_lines(text: str) -> list[str]:
    lines = []
    for line in text.splitlines():
        line = re.sub(r"\s+", " ", line).strip(" |•")
        if len(line) < 4:
            continue
        if re.search(r"megillah,?\s*number|nissan |shevat |adar |tevet |iyar |sivan |tammuz |av |elul |tishrei |cheshvan |kislev ", line, re.I):
            continue
        lines.append(line)
    return lines


def byline_from(text: str) -> str:
    for line in text.splitlines()[:30]:
        match = re.search(r"(?:^|\s)(?:by|written by|submitted by|reported by)\b[:\s.-]+([A-Z][^|\n]{4,70})", line, re.I)
        if not match:
            continue
        author = clean_author(match.group(1))
        if author:
            return author
    return ""


def byline_line(line: str) -> bool:
    if len(line) > 80 or re.search(r"\d{2,}", line):
        return False
    return bool(clean_author(line)) and len(clean_author(line).split()) <= 12


def headline_blocks(text: str) -> list[tuple[str, str]]:
    lines = page_lines(text)
    blocks = []
    index = 0
    while index < len(lines):
        line = lines[index]
        if not re.match(r"[A-Z\"“']", line) or byline_line(line):
            index += 1
            continue
        parts = [line]
        index += 1
        while index < len(lines) and not byline_line(lines[index]) and len(" ".join(parts).split()) < 16:
            nxt = lines[index]
            if re.match(r"[a-z(]", nxt) or (re.match(r"[A-Z]", nxt) and len(nxt.split()) <= 8):
                parts.append(nxt)
                index += 1
                continue
            break
        title = re.sub(r"\s+", " ", " ".join(parts)).strip(" -—:|!")
        title = re.sub(r"\s+(OPINION|SELF-HELP|WAR STORY|EDITORIAL|PINT.*)$", "", title, flags=re.I)
        title = re.sub(r"\s+[0O]\s+P.*$", "", title)
        author = ""
        if index < len(lines) and byline_line(lines[index]):
            author = clean_author(lines[index])
            index += 1
        words = [word for word in title.split() if word.lower() not in {"of", "the", "and", "a", "to", "for", "in", "on", "with", "from", "by", "or", "an", "&"}]
        caps = sum(1 for word in words if word[:1].isupper())
        sentence = bool(re.search(r"\b(is|are|was|were|been|have|has|had|i)\b", title, re.I))
        if words and caps / len(words) >= 0.6 and not sentence and 3 <= len(title.split()) <= 18 and not quality.title_flags(title, author) and not AD.search(title):
            blocks.append((title, author))
        if len(blocks) >= 4:
            break
    return blocks


def main() -> None:
    catalog = json.loads((ROOT / "data/megillah-articles.json").read_text())
    articles = catalog["articles"]
    before = sum(1 for article in articles if quality.title_flags(article["title"], article.get("authors") or ""))
    print("flagged before", before, "of", len(articles), flush=True)

    dates = {}
    old_by_issue: dict[int, list] = {}
    for article in articles:
        dates.setdefault(article["issue"], article.get("date"))
        old_by_issue.setdefault(article["issue"], []).append(article)

    verified = set()
    for rows in TOC.values():
        for title, _author, _page in rows:
            if not AD.search(title):
                verified.add(quality.fold(title))

    pages = {}
    index_dir = ROOT / "data/megillah-index"
    for path in index_dir.glob("*.json"):
        if not path.stem.isdigit():
            continue
        record = json.loads(path.read_text())
        for page in record.get("pages") or []:
            pages[(record["issue"], page["page"])] = page.get("text") or ""

    rebuilt = []
    used = set()

    def add(issue, title, author, page, summary, confidence):
        title = re.sub(r"\s+", " ", title).strip()
        author = clean_author(author)
        if AD.search(title) or not title:
            return
        flags = quality.title_flags(title, author, verified)
        if flags:
            return
        article_id = f"{issue}-p{page}-{slugify(title)}"
        if article_id in used:
            article_id = f"{article_id}-{len(used)}"
        used.add(article_id)
        summary = summary if quality.prose_ok(summary or "") else ""
        rebuilt.append({
            "article_id": article_id,
            "issue": issue,
            "date": dates.get(issue),
            "page_start": page,
            "page_end": page,
            "title": title,
            "authors": author,
            "contributor_slugs": "",
            "topics": "",
            "section": classify(title),
            "summary": summary,
            "confidence": confidence,
        })

    toc_issues = set(TOC)
    # Issue 102 is a scan with no contents text. Other issues use the indexed page text.
    need_ocr = [(102, page) for page in range(1, 49)]
    print("ocr pages", len(need_ocr), flush=True)
    with ThreadPoolExecutor(max_workers=1) as pool:
        futures = [pool.submit(ocr_page, issue, page) for issue, page in need_ocr]
        done = 0
        for future in as_completed(futures):
            future.result()
            done += 1
            if done % 100 == 0:
                print("ocr", done, flush=True)
    print("ocr done", done, flush=True)

    for issue, rows in TOC.items():
        if issue == 98:
            continue
        for title, author, page in rows:
            old = next((item for item in old_by_issue.get(issue, []) if item["page_start"] == page and quality.fold(item["title"]) == quality.fold(title)), None)
            summary = old.get("summary") if old else ""
            add(issue, title, author, page, summary or "", "high")

    # Read from the issue 102 page images. Ads, the contents page, sponsor page, and unreadable scans are omitted.
    issue_102 = [
        (4, "Endowing the Future: Securing the Prosperity of the Community through an Endowment", "Gabriel Etessami & Shawn Behnam"),
        (4, "Brain Hacks to Pursue Happiness & Escape Addiction", "Eddie Levian"),
        (6, "The Chabad-Iranian Jewish Community Relationship", "Rabbi Levi Y. Slonim"),
        (7, "The Most Common Marital Issues, and How You May Be Able to Resolve Them", "Rabbi Yosef Bitton"),
        (8, "Aliya: A Love Story Within a Love Story", "Tehilah Heskia"),
        (9, "Memories of the Yom Kippur War", "Samuel Lolai"),
        (11, "Iranian Jewry: The End and the Beginning, Part 2", "Gideon Shirazi"),
        (12, "Will Contests: Some Pointers on How to Prevent Them", ""),
        (13, "An Interview featuring Shmuel Bitton", "Michael Hakimian"),
        (14, "Who are our Role Models?", "Jeremy Bassali"),
        (15, "10 Random Health Coaching Secrets You May (or May Not) Need to Know", ""),
        (16, "Think Like a Centenarian", ""),
        (17, "Kosher Munchie's Top Five Mid Price Restaurants", "Ronnie Aziz"),
        (18, "Fake Letters to the Fake Editor", "Fake Editor"),
        (22, "MYC Summer Trip", ""),
        (25, "MYC S'Winter Trip", ""),
        (28, "MYC Purim Party", ""),
        (30, "Guide to Kashering Utensils", "Rabbi Mosheh Aziz"),
        (33, "Update on IVREAD", ""),
        (39, "UMJCA Sisterhood: Love & Marriage Game Show", ""),
        (40, "UMJCA Sisterhood: Recent Programming & Events", ""),
        (41, "Summary of the UMJCA Long-Term Planning Committee", ""),
        (45, "Magen Ephraim Sephardic Academy Registration", ""),
        (46, "Message from the Mashadi Youth Committee", ""),
    ]
    for page, title, author in issue_102:
        add(102, title, author, page, "", "high")

    for article in articles:
        issue = article["issue"]
        if issue in toc_issues or issue in {98, 102}:
            continue
        author = clean_author(article.get("authors") or "")
        title = re.sub(r"\s+", " ", article["title"]).strip()
        page_text = pages.get((issue, article["page_start"]), "")
        if quality.title_flags(title, author, verified) or AD.search(title):
            blocks = headline_blocks(page_text[:1600])
            if not blocks:
                continue
            title, found = blocks[0]
            author = found or author
        if not author:
            author = byline_from(page_text)
        if AD.search(pages.get((issue, article["page_start"]), "")[:240]) and quality.title_flags(title, author, verified):
            continue
        add(issue, title, author, article["page_start"], article.get("summary") or "", article.get("confidence") or "medium")

    rebuilt.sort(key=lambda item: (item["issue"], item["page_start"], item["title"]))
    flagged = [(item, quality.title_flags(item["title"], item["authors"], verified)) for item in rebuilt]
    flagged = [item for item in flagged if item[1]]
    print("articles", len(rebuilt), "flagged after", len(flagged), flush=True)
    for item, reasons in flagged[:30]:
        print(" FLAG", item["issue"], item["title"], reasons)
    from collections import Counter
    counts = Counter(item["section"] for item in rebuilt)
    for key in ["feature-editorials", "community-updates", "israel-news", "photos", "humor"]:
        print(f"  {key} {counts[key]}")
    print("with authors", sum(1 for item in rebuilt if item["authors"]))
    print("\n# 100-107")
    for issue in range(100, 108):
        rows = [item for item in rebuilt if item["issue"] == issue]
        print(f"\n## {issue} ({len(rows)})")
        for item in rows:
            who = f" — {item['authors']}" if item["authors"] else ""
            print(f"  p{item['page_start']} [{item['section']}] {item['title']}{who}")

    out = {"generatedAt": "2026-12-14T21:20:00.000Z", "articles": rebuilt}
    (ROOT / "data/megillah-articles.json").write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")
    (ROOT / "data/megillah-verified-titles.json").write_text(json.dumps(sorted(verified), indent=2) + "\n")
    print("wrote", len(rebuilt), flush=True)


if __name__ == "__main__":
    main()
