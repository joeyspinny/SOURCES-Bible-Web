#!/usr/bin/env python3
"""Fetch and index complete public-domain Leningrad Codex (B19A, 1008 CE) Hebrew folios.

Sources (all public domain / open academic datasets):
  - Folio-to-verse index: Christopher V. Kimball's UXLC / WSRP LCIndex.xml (https://www.tanach.us/XSL/LCIndex.xml)
  - WLC verse XML for English-to-MT versification alignment: https://www.tanach.us/Books/Tanach.xml.zip
  - High-resolution color parchment photographs: West Semitic Research / Sefaria
    (https://manuscripts.sefaria.org/leningrad-color/BIB_LENCDX_F<NNN><A|B>.jpg)

Outputs:
  - /home/antigravity/bible-sources-app/public/images/leningrad/folio_<NNN><r|v>.jpg
  - /home/antigravity/bible-sources-app/public/bible-text/folio-index.json
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from difflib import SequenceMatcher
from html.parser import HTMLParser
from io import BytesIO
import json
from pathlib import Path
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
import zipfile

from PIL import Image

APP_ROOT = Path("/home/antigravity/bible-sources-app")
BIBLE_TEXT_DIR = APP_ROOT / "public" / "bible-text"
ORIGINAL_DIR = BIBLE_TEXT_DIR / "original"
BSB_DIR = BIBLE_TEXT_DIR / "bsb"
MANIFEST_PATH = BIBLE_TEXT_DIR / "manifest.json"
OUT_IMAGES_DIR = APP_ROOT / "public" / "images" / "leningrad"
OUT_INDEX_PATH = BIBLE_TEXT_DIR / "folio-index.json"
CACHE_DIR = Path("/tmp/leningrad_cache")

LCINDEX_URL = "https://www.tanach.us/XSL/LCIndex.xml"
TANACH_ZIP_URL = "https://www.tanach.us/Books/Tanach.xml.zip"
SEFARIA_FOLIO_URL = "https://manuscripts.sefaria.org/leningrad-color/BIB_LENCDX_F{pid}.jpg"

TARGET_WIDTH = 880
JPEG_QUALITY = 72

# Sifrei Emet (Psalms, Job, Proverbs) are written in a 2-column poetic layout in B19A;
# all other 36 books of the Hebrew Bible use a 3-column layout.
TWO_COLUMN_BOOKS = {"psalms", "job", "proverbs"}

OT_BOOK_META = {
    "genesis": ("Genesis", "Books/Genesis.xml", "בראשית"),
    "exodus": ("Exodus", "Books/Exodus.xml", "שמות"),
    "leviticus": ("Leviticus", "Books/Leviticus.xml", "ויקרא"),
    "numbers": ("Numbers", "Books/Numbers.xml", "במדבר"),
    "deuteronomy": ("Deuteronomy", "Books/Deuteronomy.xml", "דברים"),
    "joshua": ("Joshua", "Books/Joshua.xml", "יהושע"),
    "judges": ("Judges", "Books/Judges.xml", "שופטים"),
    "ruth": ("Ruth", "Books/Ruth.xml", "רות"),
    "1-samuel": ("1 Samuel", "Books/Samuel_1.xml", "שמואל א"),
    "2-samuel": ("2 Samuel", "Books/Samuel_2.xml", "שמואל ב"),
    "1-kings": ("1 Kings", "Books/Kings_1.xml", "מלכים א"),
    "2-kings": ("2 Kings", "Books/Kings_2.xml", "מלכים ב"),
    "1-chronicles": ("1 Chronicles", "Books/Chronicles_1.xml", "דברי הימים א"),
    "2-chronicles": ("2 Chronicles", "Books/Chronicles_2.xml", "דברי הימים ב"),
    "ezra": ("Ezra", "Books/Ezra.xml", "עזרא"),
    "nehemiah": ("Nehemiah", "Books/Nehemiah.xml", "נחמיה"),
    "esther": ("Esther", "Books/Esther.xml", "אסתר"),
    "job": ("Job", "Books/Job.xml", "איוב"),
    "psalms": ("Psalms", "Books/Psalms.xml", "תהלים"),
    "proverbs": ("Proverbs", "Books/Proverbs.xml", "משלי"),
    "ecclesiastes": ("Ecclesiastes", "Books/Ecclesiastes.xml", "קהלת"),
    "song-of-solomon": ("Song of Songs", "Books/Song_of_Songs.xml", "שיר השירים"),
    "isaiah": ("Isaiah", "Books/Isaiah.xml", "ישעיהו"),
    "jeremiah": ("Jeremiah", "Books/Jeremiah.xml", "ירמיהו"),
    "lamentations": ("Lamentations", "Books/Lamentations.xml", "איכה"),
    "ezekiel": ("Ezekiel", "Books/Ezekiel.xml", "יחזקאל"),
    "daniel": ("Daniel", "Books/Daniel.xml", "דניאל"),
    "hosea": ("Hosea", "Books/Hosea.xml", "הושע"),
    "joel": ("Joel", "Books/Joel.xml", "יואל"),
    "amos": ("Amos", "Books/Amos.xml", "עמוס"),
    "obadiah": ("Obadiah", "Books/Obadiah.xml", "עובדיה"),
    "jonah": ("Jonah", "Books/Jonah.xml", "יונה"),
    "micah": ("Micah", "Books/Micah.xml", "מיכה"),
    "nahum": ("Nahum", "Books/Nahum.xml", "נחום"),
    "habakkuk": ("Habakkuk", "Books/Habakkuk.xml", "חבקוק"),
    "zephaniah": ("Zephaniah", "Books/Zephaniah.xml", "צפניה"),
    "haggai": ("Haggai", "Books/Haggai.xml", "חגי"),
    "zechariah": ("Zechariah", "Books/Zechariah.xml", "זכריה"),
    "malachi": ("Malachi", "Books/Malachi.xml", "מלאכי"),
}


class TableParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.rows: list[list[str]] = []
        self.row: list[str] = []
        self.cell: list[str] = []
        self.in_td = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "tr":
            self.row = []
        elif tag == "td":
            self.in_td = True
            self.cell = []

    def handle_endtag(self, tag: str) -> None:
        if tag == "td":
            self.in_td = False
            self.row.append("".join(self.cell).strip())
        elif tag == "tr" and len(self.row) >= 3:
            self.rows.append(self.row)

    def handle_data(self, data: str) -> None:
        if self.in_td:
            self.cell.append(data)


def curl_download(url: str, dest: Path | None = None) -> bytes:
    cmd = ["curl", "-4", "-fsSL", "--retry", "3", "--retry-delay", "1", url]
    res = subprocess.run(cmd, capture_output=True, check=True)
    if dest is not None:
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(res.stdout)
    return res.stdout


def norm_heb(s: str) -> str:
    return "".join(ch for ch in s if "\u05d0" <= ch <= "\u05ea")


def wlc_verse_text(v_el: ET.Element) -> str:
    parts = []
    for child in v_el:
        if child.tag in ("w", "q"):
            parts.append("".join(child.itertext()))
    return norm_heb("".join(parts))


def pid_to_folio_label(pid: str) -> str:
    num = int(pid[:3])
    side = "r" if pid[3] == "A" else "v"
    return f"{num}{side}"


def pid_to_filename(pid: str) -> str:
    num = int(pid[:3])
    side = "r" if pid[3] == "A" else "v"
    return f"folio_{num:03d}{side}.jpg"


def parse_ref(s: str) -> tuple[int, int, str]:
    m = re.match(r"^(\d+):(\d+)([ab])?$", s.strip())
    if not m:
        raise ValueError(f"Invalid verse ref: {s!r}")
    return int(m.group(1)), int(m.group(2)), m.group(3) or ""


def load_lc_index(cache_dir: Path) -> tuple[dict[str, list[dict]], dict[str, list[tuple[str, str]]]]:
    lc_path = cache_dir / "LCIndex.xml"
    if not lc_path.exists():
        curl_download(LCINDEX_URL, lc_path)
    html = re.sub(r"<!--.*?-->", "", lc_path.read_text(encoding="utf-8"), flags=re.S)
    parser = TableParser()
    parser.feed(html)

    by_book: dict[str, list[dict]] = {}
    by_pid: dict[str, list[tuple[str, str]]] = {}
    for row in parser.rows:
        pid, bk, rng = row[0], row[1], row[2]
        note = row[3] if len(row) > 3 else ""
        if not re.match(r"^\d{3}[AB]$", pid):
            continue
        if not re.match(r"^\d+:\d+[ab]?\s*-\s*\d+:\d+[ab]?$", rng):
            continue
        a, b = rng.split("-")
        sc, sv, ss = parse_ref(a)
        ec, ev, es = parse_ref(b)
        entry = {
            "pid": pid,
            "range": rng.strip(),
            "start": (sc, sv, ss),
            "end": (ec, ev, es),
            "note": note.strip(),
        }
        by_book.setdefault(bk, []).append(entry)
        by_pid.setdefault(pid, []).append((bk, rng.strip()))
    return by_book, by_pid


def find_folio_for_wlc_verse(bk_entries: list[dict], wc: int, wv: int) -> dict:
    for entry in bk_entries:
        sc, sv, ss = entry["start"]
        ec, ev, _ = entry["end"]
        gt_start = ((wc, wv) > (sc, sv)) if ss == "b" else ((wc, wv) >= (sc, sv))
        le_end = (wc, wv) <= (ec, ev)
        if gt_start and le_end:
            return entry
    raise LookupError(f"Could not find folio for WLC {wc}:{wv}")


def build_folio_index(cache_dir: Path) -> tuple[dict, list[str]]:
    zip_path = cache_dir / "Tanach.xml.zip"
    if not zip_path.exists():
        curl_download(TANACH_ZIP_URL, zip_path)

    lci_by_book, lci_by_pid = load_lc_index(cache_dir)
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    ot_book_ids = list(manifest["books"].keys())[:39]

    # First pass: collect WLC verse word counts per (book, wc, wv) and align English -> WLC
    wlc_verses_by_book: dict[str, list[tuple[int, int, str, int]]] = {}
    eng_verses_by_book: dict[str, list[tuple[int, int, str]]] = {}
    eng_to_wlc_by_book: dict[str, list[tuple[int, int]]] = {}

    with zipfile.ZipFile(zip_path) as zf:
        for bid in ot_book_ids:
            tname, xml_path, _ = OT_BOOK_META[bid]
            root = ET.fromstring(zf.read(xml_path))
            wlc_list: list[tuple[int, int, str, int]] = []
            for c_el in root.findall(".//tanach/book/c"):
                cn = int(c_el.attrib["n"])
                for v_el in c_el.findall("v"):
                    vn = int(v_el.attrib["n"])
                    txt = wlc_verse_text(v_el)
                    wcount = max(1, len(v_el.findall("w")) + len(v_el.findall("k")))
                    wlc_list.append((cn, vn, txt, wcount))
            wlc_verses_by_book[bid] = wlc_list

            orig = json.loads((ORIGINAL_DIR / f"{bid}.json").read_text(encoding="utf-8"))
            eng_list: list[tuple[int, int, str]] = []
            for cn in sorted(orig["chapters"].keys(), key=int):
                for vn in sorted(orig["chapters"][cn].keys(), key=int):
                    vdata = orig["chapters"][cn][vn]
                    eng_list.append((int(cn), int(vn), norm_heb(vdata.get("ancientScript", vdata.get("text", "")))))
            eng_verses_by_book[bid] = eng_list

            aligned: list[tuple[int, int] | None] = [None] * len(eng_list)
            if len(eng_list) == len(wlc_list):
                for i in range(len(eng_list)):
                    aligned[i] = (wlc_list[i][0], wlc_list[i][1])
            else:
                sm = SequenceMatcher(
                    None,
                    [t[:14] for _, _, t in eng_list],
                    [t[:14] for _, _, t, _ in wlc_list],
                    autojunk=False,
                )
                for tag, i1, i2, j1, j2 in sm.get_opcodes():
                    if tag == "equal":
                        for k in range(i2 - i1):
                            aligned[i1 + k] = (wlc_list[j1 + k][0], wlc_list[j1 + k][1])
                    else:
                        for i in range(i1, i2):
                            if j2 > j1:
                                rel = (i - i1) / max(1, (i2 - i1))
                                j = min(j2 - 1, j1 + int(rel * (j2 - j1)))
                            else:
                                j = min(len(wlc_list) - 1, max(0, j1))
                            aligned[i] = (wlc_list[j][0], wlc_list[j][1])

            eng_to_wlc_by_book[bid] = [(x[0], x[1]) for x in aligned if x is not None]

    # Compute total WLC word counts per folio PID (so multi-book folios get accurate pageStartOffset/pageEndOffset)
    tname_to_bid = {meta[0]: bid for bid, meta in OT_BOOK_META.items()}
    pid_book_words: dict[str, dict[str, int]] = {}
    for bid in ot_book_ids:
        tname, _, _ = OT_BOOK_META[bid]
        bk_entries = lci_by_book[tname]
        for wc, wv, _, wcount in wlc_verses_by_book[bid]:
            entry = find_folio_for_wlc_verse(bk_entries, wc, wv)
            pid = entry["pid"]
            pid_book_words.setdefault(pid, {}).setdefault(tname, 0)
            pid_book_words[pid][tname] += wcount

    pid_offsets: dict[tuple[str, str], tuple[float, float]] = {}
    for pid, shares in lci_by_pid.items():
        if len(shares) == 1:
            tname = shares[0][0]
            pid_offsets[(pid, tname)] = (0.0, 1.0)
        else:
            total_w = sum(pid_book_words.get(pid, {}).get(tn, 1) for tn, _ in shares)
            cursor = 0.0
            for tn, _ in shares:
                w = pid_book_words.get(pid, {}).get(tn, 1)
                frac = w / max(1, total_w)
                pid_offsets[(pid, tn)] = (round(cursor, 3), round(min(1.0, cursor + frac), 3))
                cursor += frac

    folios_out: dict[str, list[dict]] = {}
    referenced_pids: list[str] = []
    seen_pids: set[str] = set()

    for bid in ot_book_ids:
        tname, _, heb_name = OT_BOOK_META[bid]
        bk_entries = lci_by_book[tname]
        eng_list = eng_verses_by_book[bid]
        wlc_refs = eng_to_wlc_by_book[bid]
        cols = 2 if bid in TWO_COLUMN_BOOKS else 3

        groups: list[dict] = []
        for idx, (ec, ev, _) in enumerate(eng_list):
            wc, wv = wlc_refs[idx]
            lci_entry = find_folio_for_wlc_verse(bk_entries, wc, wv)
            pid = lci_entry["pid"]
            if not groups or groups[-1]["pid"] != pid:
                groups.append(
                    {
                        "pid": pid,
                        "lci": lci_entry,
                        "startChapter": ec,
                        "startVerse": ev,
                        "endChapter": ec,
                        "endVerse": ev,
                        "verseCount": 1,
                    }
                )
            else:
                groups[-1]["endChapter"] = ec
                groups[-1]["endVerse"] = ev
                groups[-1]["verseCount"] += 1

        book_folios: list[dict] = []
        for g_idx, g in enumerate(groups):
            pid = g["pid"]
            if pid not in seen_pids:
                seen_pids.add(pid)
                referenced_pids.append(pid)
            folio_label = pid_to_folio_label(pid)
            fname = pid_to_filename(pid)
            p_start, p_end = pid_offsets.get((pid, tname), (0.0, 1.0))

            note_parts = []
            if g_idx == 0:
                note_parts.append(f"Start of {tname} ({heb_name}) in Hebrew")
            elif g_idx == len(groups) - 1:
                note_parts.append(f"End of {tname} ({heb_name}) in Hebrew")
            if g["lci"]["note"]:
                note_parts.append(g["lci"]["note"])
            if len(lci_by_pid.get(pid, [])) > 1:
                other_books = [b for b, _ in lci_by_pid[pid] if b != tname]
                if other_books:
                    note_parts.append(f"Shared folio with {', '.join(other_books)}")

            item = {
                "folio": folio_label,
                "imagePath": f"/images/leningrad/{fname}",
                "startChapter": g["startChapter"],
                "startVerse": g["startVerse"],
                "endChapter": g["endChapter"],
                "endVerse": g["endVerse"],
                "columns": cols,
                "verseCount": g["verseCount"],
                "pageStartOffset": p_start,
                "pageEndOffset": p_end,
                "hebrewRange": g["lci"]["range"],
            }
            if note_parts:
                item["note"] = " · ".join(note_parts)
            book_folios.append(item)

        folios_out[bid] = book_folios

    index_payload = {
        "otSource": {
            "manuscriptId": "leningrad-codex",
            "name": "Leningrad Codex (B19A)",
            "siglum": "B19A (L)",
            "dateDisplay": "1008 CE",
            "ageYears2026": 1018,
            "language": "Hebrew",
            "imageCredit": "West Semitic Research / Sefaria / Tanach.us (Public Domain)",
            "totalFolios": len(referenced_pids),
        },
        "folios": folios_out,
    }
    return index_payload, sorted(referenced_pids)


def is_valid_jpeg(path: Path) -> bool:
    if not path.exists() or path.stat().st_size < 10_000:
        return False
    try:
        with Image.open(path) as im:
            im.verify()
        return True
    except Exception:
        return False


def download_and_optimize_folio(pid: str) -> tuple[str, str, int]:
    out_path = OUT_IMAGES_DIR / pid_to_filename(pid)
    if is_valid_jpeg(out_path):
        return pid, "cached", out_path.stat().st_size

    url = SEFARIA_FOLIO_URL.format(pid=pid)
    last_err: Exception | None = None
    for attempt in range(4):
        try:
            raw = curl_download(url)
            with Image.open(BytesIO(raw)) as im:
                if im.mode != "RGB":
                    im = im.convert("RGB")
                if im.width > TARGET_WIDTH:
                    new_h = round(im.height * TARGET_WIDTH / im.width)
                    im = im.resize((TARGET_WIDTH, new_h), Image.Resampling.LANCZOS)
                tmp_path = out_path.with_suffix(".tmp.jpg")
                im.save(tmp_path, "JPEG", quality=JPEG_QUALITY, optimize=True)
                tmp_path.replace(out_path)
            return pid, "downloaded", out_path.stat().st_size
        except Exception as err:
            last_err = err
            time.sleep(0.8 * (attempt + 1))
    raise RuntimeError(f"Failed folio {pid} ({url}): {last_err}")


def audit_index_and_images(index_payload: dict) -> dict:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    ot_book_ids = list(manifest["books"].keys())[:39]
    folios = index_payload["folios"]

    assert set(folios.keys()) == set(ot_book_ids), "OT book keys mismatch"
    chapters_verified = 0
    verses_verified = 0
    unique_images: set[Path] = set()

    for bid in ot_book_ids:
        bsb = json.loads((BSB_DIR / f"{bid}.json").read_text(encoding="utf-8"))
        book_entries = folios[bid]
        assert book_entries, f"No folio entries for {bid}"

        # Ensure contiguous, non-overlapping entries
        for entry in book_entries:
            assert (entry["startChapter"], entry["startVerse"]) <= (
                entry["endChapter"],
                entry["endVerse"],
            ), f"Inverted range in {bid}: {entry}"
            img_file = APP_ROOT / "public" / entry["imagePath"].lstrip("/")
            unique_images.add(img_file)

        for cn_str in sorted(bsb["chapters"].keys(), key=int):
            cn = int(cn_str)
            chapters_verified += 1
            for vn_str in sorted(bsb["chapters"][cn_str].keys(), key=int):
                vn = int(vn_str)
                matches = [
                    e
                    for e in book_entries
                    if (cn, vn) >= (e["startChapter"], e["startVerse"])
                    and (cn, vn) <= (e["endChapter"], e["endVerse"])
                ]
                assert len(matches) == 1, f"{bid} {cn}:{vn} matched {len(matches)} folios: {matches}"
                verses_verified += 1

    total_bytes = 0
    for img_path in sorted(unique_images):
        assert is_valid_jpeg(img_path), f"Missing or corrupt JPEG: {img_path}"
        total_bytes += img_path.stat().st_size

    return {
        "books": len(ot_book_ids),
        "chapters": chapters_verified,
        "verses": verses_verified,
        "unique_images": len(unique_images),
        "total_mb": round(total_bytes / (1024 * 1024), 2),
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--workers", type=int, default=12)
    ap.add_argument("--index-only", action="store_true")
    ap.add_argument("--audit-only", action="store_true")
    args = ap.parse_args()

    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    OUT_IMAGES_DIR.mkdir(parents=True, exist_ok=True)

    if args.audit_only:
        payload = json.loads(OUT_INDEX_PATH.read_text(encoding="utf-8"))
        stats = audit_index_and_images(payload)
        print("AUDIT PASSED:", json.dumps(stats))
        return 0

    print("Building Leningrad Codex folio-index.json...")
    index_payload, pids = build_folio_index(CACHE_DIR)
    OUT_INDEX_PATH.write_text(json.dumps(index_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {OUT_INDEX_PATH} covering {len(pids)} unique folios.")

    # Spot-check key verses
    for bid, ch, vs in [("judges", 1, 1), ("genesis", 1, 1), ("psalms", 23, 1), ("isaiah", 53, 11), ("malachi", 4, 1)]:
        m = [
            e
            for e in index_payload["folios"][bid]
            if (ch, vs) >= (e["startChapter"], e["startVerse"]) and (ch, vs) <= (e["endChapter"], e["endVerse"])
        ]
        print(f"  Spot-check {bid} {ch}:{vs} -> folio {m[0]['folio']} ({m[0]['imagePath']}, heb={m[0]['hebrewRange']})")

    if args.index_only:
        return 0

    print(f"Downloading & optimizing {len(pids)} Leningrad Codex folios ({args.workers} workers)...")
    t0 = time.time()
    done_count = 0
    cached_count = 0
    dl_count = 0
    total_bytes = 0
    failures: list[str] = []

    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futs = {pool.submit(download_and_optimize_folio, pid): pid for pid in pids}
        for fut in as_completed(futs):
            pid = futs[fut]
            try:
                _, status, sz = fut.result()
                done_count += 1
                total_bytes += sz
                if status == "cached":
                    cached_count += 1
                else:
                    dl_count += 1
                if done_count % 100 == 0 or done_count == len(pids):
                    elapsed = time.time() - t0
                    print(
                        f"  Progress: {done_count}/{len(pids)} "
                        f"(downloaded={dl_count}, cached={cached_count}, {total_bytes/1024/1024:.1f} MB, {elapsed:.1f}s)"
                    )
            except Exception as exc:
                failures.append(f"{pid}: {exc}")

    if failures:
        print("FAILURES:", len(failures), file=sys.stderr)
        for f in failures[:10]:
            print(" ", f, file=sys.stderr)
        return 1

    stats = audit_index_and_images(index_payload)
    print("FULL AUDIT PASSED:", json.dumps(stats))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
