#!/usr/bin/env python3
"""Audit and fetch authentic public-domain / Creative Commons Qumran (Dead Sea Scrolls)
manuscript photographs from Wikimedia Commons.

Policy (100% historical honesty):
  - Only verified, authentic photographs of the specific Qumran scroll/fragment matching
    each cataloged manuscript ID are downloaded and attached.
  - Never attach photographs of Qumran caves, jars, medieval synagogue scrolls, non-biblical
    scrolls, or different Qumran catalog numbers to an unrelated manuscript ID.
  - Uses IPv4-only `curl -4` with a compliant Wikimedia User-Agent.
  - Normalizes each fetched image with Pillow (RGB JPEG, max width 1400px, quality 85,
    verified > 15 KB) and writes to BOTH:
      - /home/antigravity/bible-sources-app/public/images/manuscripts/qumran/
      - /home/antigravity/bible-sources-mobile/public/images/manuscripts/qumran/
  - Updates ONLY `imagePath` and `imageCredit` on `dead_sea_scrolls` manuscripts in:
      - /home/antigravity/bible-sources-app/data/manuscripts.json
      - /home/antigravity/bible-sources-app/src/data/bibleDataset.json
      - /home/antigravity/bible-sources-mobile/src/data/bibleDataset.json
"""

from __future__ import annotations

from io import BytesIO
import json
from pathlib import Path
import subprocess
import sys
import urllib.parse

from PIL import Image, ImageOps

UA = "BibleSourcesQumranFetcher/1.0 (https://github.com/bible-sources; educational archival tool)"

APP_ROOT = Path("/home/antigravity/bible-sources-app")
MOBILE_ROOT = Path("/home/antigravity/bible-sources-mobile")

APP_QUMRAN_DIR = APP_ROOT / "public" / "images" / "manuscripts" / "qumran"
MOBILE_QUMRAN_DIR = MOBILE_ROOT / "public" / "images" / "manuscripts" / "qumran"

MANUSCRIPTS_JSON = APP_ROOT / "data" / "manuscripts.json"
APP_DATASET_JSON = APP_ROOT / "src" / "data" / "bibleDataset.json"
MOBILE_DATASET_JSON = MOBILE_ROOT / "src" / "data" / "bibleDataset.json"

MAX_WIDTH = 1400
JPEG_QUALITY = 85
MIN_BYTES = 15_000

# Verified authentic Wikimedia Commons manuscript photographs to fetch/upgrade into
# /images/manuscripts/qumran/<manuscriptId>.jpg.
#
# Notes:
# - 4qpaleoexod-m (4Q22): newly fetched genuine Paleo-Hebrew Exodus Cave 4 fragments
#   photographed at the Jordan Archaeological Museum, Amman (Berthold Werner, CC BY-SA 3.0).
# - 11qps-a (11Q5): upgraded from an annotated slide graphic to a clean authentic
#   photograph of the Great Psalms Scroll parchment columns with Paleo-Hebrew Tetragrammaton.
# - 4qgen-g (4Q7): upgraded from a composite with English KJV text to the clean cropped
#   photograph of the 4QGen^g Genesis 1:1-11 fragment (original /images/manuscripts/4qgen-g.jpg
#   is preserved untouched on disk so existing Genesis 1 pixel-map coordinates remain valid).
VERIFIED_COMMONS_QUMRAN: dict[str, dict[str, str]] = {
    "4qpaleoexod-m": {
        "commons_title": "File:Amman BW 12.JPG",
        "imageCredit": (
            "Wikimedia Commons (CC BY-SA 3.0, photo by Berthold Werner) — "
            "4QpaleoExodᵐ (4Q22), Qumran Cave 4, Jordan Archaeological Museum, Amman"
        ),
    },
    "11qps-a": {
        "commons_title": "File:Psalms Scroll 11Q5.jpg",
        "imageCredit": (
            "Wikimedia Commons (Public domain) — "
            "Great Psalms Scroll 11QPsᵃ (11Q5), Qumran Cave 11, Shrine of the Book / Israel Museum"
        ),
    },
    "4qgen-g": {
        "commons_title": "File:Genesis 1 Dead Sea Scroll (Cropped).jpg",
        "imageCredit": (
            "Wikimedia Commons (CC0) — "
            "Dead Sea Scroll fragment 4QGenᵍ (4Q7), Qumran Cave 4, Israel Antiquities Authority"
        ),
    },
}


def curl_get(url: str) -> bytes:
    cmd = ["curl", "-4", "-sSLf", "-A", UA, "--max-time", "30", url]
    return subprocess.check_output(cmd)


def resolve_commons_url(commons_title: str) -> str:
    params = {
        "action": "query",
        "titles": commons_title,
        "prop": "imageinfo",
        "iiprop": "url|size|mime",
        "format": "json",
    }
    api_url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    data = json.loads(curl_get(api_url).decode("utf-8"))
    pages = data.get("query", {}).get("pages", {})
    for pid, page in pages.items():
        if int(pid) > 0 and page.get("imageinfo"):
            return page["imageinfo"][0]["url"]
    raise RuntimeError(f"Wikimedia Commons file not found: {commons_title}")


def normalize_and_save(raw: bytes, dest_paths: list[Path]) -> tuple[int, int, int]:
    with Image.open(BytesIO(raw)) as im:
        im = ImageOps.exif_transpose(im)
        if im.mode != "RGB":
            im = im.convert("RGB")
        w, h = im.size
        if w > MAX_WIDTH:
            new_h = max(1, round(h * (MAX_WIDTH / w)))
            im = im.resize((MAX_WIDTH, new_h), Image.Resampling.LANCZOS)
            w, h = im.size
        buf = BytesIO()
        im.save(buf, format="JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
        jpeg_bytes = buf.getvalue()

    if len(jpeg_bytes) < MIN_BYTES:
        raise ValueError(f"Output JPEG too small ({len(jpeg_bytes)} bytes < {MIN_BYTES})")

    # Verify the written JPEG parses cleanly via PIL
    with Image.open(BytesIO(jpeg_bytes)) as check_im:
        check_im.verify()

    for path in dest_paths:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(jpeg_bytes)

    return w, h, len(jpeg_bytes)


def update_manuscript_list(items: list[dict], updates: dict[str, dict[str, str]]) -> int:
    changed = 0
    for m in items:
        if m.get("tradition") != "dead_sea_scrolls":
            continue
        mid = m.get("id")
        if mid in updates:
            m["imagePath"] = updates[mid]["imagePath"]
            m["imageCredit"] = updates[mid]["imageCredit"]
            changed += 1
    return changed


def sync_datasets(updates: dict[str, dict[str, str]]) -> None:
    # 1. Update manuscripts.json
    ms_list = json.loads(MANUSCRIPTS_JSON.read_text(encoding="utf-8"))
    n_ms = update_manuscript_list(ms_list, updates)
    MANUSCRIPTS_JSON.write_text(
        json.dumps(ms_list, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print(f"Updated {n_ms} dead_sea_scrolls entries in {MANUSCRIPTS_JSON}")

    # 2. Sync ONLY imagePath & imageCredit on dead_sea_scrolls entries in both bibleDataset.json files
    for ds_path in (APP_DATASET_JSON, MOBILE_DATASET_JSON):
        ds = json.loads(ds_path.read_text(encoding="utf-8"))
        n_ds = update_manuscript_list(ds["manuscripts"], updates)
        ds_path.write_text(
            json.dumps(ds, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
        )
        print(f"Synced {n_ds} dead_sea_scrolls entries in {ds_path}")


def verify_all_dss_assets() -> None:
    ms_list = json.loads(MANUSCRIPTS_JSON.read_text(encoding="utf-8"))
    dss = [m for m in ms_list if m.get("tradition") == "dead_sea_scrolls"]
    with_img = []
    without_img = []

    for m in dss:
        mid = m["id"]
        ip = m.get("imagePath")
        if not ip:
            without_img.append(mid)
            continue
        for label, root in (("app", APP_ROOT), ("mobile", MOBILE_ROOT)):
            full = root / "public" / ip.lstrip("/")
            if not full.exists():
                raise FileNotFoundError(f"[{label}] Missing DSS image for {mid}: {full}")
            size = full.stat().st_size
            if size < MIN_BYTES:
                raise ValueError(f"[{label}] DSS image too small for {mid}: {size} bytes")
            with Image.open(full) as im:
                im.verify()
            with Image.open(full) as im:
                dims = im.size
        with_img.append((mid, ip, dims, size))

    print(f"\n=== Verified Dead Sea Scrolls Coverage ({len(with_img)}/{len(dss)} with authentic photos) ===")
    for mid, ip, dims, size in with_img:
        print(f"  [OK] {mid:<16} -> {ip:<42} ({dims[0]}x{dims[1]}, {size // 1024} KB)")
    print(f"Without authentic Commons scroll-specific photo ({len(without_img)}): {', '.join(without_img)}")


def audit_isaiah_1qisa_a() -> None:
    for label, root in (("app", APP_ROOT), ("mobile", MOBILE_ROOT)):
        pub = root / "public"
        col_dir = pub / "images" / "dss" / "1qisa-a"
        for i in range(1, 55):
            col_path = col_dir / f"col_{i:02d}.jpg"
            if not col_path.exists() or col_path.stat().st_size < MIN_BYTES:
                raise FileNotFoundError(f"[{label}] Invalid 1QIsa-a column JPEG: {col_path}")
            with Image.open(col_path) as im:
                im.verify()

        total_verses = 0
        total_1q_entries = 0
        for ch in range(1, 67):
            pm_path = pub / "pixel-map" / "isaiah" / f"{ch}.json"
            data = json.loads(pm_path.read_text(encoding="utf-8"))
            for vnum, entries in data.get("verses", {}).items():
                total_verses += 1
                q_entries = [e for e in entries if e.get("manuscriptId") == "1qisa-a"]
                if not q_entries:
                    raise ValueError(f"[{label}] Isaiah {ch}:{vnum} missing 1qisa-a entry")
                for e in q_entries:
                    total_1q_entries += 1
                    img_full = pub / e["imagePath"].lstrip("/")
                    if not img_full.exists():
                        raise FileNotFoundError(f"[{label}] Missing referenced image {e['imagePath']}")
        print(
            f"[{label}] Isaiah 1QIsa-a audit PASSED: 66/66 chapters, {total_verses} verses, "
            f"{total_1q_entries} 1qisa-a entries, 54/54 verified column JPEGs"
        )


def main() -> int:
    updates: dict[str, dict[str, str]] = {}
    for mid, spec in VERIFIED_COMMONS_QUMRAN.items():
        title = spec["commons_title"]
        print(f"Fetching {mid} from Wikimedia Commons ({title})...")
        url = resolve_commons_url(title)
        raw = curl_get(url)
        app_dest = APP_QUMRAN_DIR / f"{mid}.jpg"
        mob_dest = MOBILE_QUMRAN_DIR / f"{mid}.jpg"
        w, h, nbytes = normalize_and_save(raw, [app_dest, mob_dest])
        print(f"  Saved {mid}.jpg -> {w}x{h}, {nbytes // 1024} KB (both apps)")
        updates[mid] = {
            "imagePath": f"/images/manuscripts/qumran/{mid}.jpg",
            "imageCredit": spec["imageCredit"],
        }

    sync_datasets(updates)
    verify_all_dss_assets()
    audit_isaiah_1qisa_a()
    return 0


if __name__ == "__main__":
    sys.exit(main())
