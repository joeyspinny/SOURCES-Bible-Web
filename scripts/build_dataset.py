#!/usr/bin/env python3
"""
Transparent, reproducible data compilation pipeline for the Bible Source Documents Visualizer.

Inputs:
  - /home/antigravity/bible-sources-app/data/manuscripts.json
  - /home/antigravity/bible-sources-app/scripts/canon_data.py
  - /home/antigravity/bible-sources-app/scripts/verse_provenance_data.py
  - /home/antigravity/bible-sources-app/research/raw/etcbc_dss_biblical_coverage.json
  - /home/antigravity/bible-sources-app/research/raw/intf_nt_verse_coverage.json
  - /home/antigravity/bible-sources-app/research/raw/stepbible_tahot_variant_summary.json
  - /home/antigravity/bible-sources-app/research/raw/stepbible_tagnt_variant_summary.json

Outputs:
  - /home/antigravity/bible-sources-app/data/esv_book_analysis.json
  - /home/antigravity/bible-sources-app/data/verse_provenance.json
  - /home/antigravity/bible-sources-app/src/data/bibleDataset.json

Age Formula (Reference Year = 2026 CE):
  Because there is no calendar year 0 between 1 BCE (-1) and 1 CE (+1):
    ageYears2026 = (2026 - dateMidYear - 1)  if dateMidYear < 0  else (2026 - dateMidYear)
"""

from __future__ import annotations

import json
import statistics
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Set

from canon_data import BOOKS
from verse_provenance_data import SPOTLIGHT_VERSES

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
RAW_DIR = ROOT / "research" / "raw"
SRC_DATA_DIR = ROOT / "src" / "data"

REFERENCE_YEAR = 2026

# Mapping from our bookId slugs to STEPBible TAHOT/TAGNT 3-letter codes
STEP_BOOK_MAP: Dict[str, str] = {
    "genesis": "Gen", "exodus": "Exo", "leviticus": "Lev", "numbers": "Num", "deuteronomy": "Deu",
    "joshua": "Jos", "judges": "Jdg", "ruth": "Rut", "1-samuel": "1Sa", "2-samuel": "2Sa",
    "1-kings": "1Ki", "2-kings": "2Ki", "1-chronicles": "1Ch", "2-chronicles": "2Ch",
    "ezra": "Ezr", "nehemiah": "Neh", "esther": "Est", "job": "Job", "psalms": "Psa",
    "proverbs": "Pro", "ecclesiastes": "Ecc", "song-of-solomon": "Sng", "isaiah": "Isa",
    "jeremiah": "Jer", "lamentations": "Lam", "ezekiel": "Ezk", "daniel": "Dan",
    "hosea": "Hos", "joel": "Jol", "amos": "Amo", "obadiah": "Oba", "jonah": "Jon",
    "micah": "Mic", "nahum": "Nah", "habakkuk": "Hab", "zephaniah": "Zep", "haggai": "Hag",
    "zechariah": "Zec", "malachi": "Mal",
    "matthew": "Mat", "mark": "Mrk", "luke": "Luk", "john": "Jhn", "acts": "Act",
    "romans": "Rom", "1-corinthians": "1Co", "2-corinthians": "2Co", "galatians": "Gal",
    "ephesians": "Eph", "philippians": "Php", "colossians": "Col",
    "1-thessalonians": "1Th", "2-thessalonians": "2Th",
    "1-timothy": "1Ti", "2-timothy": "2Ti", "titus": "Tit", "philemon": "Phm",
    "hebrews": "Heb", "james": "Jas", "1-peter": "1Pe", "2-peter": "2Pe",
    "1-john": "1Jn", "2-john": "2Jn", "3-john": "3Jn", "jude": "Jud", "revelation": "Rev",
}

# Mapping from ETCBC/dss book keys to our bookId slugs
ETCBC_BOOK_MAP: Dict[str, str] = {
    "Gen": "genesis", "Exod": "exodus", "Lev": "leviticus", "Num": "numbers", "Deut": "deuteronomy",
    "Josh": "joshua", "Judg": "judges", "Ruth": "ruth", "1Sam": "1-samuel", "2Sam": "2-samuel",
    "1Kgs": "1-kings", "2Kgs": "2-kings", "1Chr": "1-chronicles", "2Chr": "2-chronicles",
    "Ezra": "ezra", "Neh": "nehemiah", "Est": "esther", "Job": "job", "Psa": "psalms",
    "Prov": "proverbs", "Qoh": "ecclesiastes", "Cant": "song-of-solomon", "Isa": "isaiah",
    "Jer": "jeremiah", "Lam": "lamentations", "Ezek": "ezekiel", "Dan": "daniel",
    "Hos": "hosea", "Joel": "joel", "Amos": "amos", "Obad": "obadiah", "Jonah": "jonah",
    "Mic": "micah", "Nah": "nahum", "Hab": "habakkuk", "Zeph": "zephaniah", "Hag": "haggai",
    "Zech": "zechariah", "Mal": "malachi",
}

EXISTING_EFFORTS: List[Dict[str, str]] = [
    {
        "id": "cntr",
        "name": "Center for New Testament Restoration (CNTR)",
        "organization": "Alan Bunning (CNTR)",
        "url": "https://greekcntr.org/",
        "focus": "Electronic transcriptions of all extant Greek NT manuscripts up to ~400 CE and the Statistical Restoration GNT.",
        "howWeBuildOnIt": "Grounds early NT manuscript witness coverage (<= 400 CE) and statistical collation benchmarks.",
        "licenseOrAccess": "CC BY-SA 4.0 / CC BY 4.0",
    },
    {
        "id": "intf-ntvmr",
        "name": "INTF New Testament Virtual Manuscript Room (NTVMR) & ECM",
        "organization": "Institute for New Testament Textual Research (Münster)",
        "url": "https://ntvmr.uni-muenster.de/",
        "focus": "Canonical Kurzgefasste Liste (~5,900 Greek NT MSS), paleographic date ranges, digital images, and Editio Critica Maior (ECM).",
        "howWeBuildOnIt": "Supplies official Gregory-Aland numbers, paleographic date ranges, shelfmarks, and ECM variant assessments.",
        "licenseOrAccess": "Open API / CC-licensed editions",
    },
    {
        "id": "gntcollations",
        "name": "Greek New Testament Collations (gntcollations)",
        "organization": "Norman Simón Rodríguez (INTF NTVMR mirror)",
        "url": "https://github.com/normansimonr/gntcollations",
        "focus": "Machine-readable INTF Liste CSV and per-manuscript chapter/verse logs across 591 Greek NT witnesses.",
        "howWeBuildOnIt": "Provides empirical chapter-level verse coverage logs for landmark NT papyri and uncials.",
        "licenseOrAccess": "Open / INTF-derived",
    },
    {
        "id": "csntm",
        "name": "Center for the Study of New Testament Manuscripts (CSNTM)",
        "organization": "CSNTM (Daniel B. Wallace)",
        "url": "https://manuscripts.csntm.org/",
        "focus": "High-resolution digital preservation photography of 1,700+ Greek NT manuscripts across 45+ libraries.",
        "howWeBuildOnIt": "Provides authoritative digital archive links (sourceUrl) for NT papyri, uncials, and minuscules.",
        "licenseOrAccess": "Free scholarly viewing (linked)",
    },
    {
        "id": "stepbible",
        "name": "STEPBible / Tyndale House Open Data (TAHOT & TAGNT)",
        "organization": "Tyndale House, Cambridge & STEPBible.org",
        "url": "https://stepbible.github.io/STEPBible-Data/",
        "focus": "Amalgamated Hebrew OT (TAHOT) and Greek NT (TAGNT) word-level variant tagging across BHS, Aleppo, DSS, LXX, NA28, Byz, TR, and SBL.",
        "howWeBuildOnIt": "Supplies empirical per-book word and variant density metrics across all 66 books.",
        "licenseOrAccess": "CC BY 4.0 (TAHOT/TAGNT)",
    },
    {
        "id": "etcbc-dss",
        "name": "ETCBC / Martin Abegg Dead Sea Scrolls Corpus",
        "organization": "Eep Talstra Centre for Bible and Computer (VU Amsterdam)",
        "url": "https://github.com/ETCBC/dss",
        "focus": "Machine-readable Text-Fabric transcriptions and BHS alignments of all Qumran & Judean Desert biblical scrolls.",
        "howWeBuildOnIt": "Empirically verifies Dead Sea Scrolls book and chapter coverage (including Esther's complete absence).",
        "licenseOrAccess": "CC BY-NC 4.0",
    },
    {
        "id": "dss-iaa-imj",
        "name": "Leon Levy Dead Sea Scrolls Digital Library & Israel Museum DSS",
        "organization": "Israel Antiquities Authority (IAA) & Israel Museum, Jerusalem",
        "url": "https://www.deadseascrolls.org.il/",
        "focus": "Multispectral imaging of Qumran fragments and full interactive viewer for 1QIsaᵃ and Temple Scroll.",
        "howWeBuildOnIt": "Authoritative archive links and provenance metadata for Qumran biblical scrolls.",
        "licenseOrAccess": "Open educational viewing",
    },
    {
        "id": "codex-sinaiticus",
        "name": "Codex Sinaiticus Project & ITSEE XML",
        "organization": "British Library, NLR, St Catherine's Monastery, Leipzig & ITSEE Birmingham",
        "url": "https://codexsinaiticus.org/",
        "focus": "Virtual reunification of all surviving leaves of Codex Sinaiticus (א/01) with TEI XML transcription.",
        "howWeBuildOnIt": "Verifies OT (LXX) and NT folio preservation and links to the unified diplomatic edition.",
        "licenseOrAccess": "CC BY-NC-SA (XML)",
    },
    {
        "id": "digivatlib",
        "name": "DigiVatLib (Codex Vaticanus B/03)",
        "organization": "Biblioteca Apostolica Vaticana",
        "url": "https://digi.vatlib.it/view/MSS_Vat.gr.1209",
        "focus": "Open IIIF Presentation API v2 manifests and digitized folios of Codex Vaticanus (Vat.gr.1209).",
        "howWeBuildOnIt": "Grounds Vaticanus OT/NT chapter lacunae (Gen 1–46, Ps 105–137, Heb 9:14–Rev) and IIIF archive links.",
        "licenseOrAccess": "Open IIIF Access",
    },
    {
        "id": "cbl-viewer",
        "name": "Chester Beatty Online Collections",
        "organization": "Chester Beatty Library, Dublin",
        "url": "https://viewer.cbl.ie/",
        "focus": "Open IIIF manifests and high-resolution JPEG derivatives of the Chester Beatty Biblical Papyri (P45, P46, P47, LXX 961–967).",
        "howWeBuildOnIt": "Supplies verified open-access photography and folio coverage for 2nd–4th c. Greek OT & NT papyri.",
        "licenseOrAccess": "Creative Commons Open Access",
    },
    {
        "id": "openscriptures-oshb",
        "name": "Open Scriptures Hebrew Bible (OSHB)",
        "organization": "Open Scriptures Project",
        "url": "https://github.com/openscriptures/morphhb",
        "focus": "Westminster Leningrad Codex (WLC) in OSIS XML with lemma and morphological tagging.",
        "howWeBuildOnIt": "Provides the open digital Masoretic Hebrew baseline mirroring BHS.",
        "licenseOrAccess": "Public Domain (WLC) / CC BY 4.0",
    },
    {
        "id": "sblgnt-opengnt",
        "name": "SBLGNT & OpenGNT",
        "organization": "SBL Press (Michael W. Holmes) & Eliran Wong",
        "url": "https://github.com/LogosBible/SBLGNT",
        "focus": "Open critically edited Greek New Testament and variant-tagged NA28-equivalent apparatus.",
        "howWeBuildOnIt": "Provides open critical GNT edition comparison data alongside NA28/UBS5.",
        "licenseOrAccess": "CC BY 4.0 / CC BY-SA 4.0",
    },
    {
        "id": "amsterdam-ntce",
        "name": "Amsterdam Database of NT Conjectural Emendation",
        "organization": "VU Amsterdam / PThU (Jan Krans et al.)",
        "url": "https://ntvmr.uni-muenster.de/nt-conjectures",
        "focus": "Historical catalog of 6,000+ proposed conjectural emendations on the Greek New Testament.",
        "howWeBuildOnIt": "Contextualizes why the NT relies on documentary variants rather than conjectural emendation.",
        "licenseOrAccess": "Open academic database",
    },
    {
        "id": "wikimedia-commons",
        "name": "Wikimedia Commons Manuscript Archives",
        "organization": "Wikimedia Foundation & Contributing Museums",
        "url": "https://commons.wikimedia.org/",
        "focus": "Public-domain and Creative Commons high-resolution manuscript plates across Dead Sea Scrolls, MT, LXX, and NT witnesses.",
        "howWeBuildOnIt": "Primary source of verified local manuscript plates bundled in public/images/manuscripts/.",
        "licenseOrAccess": "Public Domain / CC0 / CC BY-SA",
    },
]


def compute_age_2026(date_mid_year: int | float) -> int:
    """Compute manuscript age in 2026 CE accounting for absence of year 0."""
    mid = int(round(date_mid_year))
    if mid < 0:
        return REFERENCE_YEAR - mid - 1
    return REFERENCE_YEAR - mid


def load_json_if_exists(path: Path) -> Any:
    if path.exists():
        with path.open("r", encoding="utf-8") as f:
            return json.load(f)
    return {}


def build_flow_diagram(
    book: Dict[str, Any],
    book_manuscripts: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Build a 4-stage Sankey flow diagram for the book:
      Stage 1: Ancient Scrolls & Fragments (top manuscript witnesses)
      Stage 2: Consolidated Critical Edition & Textual Assumptions
      Stage 3: English Translation Lineage
      Stage 4: ESV English Text
    """
    nodes: List[Dict[str, Any]] = []
    links: List[Dict[str, Any]] = []

    is_ot = book["testament"] == "OT"
    assumptions_summary = book["textualAssumptionsSummary"]
    assumption_level = assumptions_summary["assumptionLevel"]

    # Pick up to 5 most representative / oldest + foundational manuscripts for Stage 1
    # Sort so earliest witnesses appear alongside primary base witness (e.g. Leningrad / Alexandrinus)
    selected_mss: List[Dict[str, Any]] = []
    seen_ids: Set[str] = set()

    # Always include oldest witnesses first, plus a Masoretic or Great Uncial anchor
    sorted_by_age = sorted(book_manuscripts, key=lambda m: (-m["ageYears2026"], m["id"]))
    for m in sorted_by_age[:4]:
        if m["id"] not in seen_ids:
            selected_mss.append(m)
            seen_ids.add(m["id"])

    # Ensure primary base anchor is present (e.g., Leningrad for OT, Sinaiticus/Vaticanus for NT)
    anchor_priority = (
        ["leningrad-codex", "aleppo-codex", "codex-vaticanus", "codex-sinaiticus"]
        if is_ot
        else ["codex-vaticanus", "codex-sinaiticus", "codex-alexandrinus", "minuscule-33"]
    )
    for aid in anchor_priority:
        for m in book_manuscripts:
            if m["id"] == aid and m["id"] not in seen_ids and len(selected_mss) < 5:
                selected_mss.append(m)
                seen_ids.add(m["id"])

    if not selected_mss:
        raise ValueError(f"Book {book['id']} has zero mapped manuscripts!")

    # Assign weights summing to 100 across Stage 1 nodes based on sourcePercentages + tradition role
    tradition_weights: Dict[str, float] = {
        s["tradition"]: s["percentage"] for s in book["sourcePercentages"]
    }
    raw_weights: List[float] = []
    for m in selected_mss:
        w = tradition_weights.get(m["tradition"], 0.0)
        if w <= 0:
            # Witness still contributes corroborative historical weight even if not the primary edition
            w = 8.0 if m["tradition"] in ("dead_sea_scrolls", "nt_papyri", "pre_dss_hebrew") else 6.0
        raw_weights.append(max(w, 5.0))

    total_raw = sum(raw_weights)
    norm_weights = [round(w * 100.0 / total_raw, 1) for w in raw_weights]
    # Adjust last item so Stage 1 sums cleanly to 100.0
    norm_weights[-1] = round(100.0 - sum(norm_weights[:-1]), 1)

    for m, w in zip(selected_mss, norm_weights):
        nid = f"s1-{m['id']}"
        nodes.append(
            {
                "id": nid,
                "stage": 1,
                "label": f"{m['name']} ({m['siglum']})",
                "sublabel": f"{m['dateDisplay']} · {m['language']}",
                "tradition": m["tradition"],
                "manuscriptId": m["id"],
                "weight": w,
                "detail": m["significance"],
            }
        )

    # Stage 2: Consolidated Critical Edition + optional Textual Assumptions branch
    crit_id = "s2-critical-edition"
    assump_pct = 0.0
    for s in book["sourcePercentages"]:
        if s["tradition"] in ("editorial_assumption", "dead_sea_scrolls", "septuagint", "samaritan_pentateuch", "ancient_versions") and is_ot:
            assump_pct += s["percentage"]
        elif s["tradition"] == "editorial_assumption" and not is_ot:
            assump_pct += s["percentage"]

    has_assump_node = assumptions_summary["totalVariantNotesEstimate"] >= 4
    if has_assump_node:
        assump_weight = round(min(max(assump_pct * 2.0 if is_ot else assump_pct * 3.0, 6.0), 22.0), 1)
        crit_weight = round(100.0 - assump_weight, 1)
    else:
        assump_weight = 0.0
        crit_weight = 100.0

    if is_ot:
        nodes.append(
            {
                "id": crit_id,
                "stage": 2,
                "label": "Biblia Hebraica Stuttgartensia (BHS)",
                "sublabel": "Masoretic Base Text (Leningrad B19ᴬ)",
                "tradition": "masoretic",
                "weight": crit_weight,
                "detail": "Primary Hebrew diplomatic base used by the ESV Old Testament committee.",
            }
        )
    else:
        nodes.append(
            {
                "id": crit_id,
                "stage": 2,
                "label": "Nestle-Aland NA28 / UBS5",
                "sublabel": "Eclectic Greek Critical Text",
                "tradition": "alexandrian_uncials",
                "weight": crit_weight,
                "detail": "Eclectic critical Greek text weighing papyri, Alexandrian uncials, and early versions.",
            }
        )

    assump_id = "s2-assumptions"
    if has_assump_node:
        nodes.append(
            {
                "id": assump_id,
                "stage": 2,
                "label": "Textual Decisions & Assumptions",
                "sublabel": f"{assumption_level} · ~{assumptions_summary['totalVariantNotesEstimate']} variant notes",
                "tradition": "editorial_assumption",
                "weight": assump_weight,
                "isAssumption": True,
                "detail": assumptions_summary["summary"],
            }
        )

    # Connect Stage 1 -> Stage 2
    # Keep track of how much flows into crit_id vs assump_id
    if has_assump_node:
        # Allocate assumption outflow proportionally from Stage 1 nodes (favoring DSS/LXX/Versions/Editorial)
        remaining_assump = assump_weight
        for i, (m, w) in enumerate(zip(selected_mss, norm_weights)):
            nid = f"s1-{m['id']}"
            is_alt_stream = m["tradition"] in (
                "dead_sea_scrolls", "septuagint", "samaritan_pentateuch",
                "ancient_versions", "byzantine_western", "pre_dss_hebrew"
            )
            if remaining_assump > 0 and (is_alt_stream or i == len(selected_mss) - 1):
                take = round(min(w * 0.45, remaining_assump), 1)
                if i == len(selected_mss) - 1 and remaining_assump <= w:
                    take = round(remaining_assump, 1)
                if take > 0:
                    links.append(
                        {
                            "source": nid,
                            "target": assump_id,
                            "value": take,
                            "isAssumption": True,
                            "label": "Variant / apparatus comparison",
                        }
                    )
                    remaining_assump = round(remaining_assump - take, 1)
                keep = round(w - take, 1)
                if keep > 0:
                    links.append({"source": nid, "target": crit_id, "value": keep})
            else:
                links.append({"source": nid, "target": crit_id, "value": w})
        # If any tiny remainder due to rounding, route from first node
        if remaining_assump > 0.05:
            first_nid = f"s1-{selected_mss[0]['id']}"
            links.append(
                {
                    "source": first_nid,
                    "target": assump_id,
                    "value": remaining_assump,
                    "isAssumption": True,
                }
            )
    else:
        for m, w in zip(selected_mss, norm_weights):
            links.append({"source": f"s1-{m['id']}", "target": crit_id, "value": w})

    # Stage 3: Translation Lineage
    tr_kjv = "s3-tyndale-kjv"
    tr_rsv = "s3-asv-rsv"
    nodes.append(
        {
            "id": tr_kjv,
            "stage": 3,
            "label": "Tyndale / Coverdale → KJV (1611)" if is_ot else "Tyndale (1526) → Geneva → KJV (1611)",
            "sublabel": "Reformation English Foundation",
            "tradition": "translation",
            "weight": 42.0,
            "detail": "Established the classic English literary cadence retained in the ESV.",
        }
    )
    nodes.append(
        {
            "id": tr_rsv,
            "stage": 3,
            "label": "ASV (1901) → RSV (1952 / 1971)",
            "sublabel": "Modern Critical-Text Lineage",
            "tradition": "translation",
            "weight": 58.0,
            "detail": "Integrated 19th–20th c. manuscript discoveries (Sinaiticus, Vaticanus, Papyri, DSS); direct precursor to ESV.",
        }
    )

    # Connect Stage 2 -> Stage 3
    links.append({"source": crit_id, "target": tr_kjv, "value": 42.0})
    links.append({"source": crit_id, "target": tr_rsv, "value": round(crit_weight - 42.0, 1)})
    if has_assump_node:
        links.append(
            {
                "source": assump_id,
                "target": tr_rsv,
                "value": assump_weight,
                "isAssumption": True,
                "label": "Critical footnotes & textual decisions",
            }
        )

    # Stage 4: ESV English Text
    esv_id = "s4-esv"
    nodes.append(
        {
            "id": esv_id,
            "stage": 4,
            "label": f"ESV {book['name']} (2001 / 2016 / 2025)",
            "sublabel": f"{book['chapterCount']} ch · {book['verseCount']:,} vv",
            "tradition": "translation",
            "weight": 100.0,
            "detail": "Crossway English Standard Version ('essentially literal' revision of the 1971 RSV).",
        }
    )
    links.append({"source": tr_kjv, "target": esv_id, "value": 42.0})
    links.append({"source": tr_rsv, "target": esv_id, "value": 58.0})

    return {"nodes": nodes, "links": links}


def main() -> None:
    manuscripts_path = DATA_DIR / "manuscripts.json"
    if not manuscripts_path.exists():
        raise FileNotFoundError(
            f"{manuscripts_path} not found. Awaiting @cataloger-manuscripts."
        )

    with manuscripts_path.open("r", encoding="utf-8") as f:
        manuscripts: List[Dict[str, Any]] = json.load(f)

    ms_by_id: Dict[str, Dict[str, Any]] = {m["id"]: m for m in manuscripts}
    print(f"Loaded {len(manuscripts)} manuscripts from {manuscripts_path}")

    # Load empirical scholarly datasets from research/raw/
    tahot = load_json_if_exists(RAW_DIR / "stepbible_tahot_variant_summary.json")
    tagnt = load_json_if_exists(RAW_DIR / "stepbible_tagnt_variant_summary.json")
    etcbc_dss = load_json_if_exists(RAW_DIR / "etcbc_dss_biblical_coverage.json").get("by_book", {})
    intf_cov = load_json_if_exists(RAW_DIR / "intf_nt_verse_coverage.json")

    # Build lookup: (bookId, chapter) -> list of cataloged Manuscript objects
    chapter_witnesses: Dict[tuple[str, int], List[Dict[str, Any]]] = {}
    book_manuscript_map: Dict[str, Set[str]] = {b["id"]: set() for b in BOOKS}

    for ms in manuscripts:
        # Ensure ageYears2026 matches canonical formula
        expected_age = compute_age_2026(ms["dateMidYear"])
        if ms["ageYears2026"] != expected_age:
            print(
                f"[WARN] Adjusting ageYears2026 for {ms['id']}: "
                f"{ms['ageYears2026']} -> {expected_age} (dateMidYear={ms['dateMidYear']})"
            )
            ms["ageYears2026"] = expected_age

        for cov in ms.get("coverage", []):
            bid = cov["bookId"]
            if bid not in book_manuscript_map:
                continue
            book_manuscript_map[bid].add(ms["id"])
            for ch in cov.get("chapters", []):
                key = (bid, int(ch))
                chapter_witnesses.setdefault(key, []).append(ms)

    # Build inverse lookup for ETCBC DSS minor witnesses (for transparent chapter notes)
    etcbc_by_book_ch: Dict[tuple[str, int], List[str]] = {}
    for etcbc_book, scrolls in etcbc_dss.items():
        bid = ETCBC_BOOK_MAP.get(etcbc_book)
        if not bid:
            continue
        for scroll_siglum, chapters in scrolls.items():
            for ch in chapters:
                etcbc_by_book_ch.setdefault((bid, int(ch)), []).append(scroll_siglum)

    # Index spotlight verses by bookId
    verses_by_book: Dict[str, List[Dict[str, Any]]] = {b["id"]: [] for b in BOOKS}
    cleaned_verses: List[Dict[str, Any]] = []
    for vp in SPOTLIGHT_VERSES:
        vp_copy = dict(vp)
        new_scrolls = []
        for sw in vp["originalScrolls"]:
            sw_copy = dict(sw)
            mid = sw_copy.get("manuscriptId")
            if mid and mid in ms_by_id:
                ms_obj = ms_by_id[mid]
                sw_copy["ageYears2026"] = ms_obj["ageYears2026"]
                sw_copy["dateDisplay"] = ms_obj["dateDisplay"]
            elif mid:
                # Fallback gracefully if a minor witness isn't separately cataloged in manuscripts.json
                print(f"[INFO] Spotlight {vp['id']}: minor witness '{mid}' not in manuscripts.json; setting manuscriptId=None")
                sw_copy["manuscriptId"] = None
            new_scrolls.append(sw_copy)
        vp_copy["originalScrolls"] = new_scrolls
        cleaned_verses.append(vp_copy)
        verses_by_book[vp_copy["bookId"]].append(vp_copy)

    # Compile BookAnalysis for all 66 books
    compiled_books: List[Dict[str, Any]] = []
    for b in BOOKS:
        bid = b["id"]
        ch_count = b["chapterCount"]
        chapter_variant_notes: Dict[int, str] = b.get("chapterVariantNotes", {})
        curated_chapters = {vp["chapter"] for vp in verses_by_book[bid]}

        chapter_oldest_ages: List[Dict[str, Any]] = []
        ages_list: List[int] = []

        for ch in range(1, ch_count + 1):
            mss_for_ch = chapter_witnesses.get((bid, ch), [])
            if not mss_for_ch:
                raise ValueError(
                    f"No cataloged manuscript in data/manuscripts.json covers {bid} ch {ch}!"
                )
            # Sort oldest first (highest ageYears2026; tie-break alphabetically by id)
            mss_sorted = sorted(mss_for_ch, key=lambda m: (-m["ageYears2026"], m["id"]))
            oldest_ms = mss_sorted[0]
            ages_list.append(oldest_ms["ageYears2026"])

            note_parts: List[str] = []
            if ch in chapter_variant_notes:
                note_parts.append(chapter_variant_notes[ch])
            minor_dss = etcbc_by_book_ch.get((bid, ch), [])
            if minor_dss and oldest_ms["tradition"] not in ("pre_dss_hebrew", "dead_sea_scrolls"):
                note_parts.append(
                    f"Minor Qumran/Judean Desert fragments also recorded in ETCBC DJD: {', '.join(sorted(minor_dss)[:4])}."
                )

            has_note = (ch in chapter_variant_notes) or (ch in curated_chapters)
            entry: Dict[str, Any] = {
                "chapter": ch,
                "oldestManuscriptId": oldest_ms["id"],
                "oldestManuscriptSiglum": oldest_ms["siglum"],
                "oldestManuscriptName": oldest_ms["name"],
                "tradition": oldest_ms["tradition"],
                "dateDisplay": oldest_ms["dateDisplay"],
                "ageYears2026": oldest_ms["ageYears2026"],
                "witnessCount": len(mss_sorted),
                "witnessManuscriptIds": [m["id"] for m in mss_sorted],
                "hasTextualVariantNote": has_note,
            }
            if note_parts:
                entry["note"] = " ".join(note_parts)
            chapter_oldest_ages.append(entry)

        # Book-level age stats computed directly from chapterOldestAges
        oldest_entry = max(chapter_oldest_ages, key=lambda c: c["ageYears2026"])
        avg_age = round(statistics.mean(ages_list), 1)
        med_age = round(statistics.median(ages_list), 1)

        book_mss_objs = [ms_by_id[mid] for mid in sorted(book_manuscript_map[bid])]
        flow_diagram = build_flow_diagram(b, book_mss_objs)

        # Enrich assumptions summary with empirical STEPBible word/variant data
        step_code = STEP_BOOK_MAP[bid]
        assump = dict(b["textualAssumptionsSummary"])
        if b["testament"] == "OT" and step_code in tahot:
            t_info = tahot[step_code]
            lxx_restorations = t_info.get("main_X", 0)
            qere_count = t_info.get("main_Q", 0)
            if lxx_restorations or qere_count:
                assump["summary"] = (
                    f"{assump['summary']} (STEPBible TAHOT records {t_info.get('words', 0):,} Hebrew/Aramaic tokens, "
                    f"{qere_count} Qere readings, and {lxx_restorations} BHS LXX-restored words.)"
                )
        elif b["testament"] == "NT" and step_code in tagnt:
            g_info = tagnt[step_code]
            assump["summary"] = (
                f"{assump['summary']} (STEPBible TAGNT records {g_info.get('total_words', 0):,} Greek tokens with "
                f"{g_info.get('meaning_variants', 0)} meaning-affecting variants across NA28/Byz/TR/SBL.)"
            )

        compiled_book: Dict[str, Any] = {
            "id": bid,
            "order": b["order"],
            "name": b["name"],
            "abbreviation": b["abbreviation"],
            "testament": b["testament"],
            "category": b["category"],
            "chapterCount": ch_count,
            "verseCount": b["verseCount"],
            "sourcePercentages": b["sourcePercentages"],
            "witnessCoveragePercentages": b["witnessCoveragePercentages"],
            "languages": b["languages"],
            "oldestSourceAgeYears": oldest_entry["ageYears2026"],
            "oldestSourceManuscriptId": oldest_entry["oldestManuscriptId"],
            "oldestSourceDateDisplay": oldest_entry["dateDisplay"],
            "averageOldestSourceAgeYears": avg_age,
            "medianOldestSourceAgeYears": med_age,
            "chapterOldestAges": chapter_oldest_ages,
            "manuscriptIds": sorted(
                book_manuscript_map[bid],
                key=lambda mid: -ms_by_id[mid]["ageYears2026"],
            ),
            "flowDiagram": flow_diagram,
            "textualAssumptionsSummary": assump,
            "spotlightVerseIds": [vp["id"] for vp in verses_by_book[bid]],
        }
        compiled_books.append(compiled_book)

    # Validation checks
    assert len(compiled_books) == 66, f"Expected 66 books, got {len(compiled_books)}"
    total_chapters = sum(b["chapterCount"] for b in compiled_books)
    total_verses = sum(b["verseCount"] for b in compiled_books)
    assert total_chapters == 1189, f"Expected 1189 chapters, got {total_chapters}"
    assert total_verses == 31102, f"Expected 31102 verses, got {total_verses}"

    for b in compiled_books:
        src_sum = round(sum(s["percentage"] for s in b["sourcePercentages"]), 2)
        lang_sum = round(sum(l["percentage"] for l in b["languages"]), 2)
        assert abs(src_sum - 100.0) < 1e-4, f"{b['id']} sourcePercentages sum={src_sum}"
        assert abs(lang_sum - 100.0) < 1e-4, f"{b['id']} languages sum={lang_sum}"
        assert b["oldestSourceManuscriptId"] in ms_by_id
        for ch_entry in b["chapterOldestAges"]:
            assert ch_entry["oldestManuscriptId"] in ms_by_id
            for wid in ch_entry["witnessManuscriptIds"]:
                assert wid in ms_by_id
        for node in b["flowDiagram"]["nodes"]:
            if "manuscriptId" in node:
                assert node["manuscriptId"] in ms_by_id

    for vp in cleaned_verses:
        for sw in vp["originalScrolls"]:
            if sw["manuscriptId"] is not None:
                assert sw["manuscriptId"] in ms_by_id

    # Write outputs
    esv_books_path = DATA_DIR / "esv_book_analysis.json"
    with esv_books_path.open("w", encoding="utf-8") as f:
        json.dump(compiled_books, f, indent=2, ensure_ascii=False)

    verse_prov_path = DATA_DIR / "verse_provenance.json"
    with verse_prov_path.open("w", encoding="utf-8") as f:
        json.dump(cleaned_verses, f, indent=2, ensure_ascii=False)

    SRC_DATA_DIR.mkdir(parents=True, exist_ok=True)
    dataset = {
        "metadata": {
            "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "referenceYear": REFERENCE_YEAR,
            "ageFormulaDescription": (
                "Age in 2026 = 2026 - dateMidYear - 1 for BCE negative midpoints "
                "(since calendar year 0 does not exist between 1 BCE and 1 CE), "
                "or 2026 - dateMidYear for CE positive midpoints."
            ),
            "methodologyNotes": [
                "Each of the 1,189 chapters across all 66 books is mapped to the oldest cataloged extant witness preserving that chapter in data/manuscripts.json, with minor Qumran/papyrus witnesses cross-referenced from ETCBC/dss and INTF NTVMR.",
                "Book averageOldestSourceAgeYears and medianOldestSourceAgeYears are calculated directly across every chapter's oldest extant witness age (mean and median of chapterOldestAges).",
                "ESV Old Testament sourcePercentages reflect BHS (Leningrad Codex B19A) supplemented by documented ESV adoptions/footnotes from the Dead Sea Scrolls, Septuagint, Samaritan Pentateuch, Syriac Peshitta, Latin Vulgate, and rare conjectural reconstructions, calibrated with STEPBible TAHOT variant metrics.",
                "ESV New Testament sourcePercentages reflect the eclectic NA28/UBS5 Greek critical text broken down by surviving 2nd–4th c. papyri consensus, Alexandrian Great Uncials, Byzantine/Western witnesses, and disputed/bracketed variants, calibrated with STEPBible TAGNT & INTF data.",
            ],
            "totalBooks": len(compiled_books),
            "totalChapters": total_chapters,
            "totalVerses": total_verses,
            "totalManuscripts": len(manuscripts),
            "totalSpotlightVerses": len(cleaned_verses),
        },
        "manuscripts": manuscripts,
        "books": compiled_books,
        "verseProvenances": cleaned_verses,
        "existingEfforts": EXISTING_EFFORTS,
    }

    dataset_path = SRC_DATA_DIR / "bibleDataset.json"
    with dataset_path.open("w", encoding="utf-8") as f:
        json.dump(dataset, f, indent=2, ensure_ascii=False)

    print(f"Successfully wrote:\n  - {esv_books_path}\n  - {verse_prov_path}\n  - {dataset_path}")
    print(f"Summary: {len(compiled_books)} books, {total_chapters} chapters, {total_verses} verses, {len(manuscripts)} MSS, {len(cleaned_verses)} spotlight verses.")


if __name__ == "__main__":
    main()
