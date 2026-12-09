#!/usr/bin/env python3
"""
Generate compact public/og-meta.json for Cloudflare Pages Functions
dynamic per-verse, per-chapter, per-book, per-manuscript, and per-story Open Graph cards.

Strictly excludes copyrighted translation text and ships only scholarly metadata,
manuscript dates/names, and archival image paths.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATASET_PATH = ROOT / "src" / "data" / "bibleDataset.json"
STORY_EXAMPLES_PATH = ROOT / "src" / "data" / "storyManuscriptExamples.ts"
PIXEL_MAP_DIR = ROOT / "public" / "pixel-map"
OUTPUT_PATH = ROOT / "public" / "og-meta.json"


def trim_summary(text: str, max_len: int = 125) -> str:
    cleaned = re.sub(r"\s+", " ", (text or "").strip())
    if len(cleaned) <= max_len:
        return cleaned
    return cleaned[: max_len - 3].rstrip() + "..."


def find_pixel_folio_images(
    book_id: str, chapter: int, verse: int, preferred_ms_id: str | None = None
) -> tuple[str | None, str | None, dict[str, str]]:
    p = PIXEL_MAP_DIR / book_id / f"{chapter}.json"
    by_ms: dict[str, str] = {}
    if not p.is_file():
        return None, None, by_ms
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        entries = data.get("verses", {}).get(str(verse), [])
        if not isinstance(entries, list) or not entries:
            return None, None, by_ms
        for e in entries:
            ms_id = e.get("manuscriptId")
            img = e.get("imagePath")
            if ms_id and img and ms_id not in by_ms:
                by_ms[ms_id] = img
        if preferred_ms_id and preferred_ms_id in by_ms:
            return preferred_ms_id, by_ms[preferred_ms_id], by_ms
        for e in entries:
            if e.get("imagePath"):
                return e.get("manuscriptId"), e.get("imagePath"), by_ms
    except Exception:
        return None, None, by_ms
    return None, None, by_ms


def extract_story_examples(ts_text: str) -> dict[str, dict]:
    examples: dict[str, dict] = {}
    blocks = re.split(r"\n  \{\n    id: '", ts_text)[1:]
    for blk in blocks:
        id_m = re.match(r"([a-z0-9-]+)'", blk)
        if not id_m:
            continue
        ex_id = id_m.group(1)

        def grab(field: str, scope: str) -> str:
            m = re.search(
                rf"{field}:\s*(?:\n\s*)?(['\"])((?:\\.|(?!\1).)*?)\1",
                scope,
                re.DOTALL,
            )
            return m.group(2).replace("\\'", "'") if m else ""

        book_id = grab("bookId", blk)
        ch_m = re.search(r"chapter:\s*(\d+)", blk)
        v_m = re.search(r"verse:\s*(\d+)", blk)
        ch = int(ch_m.group(1)) if ch_m else 1
        v = int(v_m.group(1)) if v_m else 1
        ref = grab("reference", blk)
        title = grab("title", blk)
        summary = grab("insightSummary", blk)
        ms_id = grab("manuscriptId", blk)
        img_path = grab("imagePath", blk)

        examples[ex_id] = {
            "bookId": book_id,
            "chapter": ch,
            "verse": v,
            "ref": ref,
            "title": title,
            "summary": trim_summary(summary, 125),
            "msId": ms_id,
            "img": img_path,
        }
    return examples


def main() -> None:
    dataset = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
    story_text = STORY_EXAMPLES_PATH.read_text(encoding="utf-8")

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

    story_examples = extract_story_examples(story_text)

    spotlights: dict[str, dict] = {}
    for vp in dataset.get("verseProvenances", []):
        b_id = vp["bookId"]
        ch = int(vp["chapter"])
        v = int(vp["verse"])
        key = f"{b_id}:{ch}:{v}"
        scrolls = vp.get("originalScrolls") or []
        pref_ms = scrolls[0].get("manuscriptId") if scrolls else None
        px_ms, px_img, by_ms = find_pixel_folio_images(b_id, ch, v, pref_ms)
        ms_id = px_ms or pref_ms or str(books.get(b_id, {}).get("msId", ""))
        img_path = px_img or str(manuscripts.get(ms_id, {}).get("img", ""))

        note = vp.get("assumptionSummary") or ""
        if not note:
            cs = vp.get("consolidatedSolution") or {}
            note = cs.get("note") or cs.get("summary") or ""
        if not note and scrolls:
            note = scrolls[0].get("notes") or ""

        entry: dict[str, object] = {}
        if ms_id:
            entry["msId"] = ms_id
        if img_path:
            entry["img"] = img_path
        if by_ms:
            entry["byMs"] = by_ms
        if note:
            entry["summary"] = trim_summary(note, 125)
        if entry:
            spotlights[key] = entry

    for ex in story_examples.values():
        key = f"{ex['bookId']}:{ex['chapter']}:{ex['verse']}"
        _, _, by_ms = find_pixel_folio_images(ex["bookId"], ex["chapter"], ex["verse"], ex["msId"])
        if key not in spotlights:
            spot_entry: dict[str, object] = {
                "msId": ex["msId"],
                "img": ex["img"],
                "summary": ex["summary"],
            }
            if by_ms:
                spot_entry["byMs"] = by_ms
            spotlights[key] = spot_entry
        else:
            if ex["img"] and not spotlights[key].get("img"):
                spotlights[key]["img"] = ex["img"]
            if by_ms:
                spotlights[key]["byMs"] = by_ms

    out = {
        "books": books,
        "manuscripts": manuscripts,
        "storyExamples": story_examples,
        "spotlights": spotlights,
    }

    serialized = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    OUTPUT_PATH.write_text(serialized, encoding="utf-8")
    size_kb = len(serialized.encode("utf-8")) / 1024.0
    print(
        f"Wrote {OUTPUT_PATH} ({size_kb:.2f} KiB): "
        f"{len(books)} books, {len(manuscripts)} manuscripts, "
        f"{len(story_examples)} storyExamples, {len(spotlights)} spotlights"
    )


if __name__ == "__main__":
    main()
