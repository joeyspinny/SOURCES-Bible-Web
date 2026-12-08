#!/usr/bin/env python3
"""Build unified English (BSB), Hebrew, Greek, and Strong's X-Ray concordance indices.

Outputs compact, lazy-loaded JSON shards under public/search-index/:
  - meta.json               66-book canonical metadata + corpus totals
  - en/<a..z>.json          BSB English word -> verse hits (plus countsByBook for capped stopwords)
  - strongs/<H0..G9>.json   Strong's code -> lemma meta, occurrence count, countsByBook, verse hits
  - hebrew-lookup.json      Consonantal Hebrew & transliteration -> Strong's codes
  - greek-lookup.json       Diacritic-stripped Greek & transliteration -> Strong's codes
  - en-roots.json           English content words -> related Hebrew & Greek Strong's root previews
"""

from __future__ import annotations

import json
import re
import string
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DATASET_PATH = ROOT_DIR / "src" / "data" / "bibleDataset.json"
BSB_DIR = ROOT_DIR / "public" / "bible-text" / "bsb"
ORIGINAL_DIR = ROOT_DIR / "public" / "bible-text" / "original"
LEXICON_DIR = ROOT_DIR / "public" / "lexicon"
OUT_DIR = ROOT_DIR / "public" / "search-index"

MAX_FUNCTION_WORD_HITS = 500
FUNCTION_WORDS = {
    "the", "and", "of", "to", "in", "you", "a", "he", "for", "will", "i", "is",
    "his", "that", "they", "not", "with", "your", "from", "all", "be", "but",
    "who", "him", "it", "them", "on", "so", "as", "my", "have", "are", "by",
    "their", "this", "were", "was", "when", "had", "or", "at", "me", "we",
    "she", "her", "an", "if", "has", "out", "up", "there", "then", "no", "do",
    "one", "what", "into", "been", "our", "us", "its", "which", "would",
    "shall", "may", "can", "could", "did", "does", "am", "being", "those",
    "these", "than", "about", "over", "also", "now", "more", "before", "after",
    "because", "through", "against", "upon", "unto", "among", "let", "o", "yet",
}

GLOSS_STOPWORDS = FUNCTION_WORDS | {
    "obj", "marker", "lit", "fig", "esp", "spec", "used", "also", "etc", "word",
    "meaning", "something", "someone", "person", "thing", "place", "time", "way",
    "make", "made", "take", "took", "come", "came", "give", "gave", "see", "saw",
    "say", "said", "go", "went", "put", "set", "get", "got", "much", "many",
    "every", "such", "other", "another", "same", "like", "even", "only", "well",
    "still", "very", "own", "self", "ones", "two", "three", "four", "five",
    "first", "second", "third", "great", "little", "good", "bad", "old", "new",
    "long", "high", "part", "kind", "sort", "form", "act", "state", "plural",
    "singular", "feminine", "masculine", "noun", "verb", "adjective", "adverb",
    "properly", "strictly", "literally", "figuratively", "generally", "usually",
    "perhaps", "probably", "specially", "including", "i.e", "e.g", "viz",
}

TOKEN_SPLIT_RE = re.compile(r"[^A-Za-z'’]+")
POSSESSIVE_RE = re.compile(r"['’]s?$")
STRONGS_PREFIX_RE = re.compile(r"^([HG])(\d)")
STRONGS_NORM_RE = re.compile(r"^([HG])0*(\d{1,4})[A-Z]*$", re.IGNORECASE)


def normalize_strongs_code(raw: str) -> str:
    cleaned = raw.strip().upper()
    m = STRONGS_NORM_RE.match(cleaned)
    if not m:
        return ""
    return f"{m.group(1)}{int(m.group(2)):04d}"


def normalize_english_token(raw: str) -> str:
    cleaned = POSSESSIVE_RE.sub("", raw).replace("'", "").replace("’", "").lower()
    if not cleaned or not cleaned.isalpha():
        return ""
    return cleaned


def strip_hebrew_marks(raw: str) -> str:
    # Keep only Hebrew consonants U+05D0..U+05EA
    return "".join(ch for ch in raw if "\u05D0" <= ch <= "\u05EA")


def normalize_greek_script(raw: str) -> str:
    nfd = unicodedata.normalize("NFD", raw)
    stripped = "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")
    lowered = stripped.lower().replace("ς", "σ").replace("ϲ", "σ")
    return re.sub(r"[^α-ω]", "", lowered)


def normalize_translit_base(raw: str) -> str:
    nfd = unicodedata.normalize("NFD", raw)
    stripped = "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z]", "", stripped.lower())


def expand_hebrew_translit_variants(base: str) -> set[str]:
    if not base:
        return set()
    variants = {base}
    # Common academic <-> popular transliteration spellings: chesed <-> hesed, tsedek <-> zedek, etc.
    replacements = [
        ("ch", "h"),
        ("kh", "ch"),
        ("tz", "ts"),
        ("ts", "tz"),
        ("sh", "s"),
        ("q", "k"),
        ("v", "w"),
        ("ph", "f"),
    ]
    for src, dst in replacements:
        if src in base:
            variants.add(base.replace(src, dst))
    return {v for v in variants if len(v) >= 2}


def strongs_shard_key(code: str) -> str:
    m = STRONGS_PREFIX_RE.match(code)
    if m:
        return f"{m.group(1)}{m.group(2)}"
    return "other"


def load_lexicon() -> dict[str, dict]:
    lex: dict[str, dict] = {}
    if not LEXICON_DIR.exists():
        return lex
    for path in sorted(LEXICON_DIR.glob("*.json")):
        with path.open("r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            lex.update(data)
    return lex


def main() -> None:
    with DATASET_PATH.open("r", encoding="utf-8") as f:
        dataset = json.load(f)

    books_sorted = sorted(dataset["books"], key=lambda b: b["order"])
    if len(books_sorted) != 66:
        raise RuntimeError(f"Expected 66 books in bibleDataset.json, found {len(books_sorted)}")

    lexicon = load_lexicon()

    meta_books = []
    en_hits: dict[str, list[list[int]]] = defaultdict(list)
    en_book_counts: dict[str, Counter[int]] = defaultdict(Counter)

    strongs_hits: dict[str, list[list[int]]] = defaultdict(list)
    strongs_counts: Counter[str] = Counter()
    strongs_book_counts: dict[str, Counter[int]] = defaultdict(Counter)
    strongs_forms: dict[str, Counter[tuple[str, str, str]]] = defaultdict(Counter)
    strongs_glosses: dict[str, Counter[str]] = defaultdict(Counter)

    heb_script_counts: dict[str, Counter[str]] = defaultdict(Counter)
    heb_translit_counts: dict[str, Counter[str]] = defaultdict(Counter)
    grk_script_counts: dict[str, Counter[str]] = defaultdict(Counter)
    grk_translit_counts: dict[str, Counter[str]] = defaultdict(Counter)

    total_verses = 0

    for idx, book in enumerate(books_sorted):
        book_id = book["id"]
        meta_books.append(
            {
                "idx": idx,
                "id": book_id,
                "name": book["name"],
                "abbr": book["abbreviation"],
                "testament": book["testament"],
                "category": book["category"],
            }
        )

        # 1. Index BSB English text
        bsb_path = BSB_DIR / f"{book_id}.json"
        with bsb_path.open("r", encoding="utf-8") as f:
            bsb_data = json.load(f)

        chapters = bsb_data.get("chapters", {})
        for ch_key in sorted(chapters.keys(), key=lambda x: int(x)):
            ch_num = int(ch_key)
            verses = chapters[ch_key]
            for v_key in sorted(verses.keys(), key=lambda x: int(x)):
                v_num = int(v_key)
                total_verses += 1
                text = verses[v_key] or ""
                seen_words: set[str] = set()
                for raw_tok in TOKEN_SPLIT_RE.split(text):
                    word = normalize_english_token(raw_tok)
                    if not word:
                        continue
                    en_book_counts[word][idx] += 1
                    if word not in seen_words:
                        seen_words.add(word)
                        en_hits[word].append([idx, ch_num, v_num])

        # 2. Index Original Hebrew / Aramaic / Greek Strong's corpus
        orig_path = ORIGINAL_DIR / f"{book_id}.json"
        with orig_path.open("r", encoding="utf-8") as f:
            orig_data = json.load(f)

        orig_chapters = orig_data.get("chapters", {})
        for ch_key in sorted(orig_chapters.keys(), key=lambda x: int(x)):
            ch_num = int(ch_key)
            verses = orig_chapters[ch_key]
            for v_key in sorted(verses.keys(), key=lambda x: int(x)):
                v_num = int(v_key)
                v_data = verses[v_key] or {}
                seen_strongs: set[str] = set()
                for w in v_data.get("words", []):
                    raw_code = (w.get("strongs") or "").strip()
                    code = normalize_strongs_code(raw_code)
                    if not code:
                        continue
                    strongs_counts[code] += 1
                    strongs_book_counts[code][idx] += 1

                    orig_form = (w.get("orig") or "").strip()
                    ancient_form = (w.get("ancient") or "").strip()
                    translit_form = (w.get("translit") or "").strip()
                    gloss_form = (w.get("gloss") or "").strip().rstrip(".,;:")
                    strongs_forms[code][(orig_form, ancient_form, translit_form)] += 1
                    if gloss_form:
                        strongs_glosses[code][gloss_form] += 1
                    if code not in seen_strongs:
                        seen_strongs.add(code)
                        strongs_hits[code].append([idx, ch_num, v_num])

                    tr_base = normalize_translit_base(translit_form)
                    if code.startswith("H"):
                        h_cons = strip_hebrew_marks(ancient_form or orig_form)
                        if h_cons:
                            heb_script_counts[h_cons][code] += 1
                        for tv in expand_hebrew_translit_variants(tr_base):
                            heb_translit_counts[tv][code] += 1
                    elif code.startswith("G"):
                        g_norm = normalize_greek_script(orig_form or ancient_form)
                        if g_norm:
                            grk_script_counts[g_norm][code] += 1
                        if len(tr_base) >= 2:
                            grk_translit_counts[tr_base][code] += 1

    # Merge lexicon lemmas & transliterations for every Strong's present in corpus
    for code in strongs_counts:
        lex_entry = lexicon.get(code)
        if not lex_entry:
            continue
        lemma = (lex_entry.get("lemma") or "").strip()
        tr_base = normalize_translit_base(lex_entry.get("translit") or "")
        freq_boost = max(1, strongs_counts[code])
        if code.startswith("H"):
            h_cons = strip_hebrew_marks(lemma)
            if h_cons:
                heb_script_counts[h_cons][code] += freq_boost * 2
            for tv in expand_hebrew_translit_variants(tr_base):
                heb_translit_counts[tv][code] += freq_boost * 2
        elif code.startswith("G"):
            g_norm = normalize_greek_script(lemma)
            if g_norm:
                grk_script_counts[g_norm][code] += freq_boost * 2
            if len(tr_base) >= 2:
                grk_translit_counts[tr_base][code] += freq_boost * 2

    # Prepare output directories
    en_out_dir = OUT_DIR / "en"
    strongs_out_dir = OUT_DIR / "strongs"
    en_out_dir.mkdir(parents=True, exist_ok=True)
    strongs_out_dir.mkdir(parents=True, exist_ok=True)

    # 1. Write English shards (en/a..z.json)
    en_shards: dict[str, dict[str, object]] = {ch: {} for ch in string.ascii_lowercase}
    for word in sorted(en_hits.keys()):
        hits = en_hits[word]
        first = word[0]
        if first not in en_shards:
            continue
        if word in FUNCTION_WORDS and len(hits) > MAX_FUNCTION_WORD_HITS:
            counts_pairs = sorted(
                [[b_idx, cnt] for b_idx, cnt in en_book_counts[word].items()]
            )
            en_shards[first][word] = {
                "truncatedTotal": len(hits),
                "hits": hits[:MAX_FUNCTION_WORD_HITS],
                "countsByBook": counts_pairs,
            }
        else:
            en_shards[first][word] = hits

    for letter, payload in en_shards.items():
        out_path = en_out_dir / f"{letter}.json"
        with out_path.open("w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    # 2. Write Strong's shards (strongs/H0..H9, G0..G9, other)
    strongs_shards: dict[str, dict[str, object]] = defaultdict(dict)
    for prefix in [*(f"H{i}" for i in range(10)), *(f"G{i}" for i in range(10)), "other"]:
        strongs_shards[prefix] = {}

    for code in sorted(strongs_hits.keys()):
        shard = strongs_shard_key(code)
        top_form = strongs_forms[code].most_common(1)[0][0]
        top_gloss = strongs_glosses[code].most_common(1)[0][0] if strongs_glosses[code] else ""
        lex_entry = lexicon.get(code, {})
        lemma_orig = (lex_entry.get("lemma") or top_form[0] or "").strip()
        lemma_ancient = (
            strip_hebrew_marks(lemma_orig)
            if code.startswith("H")
            else normalize_greek_script(lemma_orig)
        ) or top_form[1]
        lemma_translit = (lex_entry.get("translit") or top_form[2] or "").replace(".", "").strip()
        lemma_gloss = (lex_entry.get("shortDef") or top_gloss or "").strip()
        counts_pairs = sorted(
            [[b_idx, cnt] for b_idx, cnt in strongs_book_counts[code].items()]
        )
        strongs_shards[shard][code] = {
            "orig": lemma_orig or top_form[0],
            "ancient": lemma_ancient,
            "translit": lemma_translit,
            "gloss": lemma_gloss,
            "count": strongs_counts[code],
            "countsByBook": counts_pairs,
            "hits": strongs_hits[code],
        }

    for shard_name, payload in strongs_shards.items():
        out_path = strongs_out_dir / f"{shard_name}.json"
        with out_path.open("w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    # 3. Write Hebrew & Greek reverse lookup tables
    def compact_lookup(table: dict[str, Counter[str]]) -> dict[str, list[str]]:
        out: dict[str, list[str]] = {}
        for key in sorted(table.keys()):
            top_codes = [c for c, _ in table[key].most_common(6)]
            if top_codes:
                out[key] = top_codes
        return out

    heb_lookup = {
        "byScript": compact_lookup(heb_script_counts),
        "byTranslit": compact_lookup(heb_translit_counts),
    }
    with (OUT_DIR / "hebrew-lookup.json").open("w", encoding="utf-8") as f:
        json.dump(heb_lookup, f, ensure_ascii=False, separators=(",", ":"))

    grk_lookup = {
        "byScript": compact_lookup(grk_script_counts),
        "byTranslit": compact_lookup(grk_translit_counts),
    }
    with (OUT_DIR / "greek-lookup.json").open("w", encoding="utf-8") as f:
        json.dump(grk_lookup, f, ensure_ascii=False, separators=(",", ":"))

    # 4. Write English -> Related Strong's Root Previews (en-roots.json)
    en_to_strongs: dict[str, list[tuple[float, str]]] = defaultdict(list)
    for code, total_cnt in strongs_counts.items():
        if total_cnt < 2:
            continue
        lex_entry = lexicon.get(code, {})
        pos = (lex_entry.get("partOfSpeech") or "").lower()
        is_proper = "proper" in pos
        short_def = (lex_entry.get("shortDef") or "").lower()
        primary_def = short_def.split(";")[0].split(",")[0]
        def_words = {
            w for w in re.findall(r"[a-z]{3,}", primary_def) if w not in GLOSS_STOPWORDS
        }
        top_gloss = (
            strongs_glosses[code].most_common(1)[0][0].lower()
            if strongs_glosses[code]
            else ""
        )
        gloss_words = {
            w for w in re.findall(r"[a-z]{3,}", top_gloss) if w not in GLOSS_STOPWORDS
        }

        for w in def_words | gloss_words:
            if w not in en_hits:
                continue
            mult = 4.0 if (w in def_words and w in gloss_words) else 2.2 if w in def_words else 1.0
            if w == primary_def.strip() or w == top_gloss.strip():
                mult *= 2.5
            if is_proper:
                mult *= 0.15
            en_to_strongs[w].append((total_cnt * mult, code))

    en_roots_map: dict[str, list[str]] = {}
    root_meta_needed: set[str] = set()
    for word, scored in sorted(en_to_strongs.items()):
        ranked = sorted(scored, reverse=True)
        h_codes: list[str] = []
        g_codes: list[str] = []
        for _, c in ranked:
            if c.startswith("H") and c not in h_codes and len(h_codes) < 2:
                h_codes.append(c)
            elif c.startswith("G") and c not in g_codes and len(g_codes) < 2:
                g_codes.append(c)
            if len(h_codes) >= 2 and len(g_codes) >= 2:
                break
        combined = h_codes + g_codes
        if combined:
            en_roots_map[word] = combined
            root_meta_needed.update(combined)

    root_previews: dict[str, list[object]] = {}
    for code in sorted(root_meta_needed):
        shard = strongs_shard_key(code)
        entry = strongs_shards[shard][code]
        # Compact tuple: [orig, translit, shortGloss, count]
        short_g = str(entry["gloss"]).split(";")[0][:48].strip()
        root_previews[code] = [entry["orig"], entry["translit"], short_g, entry["count"]]

    with (OUT_DIR / "en-roots.json").open("w", encoding="utf-8") as f:
        json.dump(
            {"words": en_roots_map, "roots": root_previews},
            f,
            ensure_ascii=False,
            separators=(",", ":"),
        )

    # 5. Write meta.json
    meta = {
        "books": meta_books,
        "totalVerses": total_verses,
        "indexedEnglishWords": len(en_hits),
        "indexedStrongsCount": len(strongs_hits),
        "indexedHebrewKeys": len(heb_script_counts),
        "indexedGreekKeys": len(grk_script_counts),
    }
    with (OUT_DIR / "meta.json").open("w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))

    print(
        f"Built search index in {OUT_DIR}: "
        f"{len(meta_books)} books, {total_verses} verses, "
        f"{len(en_hits)} English words, {len(strongs_hits)} Strong's lemmas, "
        f"{len(heb_script_counts)} Hebrew forms, {len(grk_script_counts)} Greek forms."
    )


if __name__ == "__main__":
    main()
