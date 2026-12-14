"""Flag article titles that are not a printed headline."""
import json
import re
from pathlib import Path

ROOT = Path("/workspace")
WORDS = {line.strip().lower() for line in Path("/usr/share/dict/words").read_text().splitlines() if line.strip()}
CUSTOM = {
    "megillah", "mashadi", "mashadis", "shabbat", "torah", "israel", "israeli", "purim",
    "kanissa", "umjca", "myc", "pesach", "chanukah", "hanukkah", "yom", "kippur", "rosh",
    "hashanah", "farsi", "bikkur", "cholim", "jamaati", "foodfest", "soiree", "soirée",
    "aliyah", "zionism", "zionist", "gaza", "idf", "hostage", "hostages", "antisemitism",
    "talmud", "minyan", "mitzvah", "mitzvot", "shabbat", "chumash", "parasha", "halacha",
    "mashhad", "great", "neck", "umjca", "shaare", "rachamim", "shalom", "tova", "ohr",
    "esther", "magen", "ephraim", "bibi", "baba", "khesed", "chesed", "takana", "syrian",
    "persian", "iranian", "iran", "zion", "jerusalem", "tel", "aviv", "washington",
    "dc", "d.c", "io", "nyc", "ny", "usa", "mesa", "sbm", "kosherist", "nou", "elul",
    "yosef", "assaret", "diberot", "ha", "am", "chai", "z", "zl",     "aliya", "aliyah",
    "ivread", "chabad", "s'winter", "swinter", "kashering", "kasher",
    "shmuel", "sephardic", "munchie", "munchies", "gabbay", "gabbays",
}
SMALL = {"of", "the", "and", "a", "to", "for", "in", "on", "with", "from", "by", "or", "an", "as", "at", "vs", "its", "our", "your"}
NAME_TOKENS = set()


def load_names() -> None:
    if NAME_TOKENS:
        return
    people = json.loads((ROOT / "data/contributors-list.json").read_text())
    blobs = []
    for person in people.get("contributors", []):
        blobs.append(person.get("name") or "")
        blobs.extend(person.get("aliases") or [])
    aliases = json.loads((ROOT / "data/megillah-author-aliases.json").read_text())
    for merge in aliases.get("merges", []):
        blobs.append(merge.get("canonical") or "")
        blobs.extend(merge.get("aliases") or [])
    for blob in blobs:
        for token in re.findall(r"[A-Za-z][A-Za-z'’-]{2,}", blob):
            NAME_TOKENS.add(token.lower().replace("’", "'"))


def fold(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip().lower()


def tokens(title: str) -> list[str]:
    return re.findall(r"[A-Za-z][A-Za-z'’-]*", title.replace("’", "'"))


def known(word: str) -> bool:
    load_names()
    low = word.lower().replace("’", "'")
    if low in SMALL or low in CUSTOM or low in WORDS or low in NAME_TOKENS:
        return True
    if low.endswith("'s") and known(low[:-2]):
        return True
    if "-" in low:
        parts = [part for part in low.split("-") if part]
        return bool(parts) and all(known(part) for part in parts)
    return False


def title_flags(title: str, author: str = "", verified: set[str] | None = None) -> list[str]:
    cleaned = re.sub(r"\s+", " ", title).strip()
    reasons = []
    if re.search(r"[\[\]{}|]", cleaned):
        reasons.append("brackets")
    if re.search(r"([A-Za-z])\1\1", cleaned):
        reasons.append("repeated")
    if re.match(r"^(by|written by|submitted by)\b", cleaned, re.I):
        reasons.append("byline")
    if re.search(r"megillah,\s*number|table of contents|made possible|our sponsors|our supporters", cleaned, re.I):
        reasons.append("header")
    if author and fold(cleaned) == fold(author):
        reasons.append("author-name")
    words = tokens(cleaned)
    unknown = [word for word in words if not known(word)]
    verified = verified or set()
    trusted = fold(cleaned) in verified
    if unknown and not trusted:
        reasons.append("non-dictionary")
    real = [word for word in words if known(word) or trusted]
    if len(real) < 3 and not trusted:
        reasons.append("short")
    if re.search(r"\b[A-Z]{2}$", cleaned) and not re.search(r"\b(NY|DC|IO|US|UK)$", cleaned):
        reasons.append("trailing")
    if words and all(word.lower() in NAME_TOKENS or word.lower() in {"rabbi", "dr", "mr", "mrs", "ms"} for word in words) and len(words) <= 6:
        reasons.append("author-name")
    return reasons


def prose_ok(text: str) -> bool:
    cleaned = re.sub(r"\s+", " ", text).strip()
    if len(cleaned) < 80:
        return False
    if re.search(r"(.)\1\1", cleaned) or re.search(r"[\[\]{}|_]{2,}", cleaned):
        return False
    if re.match(r"^by\b", cleaned, re.I):
        return False
    words = tokens(cleaned)
    if len(words) < 18:
        return False
    good = sum(1 for word in words if known(word))
    return good / len(words) >= 0.82
