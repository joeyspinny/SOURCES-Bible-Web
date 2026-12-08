#!/usr/bin/env python3
"""
Generate compact public/og-meta.json (~18-24 KB) for Cloudflare Pages Functions
dynamic per-verse, per-chapter, per-book, per-manuscript, and per-trail Open Graph cards.

Strictly excludes copyrighted translation text and ships only scholarly metadata,
manuscript dates/names, and archival image paths.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATASET_PATH = ROOT / "src" / "data" / "bibleDataset.json"
TRAILS_PATH = ROOT / "src" / "data" / "manuscriptTrails.ts"
PIXEL_MAP_DIR = ROOT / "public" / "pixel-map"
OUTPUT_PATH = ROOT / "public" / "og-meta.json"


def trim_summary(text: str, max_len: int = 125) -> str:
    cleaned = re.sub(r"\s+", " ", (text or "").strip())
    if len(cleaned) <= max_len:
        return cleaned
    return cleaned[: max_len - 3].rstrip() + "..."


def find_pixel_folio_image(
    book_id: str, chapter: int, verse: int, preferred_ms_id: str | None = None
) -> tuple[str | None, str | None]:
    p = PIXEL_MAP_DIR / book_id / f"{chapter}.json"
    if not p.is_file():
        return None, None
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        entries = data.get("verses", {}).get(str(verse), [])
        if not isinstance(entries, list) or not entries:
            return None, None
        if preferred_ms_id:
            for e in entries:
                if e.get("manuscriptId") == preferred_ms_id and e.get("imagePath"):
                    return e.get("manuscriptId"), e.get("imagePath")
        for e in entries:
            if e.get("imagePath"):
                return e.get("manuscriptId"), e.get("imagePath")
    except Exception:
        return None, None
    return None, None


def extract_trails_from_ts(ts_text: str) -> dict[str, dict]:
    trails: dict[str, dict] = {}
    trail_blocks = re.split(r"\n  \{\n    id: '", ts_text)[1:]
    for blk in trail_blocks:
        tid_m = re.match(r"([a-z-]+)'", blk)
        if not tid_m:
            continue
        tid = tid_m.group(1)

        def grab(field: str, scope: str) -> str:
            m = re.search(
                rf"{field}:\s*(?:\n\s*)?(['\"])((?:\\.|(?!\1).)*?)\1",
                scope,
                re.DOTALL,
            )
            return m.group(2).replace("\\'", "'") if m else ""

        eyebrow = grab("eyebrow", blk)
        title = grab("title", blk)
        intro = grab("intro", blk)

        stops_out = []
        stop_parts = blk.split("      {\n        id: '")[1:]
        for sp in stop_parts:
            book_id = grab("bookId", sp)
            ch_m = re.search(r"chapter:\s*(\d+)", sp)
            v_m = re.search(r"verse:\s*(\d+)", sp)
            ch = int(ch_m.group(1)) if ch_m else 1
            v = int(v_m.group(1)) if v_m else 1
            ref = grab("reference", sp)
            stitle = grab("title", sp)
            found_text = grab("foundText", sp)
            ms_id, img_path = find_pixel_folio_image(book_id, ch, v)
            stops_out.append(
                {
                    "bookId": book_id,
                    "chapter": ch,
                    "verse": v,
                    "ref": ref,
                    "title": stitle,
                    "summary": trim_summary(found_text, 120),
                    "msId": ms_id or "",
                    "img": img_path or "",
                }
            )

        trails[tid] = {
            "eyebrow": eyebrow,
            "title": title,
            "intro": trim_summary(intro, 125),
            "stops": stops_out,
        }
    return trails


def main() -> None:
    dataset = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
    ts_text = TRAILS_PATH.read_text(encoding="utf-8")

    manuscripts: dict[str, dict] = {}
    for ms in dataset.get("manuscripts", []):
        ms_id = ms["id"]
        entry: dict[str, str] = {
            "name": ms["name"],
            "siglum": ms["siglum"],
            "date": ms["dateDisplay"],
        }
        if ms.get("imagePath"):
            entry["img"] = ms["imagePath"]
        manuscripts[ms_id] = entry

    books: dict[str, dict] = {}
    for bk in dataset.get("books", []):
        b_id = bk["id"]
        ms_id = bk.get("oldestSourceManuscriptId", "")
        default_img = manuscripts.get(ms_id, {}).get("img", "")
        if not default_img:
            for cand in bk.get("manuscriptIds", []):
                cand_img = manuscripts.get(cand, {}).get("img", "")
                if cand_img:
                    default_img = cand_img
                    break
        b_entry: dict[str, object] = {
            "name": bk["name"],
            "ch": bk["chapterCount"],
            "w": len(bk.get("manuscriptIds", [])),
            "msId": ms_id,
        }
        if default_img:
            b_entry["img"] = default_img
        books[b_id] = b_entry

    trails = extract_trails_from_ts(ts_text)

    spotlights: dict[str, dict] = {}
    for vp in dataset.get("verseProvenances", []):
        b_id = vp["bookId"]
        ch = int(vp["chapter"])
        v = int(vp["verse"])
        key = f"{b_id}:{ch}:{v}"
        scrolls = vp.get("originalScrolls") or []
        pref_ms = scrolls[0].get("manuscriptId") if scrolls else None
        px_ms, px_img = find_pixel_folio_image(b_id, ch, v, pref_ms)
        ms_id = px_ms or pref_ms or str(books.get(b_id, {}).get("msId", ""))
        img_path = px_img or str(manuscripts.get(ms_id, {}).get("img", ""))

        note = vp.get("assumptionSummary") or ""
        if not note:
            cs = vp.get("consolidatedSolution") or {}
            note = cs.get("note") or cs.get("summary") or ""
        if not note and scrolls:
            note = scrolls[0].get("notes") or ""

        entry: dict[str, str] = {}
        if ms_id:
            entry["msId"] = ms_id
        if img_path:
            entry["img"] = img_path
        if note:
            entry["summary"] = trim_summary(note, 125)
        if entry:
            spotlights[key] = entry

    for t in trails.values():
        for st in t["stops"]:
            key = f"{st['bookId']}:{st['chapter']}:{st['verse']}"
            if not st["msId"] and key in spotlights:
                st["msId"] = spotlights[key].get("msId", "")
            if not st["img"] and key in spotlights:
                st["img"] = spotlights[key].get("img", "")
            if not st["img"] and st["msId"] in manuscripts:
                st["img"] = manuscripts[st["msId"]].get("img", "")
            if key not in spotlights:
                spotlights[key] = {
                    k: val
                    for k, val in {
                        "msId": st["msId"],
                        "img": st["img"],
                        "summary": st["summary"],
                    }.items()
                    if val
                }

    out = {
        "books": books,
        "manuscripts": manuscripts,
        "trails": trails,
        "spotlights": spotlights,
    }

    serialized = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    OUTPUT_PATH.write_text(serialized, encoding="utf-8")
    size_kb = len(serialized.encode("utf-8")) / 1024.0
    print(
        f"Wrote {OUTPUT_PATH} ({size_kb:.2f} KiB): "
        f"{len(books)} books, {len(manuscripts)} manuscripts, "
        f"{len(trails)} trails, {len(spotlights)} spotlights"
    )


if __name__ == "__main__":
    main()
