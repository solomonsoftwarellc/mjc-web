"""Sample each issue cover and store a deepened accent color."""

import json
import urllib.request
from collections import defaultdict
from pathlib import Path

from PIL import Image

ROOT = Path("/workspace")
OUT = ROOT / "data" / "megillah-accents.json"
BUCKET = "https://firebasestorage.googleapis.com/v0/b/megillah-data.firebasestorage.app/o/"


def hex_of(r, g, b):
    return f"#{r:02x}{g:02x}{b:02x}"


def accent(path: Path) -> str:
    image = Image.open(path).convert("RGB")
    image.thumbnail((80, 110))
    bins = defaultdict(lambda: [0, 0, 0, 0])
    width, height = image.size
    for index, (r, g, b) in enumerate(image.getdata()):
        y = index // width
        mx = max(r, g, b)
        mn = min(r, g, b)
        if mx < 28:
            continue
        sat = (mx - mn) / mx if mx else 0
        if sat < 0.18 and mx > 210:
            continue
        if sat < 0.12:
            continue
        hue = 0
        span = mx - mn or 1
        if mx == r:
            hue = ((g - b) / span) % 6
        elif mx == g:
            hue = (b - r) / span + 2
        else:
            hue = (r - g) / span + 4
        bucket = int(hue * 4) % 24
        weight = sat * (0.45 if mx > 210 else 1) * (4 if y < height * 0.28 else 1)
        cell = bins[bucket]
        cell[0] += r * weight
        cell[1] += g * weight
        cell[2] += b * weight
        cell[3] += weight
    if not bins:
        return "#0d224f"
    bucket = max(bins, key=lambda key: bins[key][3])
    total = bins[bucket][3] or 1
    r, g, b = (int(bins[bucket][i] / total) for i in range(3))
    # Bright covers (the yellow of issue 105) use a deeper shade for the line.
    luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    if luminance > 0.62:
        r, g, b = (int(channel * 0.62) for channel in (r, g, b))
    return hex_of(r, g, b)


def main():
    issues = sorted(int(path.stem) for path in (ROOT / "data" / "megillah-index").glob("*.json") if path.stem.isdigit())
    colors = {}
    cache = Path("/tmp/covers")
    cache.mkdir(exist_ok=True)
    for issue in issues:
        dest = cache / f"{issue}.jpg"
        if not dest.exists() or dest.stat().st_size < 1000:
            url = BUCKET + f"megillah-pages%2F{issue}%2F1.jpg?alt=media"
            try:
                urllib.request.urlretrieve(url, dest)
            except Exception:
                continue
        try:
            colors[str(issue)] = accent(dest)
        except Exception:
            continue
        print(issue, colors[str(issue)])
    OUT.write_text(json.dumps(colors, indent=2) + "\n")
    print("wrote", len(colors))


if __name__ == "__main__":
    main()
