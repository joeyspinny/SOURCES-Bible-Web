#!/usr/bin/env python3
"""
Fetch and compile full-text public-domain Bible translations (BSB & WEB) and
original-language Hebrew/Aramaic/Greek texts + word-by-word glosses (STEPBible
TAHOT & TAGNT, CC BY 4.0) into lazy-loaded per-book JSON files under
public/bible-text/.

Sources:
  - BSB (Berean Standard Bible, CC0 Public Domain):
      scrollmapper/bible_databases (formats/json/BSB.json)
  - WEB (World English Bible, Public Domain):
      TehShrike/world-english-bible (json/*.json)
  - Original OT (Hebrew & Aramaic):
      STEPBible/STEPBible-Data TAHOT (4 TSV files, CC BY 4.0)
  - Original NT (Koine Greek):
      STEPBible/STEPBible-Data TAGNT (2 TSV files, CC BY 4.0)

Network note: forces IPv4 (AF_INET) in urllib to avoid IPv6 stalls on some VMs.
"""

from __future__ import annotations

import json
import os
import re
import socket
import sys
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

# Force IPv4 for reliable GitHub raw downloads
_orig_getaddrinfo = socket.getaddrinfo


def _ipv4_getaddrinfo(host: Any, port: Any, family: int = 0, type: int = 0, proto: int = 0, flags: int = 0) -> Any:
    return _orig_getaddrinfo(host, port, socket.AF_INET, type, proto, flags)


socket.getaddrinfo = _ipv4_getaddrinfo

ROOT = Path(__file__).resolve().parent.parent
DATASET_PATH = ROOT / "src" / "data" / "bibleDataset.json"
OUT_DIR = ROOT / "public" / "bible-text"
CACHE_DIR = Path("/tmp/bible_sources_cache")

BSB_URL = "https://raw.githubusercontent.com/scrollmapper/bible_databases/master/formats/json/BSB.json"
WEB_RAW_BASE = "https://raw.githubusercontent.com/TehShrike/world-english-bible/master/json"

STEP_BASE = "https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Translators%20Amalgamated%20OT%2BNT"
TAHOT_FILES = [
    "TAHOT Gen-Deu - Translators Amalgamated Hebrew OT - STEPBible.org CC BY.txt",
    "TAHOT Jos-Est - Translators Amalgamated Hebrew OT - STEPBible.org CC BY.txt",
    "TAHOT Job-Sng - Translators Amalgamated Hebrew OT - STEPBible.org CC BY.txt",
    "TAHOT Isa-Mal - Translators Amalgamated Hebrew OT - STEPBible.org CC BY.txt",
]
TAGNT_FILES = [
    "TAGNT Mat-Jhn - Translators Amalgamated Greek NT - STEPBible.org CC-BY.txt",
    "TAGNT Act-Rev - Translators Amalgamated Greek NT - STEPBible.org CC-BY.txt",
]

# Map STEPBible 3-letter codes to canonical bookId slugs in bibleDataset.json
STEP_TO_BOOK_ID: Dict[str, str] = {
    "Gen": "genesis", "Exo": "exodus", "Lev": "leviticus", "Num": "numbers", "Deu": "deuteronomy",
    "Jos": "joshua", "Jdg": "judges", "Rut": "ruth", "1Sa": "1-samuel", "2Sa": "2-samuel",
    "1Ki": "1-kings", "2Ki": "2-kings", "1Ch": "1-chronicles", "2Ch": "2-chronicles",
    "Ezr": "ezra", "Neh": "nehemiah", "Est": "esther", "Job": "job", "Psa": "psalms",
    "Pro": "proverbs", "Ecc": "ecclesiastes", "Sng": "song-of-solomon", "Isa": "isaiah",
    "Jer": "jeremiah", "Lam": "lamentations", "Ezk": "ezekiel", "Dan": "daniel",
    "Hos": "hosea", "Jol": "joel", "Amo": "amos", "Oba": "obadiah", "Jon": "jonah",
    "Mic": "micah", "Nam": "nahum", "Nah": "nahum", "Hab": "habakkuk", "Zep": "zephaniah",
    "Hag": "haggai", "Zec": "zechariah", "Mal": "malachi",
    "Mat": "matthew", "Mrk": "mark", "Luk": "luke", "Jhn": "john", "Act": "acts",
    "Rom": "romans", "1Co": "1-corinthians", "2Co": "2-corinthians", "Gal": "galatians",
    "Eph": "ephesians", "Php": "philippians", "Col": "colossians",
    "1Th": "1-thessalonians", "2Th": "2-thessalonians",
    "1Ti": "1-timothy", "2Ti": "2-timothy", "Tit": "titus", "Phm": "philemon",
    "Heb": "hebrews", "Jas": "james", "1Pe": "1-peter", "2Pe": "2-peter",
    "1Jn": "1-john", "2Jn": "2-john", "3Jn": "3-john", "Jud": "jude", "Rev": "revelation",
}

# BSB omitted verses in critical text (footnoted in BSB / NA28)
BSB_OMITTED_NOTE = "[Verse omitted in the earliest Greek manuscripts; included in later Byzantine/Textus Receptus witnesses — see WEB]"
WEB_OMITTED_NOTE = "[Verse omitted in the Majority Greek Text; included in later Textus Receptus/Latin witnesses]"
WEB_ROM16_25_NOTE = "[Doxology (vv. 25–27) placed at Romans 14:24–26 in the Majority Text / WEB]"

# TAGNT English/KJV versification splits needed to align with bibleDataset.json (31,102 verses)
TAGNT_KJV_OVERRIDE_REFS = {
    ("2Co", 13, 12, "13.13"): (13, 13),
    ("2Co", 13, 13, "13.14"): (13, 14),
    ("3Jn", 1, 15, "1.14"): (1, 14),
    # Note: Rev 12:18[13.1] is merged into 12:17 in BSB/ESV (31,102 verses),
    # while in WEB it is at 13:1. Merging into 12:17 keeps 12:17 complete and
    # preserves exact 17 verses in Rev 12 + 18 verses in Rev 13.
    ("Rev", 12, 18, "13.1"): (12, 17),
}


def download_cached(url: str, dest: Path) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 0:
        return dest
    print(f"Downloading {url} -> {dest.name} ...", flush=True)
    req = urllib.request.Request(url, headers={"User-Agent": "CodexAndScroll/1.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = resp.read()
    dest.write_bytes(data)
    return dest


def dump_json(path: Path, obj: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    sep = (",", ":")
    if isinstance(obj, dict) and isinstance(obj.get("chapters"), dict):
        meta_parts = [
            f"{json.dumps(k, ensure_ascii=False)}:{json.dumps(v, ensure_ascii=False, separators=sep)}"
            for k, v in obj.items()
            if k != "chapters"
        ]
        ch_lines = []
        for ch_k, verses in obj["chapters"].items():
            v_lines = [
                f"{json.dumps(vk, ensure_ascii=False)}:{json.dumps(vv, ensure_ascii=False, separators=sep)}"
                for vk, vv in verses.items()
            ]
            ch_lines.append(f"{json.dumps(ch_k, ensure_ascii=False)}:{{\n" + ",\n".join(v_lines) + "\n}")
        content = "{\n" + ",\n".join(meta_parts) + ',\n"chapters":{\n' + ",\n".join(ch_lines) + "\n}\n}\n"
        path.write_text(content, encoding="utf-8")
        return
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=sep), encoding="utf-8")


def normalize_whitespace(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


# ---------------------------------------------------------------------------
# Hebrew / Aramaic helpers
# ---------------------------------------------------------------------------

def clean_hebrew_word_text(raw: str) -> str:
    """Clean TAHOT Hebrew/Aramaic word token for display in pointed verse text."""
    # Remove trailing Masoretic paragraph markers (\ \פ, \ \ס)
    s = re.sub(r"\\\s*\\[פס]\)?$", "", raw)
    # Remove morpheme '/' and punctuation '\' markers
    s = s.replace("/", "").replace("\\", "")
    # Remove stray parentheses if any
    s = s.strip()
    return unicodedata.normalize("NFC", s)


def hebrew_to_ancient_consonantal(text: str) -> str:
    """Strip niqqud, cantillation, and Masoretic punctuation to yield consonantal scroll script."""
    # Replace maqaf (U+05BE) with space for readability between words
    s = text.replace("\u05be", " ")
    # Keep only Hebrew base letters (U+05D0 - U+05EA) and spaces
    out = []
    for ch in s:
        if "\u05d0" <= ch <= "\u05ea":
            out.append(ch)
        elif ch == " ":
            out.append(" ")
    return re.sub(r"\s+", " ", "".join(out)).strip()


def clean_hebrew_translit(raw: str) -> str:
    s = raw.replace("./", "").replace("/", "").replace(".", "").strip()
    return s.lower()


def clean_gloss(raw: str) -> str:
    s = raw.replace("/", " ")
    s = s.replace("<obj.>", "(obj. marker)")
    s = re.sub(r"<([^>]+)>", r"(\1)", s)
    # Clean trailing punctuation for word pills
    s = s.strip(" ,;··:¶")
    return normalize_whitespace(s)


def join_hebrew_tokens(tokens: List[str]) -> str:
    """Join pointed Hebrew tokens, keeping maqaf (־) attached without a following space."""
    parts: List[str] = []
    for tok in tokens:
        if parts and parts[-1].endswith("\u05be"):
            parts[-1] = parts[-1] + tok
        else:
            parts.append(tok)
    return normalize_whitespace(" ".join(parts))


def is_hebrew_function_word(grammar: str, root_strong: str) -> bool:
    """Identify pure grammatical particles/markers when trimming very long (>16 word) verses."""
    if root_strong in ("H0853", "H0853_A", "H0853_B"):  # direct object marker 'et'
        return True
    # Single-element particle/conjunction/preposition/article
    if "/" not in grammar and grammar in ("HC", "HTd", "HTo", "HR", "AC", "AR", "ATa", "HTn", "ATn"):
        return True
    return False


# ---------------------------------------------------------------------------
# Greek helpers
# ---------------------------------------------------------------------------

def clean_greek_word_text(raw: str) -> str:
    """Extract NFC Greek word (with punctuation for verse text) from TAGNT column 1."""
    # Format: 'Βίβλος (Biblos)' or 'νηστείᾳ.¶ (nēsteia)'
    token = raw.split(" (", 1)[0].strip()
    token = token.replace("¶", "").strip()
    return unicodedata.normalize("NFC", token)


def extract_greek_translit(raw: str) -> str:
    m = re.search(r"\(([^)]+)\)", raw)
    return m.group(1).strip() if m else ""


def strip_greek_punct(word: str) -> str:
    return word.strip(".,;··:!?¶—–-()[]«»\"'’ ")


def greek_to_ancient_word(word: str) -> str:
    """Convert accented/lowercase Greek word to uppercase uncial letters without diacritics."""
    nfd = unicodedata.normalize("NFD", strip_greek_punct(word))
    letters = []
    for ch in nfd:
        if unicodedata.category(ch) == "Mn":
            continue
        if ("\u0391" <= ch <= "\u03a9") or ("\u03b1" <= ch <= "\u03c9"):
            letters.append(ch.upper())
    return "".join(letters)


def greek_verse_to_scriptio_continua(verse_text: str) -> str:
    """Convert accented Greek verse text into uppercase SCRIPTIO CONTINUA."""
    nfd = unicodedata.normalize("NFD", verse_text)
    letters = []
    for ch in nfd:
        if unicodedata.category(ch) == "Mn":
            continue
        if ("\u0391" <= ch <= "\u03a9") or ("\u03b1" <= ch <= "\u03c9"):
            letters.append(ch.upper())
    return "".join(letters)


def is_greek_function_word(grammar: str, strongs: str) -> bool:
    if strongs in ("G3588", "G2532", "G1161", "G1063", "G3767", "G3303"):  # article, kai, de, gar, oun, men
        return True
    if grammar.startswith("T-") or grammar == "CONJ" or grammar == "PRT":
        return True
    return False


# ---------------------------------------------------------------------------
# Builders
# ---------------------------------------------------------------------------

def load_books_meta() -> List[Dict[str, Any]]:
    data = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
    return data["books"]


def build_bsb(books_meta: List[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    # Reuse /tmp/bible_test/BSB.json if already downloaded, else download to CACHE_DIR
    pre_cached = Path("/tmp/bible_test/BSB.json")
    bsb_path = pre_cached if pre_cached.exists() else download_cached(BSB_URL, CACHE_DIR / "BSB.json")
    raw = json.loads(bsb_path.read_text(encoding="utf-8"))
    raw_books = raw["books"]
    assert len(raw_books) == 66, f"Expected 66 books in BSB, got {len(raw_books)}"

    out: Dict[str, Dict[str, Any]] = {}
    for meta, rb in zip(books_meta, raw_books):
        book_id = meta["id"]
        chapters: Dict[str, Dict[str, str]] = {}
        for ch_obj in rb["chapters"]:
            ch_num = str(ch_obj["chapter"])
            verses_map: Dict[str, str] = {}
            for v_obj in ch_obj["verses"]:
                v_num = str(v_obj["verse"])
                txt = normalize_whitespace(v_obj["text"])
                if not txt:
                    txt = BSB_OMITTED_NOTE
                verses_map[v_num] = txt
            chapters[ch_num] = verses_map
        payload = {"bookId": book_id, "translation": "bsb", "chapters": chapters}
        dump_json(OUT_DIR / "bsb" / f"{book_id}.json", payload)
        out[book_id] = payload
    return out


def build_web(books_meta: List[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    pre_repo = Path("/tmp/bible_test/web_repo/json")
    out: Dict[str, Dict[str, Any]] = {}
    for meta in books_meta:
        book_id = meta["id"]
        slug = book_id.replace("-", "")
        local_pre = pre_repo / f"{slug}.json"
        if local_pre.exists():
            src_path = local_pre
        else:
            src_path = download_cached(f"{WEB_RAW_BASE}/{slug}.json", CACHE_DIR / "web" / f"{slug}.json")
        items = json.loads(src_path.read_text(encoding="utf-8"))
        chapters_buf: Dict[int, Dict[int, List[str]]] = {}
        for item in items:
            if item.get("type") in ("paragraph text", "line text") and "chapterNumber" in item and "verseNumber" in item:
                ch = int(item["chapterNumber"])
                vs = int(item["verseNumber"])
                chapters_buf.setdefault(ch, {}).setdefault(vs, []).append(item["value"])

        chapters: Dict[str, Dict[str, str]] = {}
        for ch in sorted(chapters_buf):
            verses_map: Dict[str, str] = {}
            for vs in sorted(chapters_buf[ch]):
                txt = normalize_whitespace(" ".join(chapters_buf[ch][vs]))
                if not txt:
                    if book_id == "romans" and ch == 16 and vs == 25:
                        txt = WEB_ROM16_25_NOTE
                    else:
                        txt = WEB_OMITTED_NOTE
                verses_map[str(vs)] = txt
            chapters[str(ch)] = verses_map

        payload = {"bookId": book_id, "translation": "web", "chapters": chapters}
        dump_json(OUT_DIR / "web" / f"{book_id}.json", payload)
        out[book_id] = payload
    return out


def select_key_words(words: List[Dict[str, Any]], is_func_flags: List[bool], max_words: int = 16) -> List[Dict[str, Any]]:
    if len(words) <= max_words:
        return words
    content_indices = [i for i, is_f in enumerate(is_func_flags) if not is_f]
    if len(content_indices) >= max_words:
        chosen = content_indices[:max_words]
    else:
        # Take all content words plus earliest function words up to max_words, keeping order
        needed = max_words - len(content_indices)
        func_indices = [i for i, is_f in enumerate(is_func_flags) if is_f][:needed]
        chosen = sorted(content_indices + func_indices)
    return [words[i] for i in chosen]


def parse_tahot(orig_books: Dict[str, Dict[int, Dict[int, Any]]]) -> None:
    pre_dir = Path("/tmp/bible_test")
    pre_map = {
        TAHOT_FILES[0]: pre_dir / "TAHOT_GenDeu.txt",
        TAHOT_FILES[1]: pre_dir / "TAHOT_JosEst.txt",
        TAHOT_FILES[2]: pre_dir / "TAHOT_JobSng.txt",
        TAHOT_FILES[3]: pre_dir / "TAHOT_IsaMal.txt",
    }

    # Accumulate raw word records per (book_id, ch, vs)
    verse_rows: Dict[Tuple[str, int, int], List[Tuple[str, str, str, str, str, str]]] = {}

    row_re = re.compile(r"^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)(?:\([^)]+\))?#\d+=")
    for fname in TAHOT_FILES:
        pre = pre_map.get(fname)
        if pre and pre.exists():
            fpath = pre
        else:
            url = f"{STEP_BASE}/{urllib.parse.quote(fname)}"
            fpath = download_cached(url, CACHE_DIR / fname)

        with fpath.open("r", encoding="utf-8") as f:
            for line in f:
                m = row_re.match(line)
                if not m:
                    continue
                code, ch, vs = m.group(1), int(m.group(2)), int(m.group(3))
                if vs == 0:
                    # Skip Psalm superscriptions (v.0) so chapter/verse keys match English 31,102 verses
                    continue
                book_id = STEP_TO_BOOK_ID.get(code)
                if not book_id:
                    continue
                cols = line.rstrip("\n").split("\t")
                if len(cols) < 6:
                    continue
                heb_raw = cols[1]
                translit_raw = cols[2]
                gloss_raw = cols[3]
                dstrongs = cols[4]
                grammar = cols[5]
                root_strong = cols[8] if len(cols) > 8 else ""
                verse_rows.setdefault((book_id, ch, vs), []).append(
                    (heb_raw, translit_raw, gloss_raw, dstrongs, grammar, root_strong)
                )

    for (book_id, ch, vs), rows in verse_rows.items():
        verse_tokens: List[str] = []
        words: List[Dict[str, Any]] = []
        func_flags: List[bool] = []
        aramaic_count = 0
        hebrew_count = 0

        for heb_raw, translit_raw, gloss_raw, dstrongs, grammar, root_strong in rows:
            if grammar.startswith("A"):
                aramaic_count += 1
            else:
                hebrew_count += 1

            disp = clean_hebrew_word_text(heb_raw)
            if disp:
                verse_tokens.append(disp)

            # For word pill, strip trailing sof pasuq (׃), paseq (׀), maqaf (־)
            word_orig = disp.rstrip("׃׀־ ")
            word_ancient = hebrew_to_ancient_consonantal(word_orig)
            if not word_orig or not word_ancient:
                continue

            translit = clean_hebrew_translit(translit_raw)
            gloss = clean_gloss(gloss_raw)
            sm = re.search(r"[HA]\d{4}", root_strong) or re.search(r"[HA]\d{4}", dstrongs)
            strongs = sm.group(0) if sm else ""

            w_entry: Dict[str, Any] = {
                "orig": word_orig,
                "ancient": word_ancient,
                "translit": translit,
                "gloss": gloss,
            }
            if strongs:
                w_entry["strongs"] = strongs
            words.append(w_entry)
            func_flags.append(is_hebrew_function_word(grammar, root_strong))

        full_text = join_hebrew_tokens(verse_tokens)
        ancient_script = hebrew_to_ancient_consonantal(full_text)
        lang = "Aramaic" if aramaic_count > hebrew_count else "Hebrew"
        selected_words = select_key_words(words, func_flags, max_words=16)

        orig_books.setdefault(book_id, {}).setdefault(ch, {})[vs] = {
            "language": lang,
            "text": full_text,
            "ancientScript": ancient_script,
            "words": selected_words,
        }


def parse_tagnt(orig_books: Dict[str, Dict[int, Dict[int, Any]]]) -> None:
    pre_dir = Path("/tmp/bible_test")
    pre_map = {
        TAGNT_FILES[0]: pre_dir / "TAGNT_MatJhn.txt",
        TAGNT_FILES[1]: pre_dir / "TAGNT_ActRev.txt",
    }

    # First collect all rows per target (book_id, ch, vs)
    verse_all_rows: Dict[Tuple[str, int, int], List[Tuple[str, str, str, str, str]]] = {}
    row_re = re.compile(r"^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)(?:\[([^\]]+)\])?(?:[\(\{][^\]\)\}]+[\)\}])*#\d+=")

    for fname in TAGNT_FILES:
        pre = pre_map.get(fname)
        if pre and pre.exists():
            fpath = pre
        else:
            url = f"{STEP_BASE}/{urllib.parse.quote(fname)}"
            fpath = download_cached(url, CACHE_DIR / fname)

        with fpath.open("r", encoding="utf-8") as f:
            for line in f:
                m = row_re.match(line)
                if not m:
                    continue
                code, ch, vs = m.group(1), int(m.group(2)), int(m.group(3))
                kjv_bracket = m.group(4)
                if kjv_bracket and (code, ch, vs, kjv_bracket) in TAGNT_KJV_OVERRIDE_REFS:
                    ch, vs = TAGNT_KJV_OVERRIDE_REFS[(code, ch, vs, kjv_bracket)]
                book_id = STEP_TO_BOOK_ID.get(code)
                if not book_id:
                    continue
                cols = line.rstrip("\n").split("\t")
                if len(cols) < 6:
                    continue
                greek_col = cols[1]
                gloss_col = cols[2]
                dstrong_gram = cols[3]
                editions = cols[5]
                sstrong = cols[11] if len(cols) > 11 else ""
                verse_all_rows.setdefault((book_id, ch, vs), []).append(
                    (greek_col, gloss_col, dstrong_gram, editions, sstrong)
                )

    for (book_id, ch, vs), rows in verse_all_rows.items():
        # Prefer NA28 words; for the 16 verses absent in NA28, fall back to TR
        na28_rows = [r for r in rows if any(ed.startswith("NA28") for ed in r[3].split("+"))]
        chosen_rows = na28_rows if na28_rows else [r for r in rows if any(ed.startswith("TR") for ed in r[3].split("+"))]
        if not chosen_rows:
            chosen_rows = rows

        verse_tokens: List[str] = []
        words: List[Dict[str, Any]] = []
        func_flags: List[bool] = []

        for greek_col, gloss_col, dstrong_gram, _editions, sstrong in chosen_rows:
            tok = clean_greek_word_text(greek_col)
            if tok:
                verse_tokens.append(tok)

            word_orig = strip_greek_punct(tok)
            word_ancient = greek_to_ancient_word(word_orig)
            if not word_orig or not word_ancient:
                continue

            translit = extract_greek_translit(greek_col)
            gloss = clean_gloss(gloss_col)
            sm = re.search(r"G\d{4}", sstrong) or re.search(r"G\d{4}", dstrong_gram)
            strongs = sm.group(0) if sm else ""
            gram = dstrong_gram.split("=", 1)[1] if "=" in dstrong_gram else ""

            w_entry: Dict[str, Any] = {
                "orig": word_orig,
                "ancient": word_ancient,
                "translit": translit,
                "gloss": gloss,
            }
            if strongs:
                w_entry["strongs"] = strongs
            words.append(w_entry)
            func_flags.append(is_greek_function_word(gram, strongs))

        full_text = normalize_whitespace(" ".join(verse_tokens))
        ancient_script = greek_verse_to_scriptio_continua(full_text)
        selected_words = select_key_words(words, func_flags, max_words=16)

        orig_books.setdefault(book_id, {}).setdefault(ch, {})[vs] = {
            "language": "Greek",
            "text": full_text,
            "ancientScript": ancient_script,
            "words": selected_words,
        }


def build_original(books_meta: List[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    orig_books: Dict[str, Dict[int, Dict[int, Any]]] = {}
    parse_tahot(orig_books)
    parse_tagnt(orig_books)

    out: Dict[str, Dict[str, Any]] = {}
    for meta in books_meta:
        book_id = meta["id"]
        ch_dict = orig_books.get(book_id, {})
        chapters_str: Dict[str, Dict[str, Any]] = {}
        for ch in sorted(ch_dict):
            chapters_str[str(ch)] = {str(vs): ch_dict[ch][vs] for vs in sorted(ch_dict[ch])}
        payload = {"bookId": book_id, "chapters": chapters_str}
        dump_json(OUT_DIR / "original" / f"{book_id}.json", payload)
        shard_dir = OUT_DIR / "original" / book_id
        shard_dir.mkdir(parents=True, exist_ok=True)
        for ch_k, verses in chapters_str.items():
            v_lines = [
                f'{json.dumps(vk, ensure_ascii=False)}:{json.dumps(vv, ensure_ascii=False, separators=(",", ":"))}'
                for vk, vv in verses.items()
            ]
            shard_txt = (
                '{\n"bookId":'
                + json.dumps(book_id)
                + ',"chapter":'
                + json.dumps(ch_k)
                + ',"verses":{\n'
                + ",\n".join(v_lines)
                + "\n}\n}\n"
            )
            (shard_dir / f"{ch_k}.json").write_text(shard_txt, encoding="utf-8")
        out[book_id] = payload
    return out


def build_manifest(books_meta: List[Dict[str, Any]]) -> Dict[str, Any]:
    books_manifest: Dict[str, Dict[str, int]] = {}
    for meta in books_meta:
        books_manifest[meta["id"]] = {
            "chapters": meta["chapterCount"],
            "verses": meta["verseCount"],
        }

    manifest = {
        "defaultTranslation": "bsb",
        "translations": [
            {
                "id": "bsb",
                "name": "Berean Standard Bible (BSB)",
                "shortName": "BSB",
                "license": "Public Domain (CC0)",
                "description": "Modern, transparent English translation based on the same critical Hebrew & Greek texts as the ESV.",
                "fullText": True,
            },
            {
                "id": "web",
                "name": "World English Bible (WEB)",
                "shortName": "WEB",
                "license": "Public Domain",
                "description": "Modern public-domain update of the 1901 American Standard Version (the same historical lineage behind the RSV and ESV).",
                "fullText": True,
            },
        ],
        "esvLicensingNote": (
            "The full ESV text is copyrighted by Crossway and cannot be redistributed in bulk. "
            "This app provides full-text reading in public-domain modern translations (BSB & WEB) "
            "alongside ESV book-by-book source statistics and brief curated ESV quotations with footnotes."
        ),
        "books": books_manifest,
    }
    dump_json(OUT_DIR / "manifest.json", manifest)
    return manifest


def verify_outputs(
    books_meta: List[Dict[str, Any]],
    bsb: Dict[str, Dict[str, Any]],
    web: Dict[str, Dict[str, Any]],
    orig: Dict[str, Dict[str, Any]],
) -> None:
    expected_chapters = sum(m["chapterCount"] for m in books_meta)
    assert len(books_meta) == 66, f"Expected 66 books, got {len(books_meta)}"
    assert expected_chapters == 1189, f"Expected 1189 chapters, got {expected_chapters}"

    for label, dataset in [("bsb", bsb), ("web", web), ("original", orig)]:
        assert len(dataset) == 66, f"{label} book count {len(dataset)} != 66"
        tot_ch = 0
        tot_vs = 0
        for meta in books_meta:
            bid = meta["id"]
            b = dataset[bid]
            chs = b["chapters"]
            assert len(chs) == meta["chapterCount"], (
                f"{label}/{bid}: chapter count {len(chs)} != {meta['chapterCount']}"
            )
            tot_ch += len(chs)
            for ch_k, verses in chs.items():
                assert len(verses) > 0, f"{label}/{bid} ch {ch_k} is empty!"
                tot_vs += len(verses)
                for vs_k, val in verses.items():
                    if label == "original":
                        assert val["language"] in ("Hebrew", "Aramaic", "Greek")
                        assert val["text"].strip(), f"Empty text in original/{bid} {ch_k}:{vs_k}"
                        assert val["ancientScript"].strip(), f"Empty ancientScript in original/{bid} {ch_k}:{vs_k}"
                        assert len(val["words"]) > 0, f"Empty words in original/{bid} {ch_k}:{vs_k}"
                    else:
                        assert isinstance(val, str) and val.strip(), f"Empty text in {label}/{bid} {ch_k}:{vs_k}"
        print(f"[OK] {label:8s}: 66 books, {tot_ch} chapters, {tot_vs} verses verified")


def main() -> int:
    books_meta = load_books_meta()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    bsb = build_bsb(books_meta)
    web = build_web(books_meta)
    orig = build_original(books_meta)
    build_manifest(books_meta)
    verify_outputs(books_meta, bsb, web, orig)

    total_bytes = sum(p.stat().st_size for p in OUT_DIR.rglob("*.json"))
    print(f"Total JSON files: {len(list(OUT_DIR.rglob('*.json')))}, total size: {total_bytes / (1024 * 1024):.2f} MiB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
