"""
Canonical 66-book Biblical metadata, ESV source basis breakdowns,
language distributions, extant witness coverage, and scholarly chapter notes.

Sources & methodology:
- Chapter & verse counts: Standard Protestant canon / ESV versification
  (66 books: 39 OT [929 ch, 23,145 vv] + 27 NT [260 ch, 7,957 vv] = 1,189 ch, 31,102 vv).
- ESV OT textual basis: Biblia Hebraica Stuttgartensia (BHS, Leningrad Codex B19A)
  with documented ESV footnote adoptions from DSS, LXX, SP, Syriac Peshitta,
  Latin Vulgate, Targums, and rare conjectural emendations (Crossway ESV Preface
  & textual footnotes; Emanuel Tov, Textual Criticism of the Hebrew Bible;
  Eugene Ulrich, The Biblical Qumran Scrolls).
- ESV NT textual basis: Nestle-Aland NA28 / UBS5 eclectic critical Greek text
  with occasional ESV divergences/bracketed variants (INTF / NTVMR, Aland & Aland,
  Bruce Metzger Textual Commentary on the Greek NT).
"""

from typing import Any, Dict, List


def _src(key: str, label: str, tradition: str, pct: float, notes: str = "") -> Dict[str, Any]:
    d: Dict[str, Any] = {
        "key": key,
        "label": label,
        "tradition": tradition,
        "percentage": round(pct, 2),
    }
    if notes:
        d["notes"] = notes
    return d


def _cov(key: str, label: str, tradition: str, pct: float, description: str = "") -> Dict[str, Any]:
    d: Dict[str, Any] = {
        "key": key,
        "label": label,
        "tradition": tradition,
        "percentage": round(pct, 1),
    }
    if description:
        d["description"] = description
    return d


def _lang(language: str, pct: float, notes: str = "") -> Dict[str, Any]:
    d: Dict[str, Any] = {
        "language": language,
        "percentage": round(pct, 2),
    }
    if notes:
        d["notes"] = notes
    return d


def ot_sources(
    mt: float,
    dss: float = 0.0,
    lxx: float = 0.0,
    sp: float = 0.0,
    versions: float = 0.0,
    conj: float = 0.0,
    notes: Dict[str, str] | None = None,
) -> List[Dict[str, Any]]:
    notes = notes or {}
    total = round(mt + dss + lxx + sp + versions + conj, 2)
    assert abs(total - 100.0) < 1e-6, f"OT sources must sum to 100, got {total}"
    items = [
        _src(
            "masoretic",
            "Masoretic Text (BHS / Leningrad)",
            "masoretic",
            mt,
            notes.get("mt", "Primary Hebrew textual base from BHS (Leningrad Codex B19A)."),
        )
    ]
    if dss > 0:
        items.append(
            _src(
                "dead_sea_scrolls",
                "Dead Sea Scrolls (DSS)",
                "dead_sea_scrolls",
                dss,
                notes.get("dss", "Adopted Qumran/Judean Desert Hebrew readings noted in ESV apparatus."),
            )
        )
    if lxx > 0:
        items.append(
            _src(
                "septuagint",
                "Septuagint (LXX Greek)",
                "septuagint",
                lxx,
                notes.get("lxx", "Old Greek / Septuagint readings adopted where MT shows scribal corruption or omission."),
            )
        )
    if sp > 0:
        items.append(
            _src(
                "samaritan_pentateuch",
                "Samaritan Pentateuch (SP)",
                "samaritan_pentateuch",
                sp,
                notes.get("sp", "Pre-Samaritan / Samaritan Pentateuch Hebrew readings adopted in ESV notes."),
            )
        )
    if versions > 0:
        items.append(
            _src(
                "ancient_versions",
                "Ancient Versions (Syr / Vg / Tg)",
                "ancient_versions",
                versions,
                notes.get("versions", "Syriac Peshitta, Latin Vulgate, and Aramaic Targum witnesses."),
            )
        )
    if conj > 0:
        items.append(
            _src(
                "editorial_assumption",
                "Conjectural Emendation / Reconstruction",
                "editorial_assumption",
                conj,
                notes.get("conj", "Scholarly textual reconstruction or vowel/consonant repointing where extant MSS are corrupt."),
            )
        )
    return items


def nt_sources(
    papyri: float,
    uncials: float,
    byz_west: float,
    editorial: float,
    notes: Dict[str, str] | None = None,
) -> List[Dict[str, Any]]:
    notes = notes or {}
    total = round(papyri + uncials + byz_west + editorial, 2)
    assert abs(total - 100.0) < 1e-6, f"NT sources must sum to 100, got {total}"
    items = []
    if papyri > 0:
        items.append(
            _src(
                "nt_papyri",
                "Early Papyri + Alexandrian Consensus",
                "nt_papyri",
                papyri,
                notes.get("papyri", "Readings anchored directly by 2nd–4th century papyri alongside Alexandrian uncials."),
            )
        )
    if uncials > 0:
        items.append(
            _src(
                "alexandrian_uncials",
                "Alexandrian Great Uncials (NA28 / UBS5)",
                "alexandrian_uncials",
                uncials,
                notes.get("uncials", "4th–5th c. parchment codices (Sinaiticus, Vaticanus, Alexandrinus, Ephraemi)."),
            )
        )
    if byz_west > 0:
        items.append(
            _src(
                "byzantine_western",
                "Byzantine / Majority & Western",
                "byzantine_western",
                byz_west,
                notes.get("byz_west", "Eclectic readings supported by Byzantine majority, Western uncials, or early versions."),
            )
        )
    if editorial > 0:
        items.append(
            _src(
                "editorial_assumption",
                "Critical Reconstruction / Disputed Variants",
                "editorial_assumption",
                editorial,
                notes.get("editorial", "Passages with divided early witness evidence, brackets, or ESV departure from NA28."),
            )
        )
    return items


def ot_coverage(
    dss_pct: float,
    lxx_pct: float = 100.0,
    mt_pct: float = 100.0,
    sp_pct: float = 0.0,
    versions_pct: float = 100.0,
    dss_desc: str = "",
) -> List[Dict[str, Any]]:
    items = [
        _cov("masoretic", "Masoretic Text (MT)", "masoretic", mt_pct, "Complete Hebrew vocalized text in Leningrad Codex (1008 CE)."),
        _cov("septuagint", "Septuagint (LXX)", "septuagint", lxx_pct, "Pre-Christian Greek translation preserved in 2nd c. BCE–5th c. CE witnesses."),
        _cov("dead_sea_scrolls", "Dead Sea Scrolls (DSS)", "dead_sea_scrolls", dss_pct, dss_desc or "Portion of verses/chapters attested in Qumran & Judean Desert scrolls."),
    ]
    if sp_pct > 0:
        items.append(_cov("samaritan_pentateuch", "Samaritan Pentateuch", "samaritan_pentateuch", sp_pct, "Complete Torah tradition preserved in Paleo-Hebrew/Samaritan script."))
    items.append(_cov("ancient_versions", "Peshitta & Vulgate", "ancient_versions", versions_pct, "Complete Syriac Peshitta and Latin Vulgate Old Testament witnesses."))
    return items


def nt_coverage(
    papyri_pct: float,
    uncials_pct: float = 100.0,
    byz_west_pct: float = 100.0,
    versions_pct: float = 100.0,
    papyri_desc: str = "",
) -> List[Dict[str, Any]]:
    return [
        _cov("nt_papyri", "Early NT Papyri", "nt_papyri", papyri_pct, papyri_desc or "Share of verses/chapters attested in surviving 2nd–7th c. Greek papyri."),
        _cov("alexandrian_uncials", "Alexandrian Uncials", "alexandrian_uncials", uncials_pct, "Coverage across Sinaiticus (א), Vaticanus (B), Alexandrinus (A), Ephraemi (C)."),
        _cov("byzantine_western", "Byzantine & Western MSS", "byzantine_western", byz_west_pct, "Western uncials (Bezae, Claromontanus) and later Byzantine minuscules."),
        _cov("ancient_versions", "Early Versions (Latin/Syriac)", "ancient_versions", versions_pct, "Latin Vulgate, Old Latin, Syriac Peshitta, and Coptic versions."),
    ]


def ot_langs(
    hebrew: float,
    aramaic: float = 0.0,
    greek: float = 0.0,
    syriac_latin: float = 0.0,
    aramaic_note: str = "",
) -> List[Dict[str, Any]]:
    total = round(hebrew + aramaic + greek + syriac_latin, 2)
    assert abs(total - 100.0) < 1e-6, f"OT languages must sum to 100, got {total}"
    res = [_lang("Biblical Hebrew", hebrew, "Primary original composition language.")]
    if aramaic > 0:
        res.append(_lang("Biblical Aramaic", aramaic, aramaic_note or "Original Imperial/Biblical Aramaic sections."))
    if greek > 0:
        res.append(_lang("Koine Greek (LXX)", greek, "Secondary Septuagint readings adopted in ESV footnotes."))
    if syriac_latin > 0:
        res.append(_lang("Syriac / Latin (Versions)", syriac_latin, "Secondary Peshitta / Vulgate readings adopted in ESV notes."))
    return res


def nt_langs(note: str = "100% Koine Greek; occasional Aramaic/Hebrew terms preserved in Greek transliteration.") -> List[Dict[str, Any]]:
    return [_lang("Koine Greek", 100.0, note)]


BOOKS: List[Dict[str, Any]] = [
    # ==================== PENTATEUCH (1-5) ====================
    {
        "id": "genesis", "order": 1, "name": "Genesis", "abbreviation": "Gen",
        "testament": "OT", "category": "Pentateuch", "chapterCount": 50, "verseCount": 1533,
        "sourcePercentages": ot_sources(99.2, dss=0.1, lxx=0.3, sp=0.2, versions=0.1, conj=0.1),
        "witnessCoveragePercentages": ot_coverage(19.1, sp_pct=100.0, dss_desc="23 DSS manuscripts preserve 293 of 1,534 MT verses (~19.1%)."),
        "languages": ot_langs(99.5, aramaic=0.1, greek=0.3, syriac_latin=0.1, aramaic_note="Trace Biblical Aramaic in Gen 31:47 ('Jegar-sahadutha', 2 words)."),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 24,
            "assumptionLevel": "Low",
            "summary": "ESV follows BHS Masoretic Hebrew for >99% of Genesis, adopting rare LXX/SP/DSS readings such as Cain's spoken words in Gen 4:8 ('Let us go out to the field') and minor genealogical/lexical clarifiers.",
            "keyExamples": ["Gen 4:8 (LXX/SP/Syr supply Cain's speech)", "Gen 31:47 (Aramaic place-name Jegar-sahadutha)", "Gen 47:21 (SP/LXX 'reduced to servants' vs MT 'removed to cities')"],
        },
        "chapterVariantNotes": {4: "Gen 4:8 adopts LXX/SP/Syriac 'Let us go out to the field' omitted in MT.", 31: "Gen 31:47 contains two Aramaic words (Jegar-sahadutha).", 47: "Gen 47:21 follows SP/LXX over MT." },
    },
    {
        "id": "exodus", "order": 2, "name": "Exodus", "abbreviation": "Exod",
        "testament": "OT", "category": "Pentateuch", "chapterCount": 40, "verseCount": 1213,
        "sourcePercentages": ot_sources(99.0, dss=0.3, lxx=0.3, sp=0.3, versions=0.1),
        "witnessCoveragePercentages": ot_coverage(64.2, sp_pct=100.0, dss_desc="18 DSS manuscripts (incl. 4QExod-Lev^f, 4QpaleoExod^m, 7QLXXExod) cover 64.2% of verses."),
        "languages": ot_langs(99.6, greek=0.3, syriac_latin=0.1),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 18,
            "assumptionLevel": "Low",
            "summary": "Strong DSS attestation (4QExod-Lev^f c. 250 BCE; 4QpaleoExod^m). ESV follows MT except for occasional SP/DSS/LXX readings (e.g., Exod 1:5 'seventy-five' note; Exod 12:40 chronological note; Exod 22:5).",
            "keyExamples": ["Exod 1:5 (4QExod^b / LXX '75' vs MT '70')", "Exod 12:40 (SP/LXX 'in Canaan and Egypt')", "Exod 20:2-17 (Nash Papyrus Decalogue)"],
        },
        "chapterVariantNotes": {1: "4QExod^b & LXX read 75 descendants (cf. Acts 7:14) vs MT 70.", 12: "Exod 12:40 SP/LXX expand sojourn to Canaan and Egypt.", 20: "Nash Papyrus (~150 BCE) preserves Decalogue in pre-standard order." },
    },
    {
        "id": "leviticus", "order": 3, "name": "Leviticus", "abbreviation": "Lev",
        "testament": "OT", "category": "Pentateuch", "chapterCount": 27, "verseCount": 859,
        "sourcePercentages": ot_sources(99.4, dss=0.2, lxx=0.2, sp=0.1, versions=0.1),
        "witnessCoveragePercentages": ot_coverage(54.5, sp_pct=100.0, dss_desc="17 DSS manuscripts (incl. 4QExod-Lev^f, 11QpaleoLev^a, 4QLXXLev^a/b) preserve 54.5% of verses."),
        "languages": ot_langs(99.7, greek=0.2, syriac_latin=0.1),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 11,
            "assumptionLevel": "Low",
            "summary": "Leviticus displays exceptional textual stability across Qumran Paleo-Hebrew scrolls, the En-Gedi scroll, and MT. ESV makes only minor versional/DSS adjustments.",
            "keyExamples": ["Lev 14:42 (SP/LXX plural verb nuance)", "Lev 26:2-16 (4QLXXLev^a early Greek witness)"],
        },
        "chapterVariantNotes": {1: "4QExod-Lev^f (~250 BCE) is among the oldest biblical DSS fragments.", 26: "4QLXXLev^a (~100 BCE) preserves Old Greek text of Lev 26." },
    },
    {
        "id": "numbers", "order": 4, "name": "Numbers", "abbreviation": "Num",
        "testament": "OT", "category": "Pentateuch", "chapterCount": 36, "verseCount": 1288,
        "sourcePercentages": ot_sources(98.9, dss=0.3, lxx=0.3, sp=0.3, versions=0.1, conj=0.1),
        "witnessCoveragePercentages": ot_coverage(37.2, sp_pct=100.0, dss_desc="12 DSS manuscripts (incl. 4QNum^b, 4QLev-Num^a, 4QLXXNum) preserve 37.2% of verses; Ketef Hinnom preserves Num 6:24-26 (~600 BCE)."),
        "languages": ot_langs(99.6, greek=0.3, syriac_latin=0.1),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 20,
            "assumptionLevel": "Low",
            "summary": "Numbers 6:24–26 is attested on the ~600 BCE Ketef Hinnom silver amulets—the oldest extant biblical text. 4QNum^b shows pre-Samaritan expansionist parallels while ESV adheres closely to MT.",
            "keyExamples": ["Num 6:24-26 (Ketef Hinnom silver scroll ~600 BCE)", "Num 21:30 (SP/LXX 'fire' vs MT 'laid waste')", "Num 24:17 (textual notes on Balaam oracle)"],
        },
        "chapterVariantNotes": {6: "Ketef Hinnom silver amulets (~600 BCE) preserve the Priestly Blessing (Num 6:24-26).", 21: "Num 21:30 ESV notes SP/LXX variant." },
    },
    {
        "id": "deuteronomy", "order": 5, "name": "Deuteronomy", "abbreviation": "Deut",
        "testament": "OT", "category": "Pentateuch", "chapterCount": 34, "verseCount": 959,
        "sourcePercentages": ot_sources(98.6, dss=0.6, lxx=0.4, sp=0.3, versions=0.1),
        "witnessCoveragePercentages": ot_coverage(64.8, sp_pct=100.0, dss_desc="33 DSS manuscripts (second highest count after Psalms) cover 64.8% of verses."),
        "languages": ot_langs(99.5, greek=0.4, syriac_latin=0.1),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 22,
            "assumptionLevel": "Moderate",
            "summary": "Heavily attested at Qumran (33 MSS) and in pre-Christian LXX papyri (P.Rylands 458, P.Fouad 266). ESV famously adopts 4QDeut^j / LXX in Deut 32:8 ('sons of God') and 4QDeut^q / LXX in Deut 32:43.",
            "keyExamples": ["Deut 32:8 (4QDeut^j / LXX 'sons of God' vs MT 'sons of Israel')", "Deut 32:43 (4QDeut^q / LXX expanded Song of Moses)", "Deut 5-6 (Nash Papyrus Shema & Decalogue)"],
        },
        "chapterVariantNotes": {5: "Nash Papyrus (~150 BCE) & 4QDeut^n preserve Decalogue.", 32: "Deut 32:8 & 32:43 ESV adopts 4QDeut^j/4QDeut^q/LXX readings over MT." },
    },

    # ==================== HISTORICAL BOOKS (6-17) ====================
    {
        "id": "joshua", "order": 6, "name": "Joshua", "abbreviation": "Josh",
        "testament": "OT", "category": "Historical", "chapterCount": 24, "verseCount": 658,
        "sourcePercentages": ot_sources(98.5, dss=0.3, lxx=0.9, versions=0.2, conj=0.1),
        "witnessCoveragePercentages": ot_coverage(9.1, dss_desc="3 DSS manuscripts (4QJosh^a, 4QJosh^b, XJosh) preserve 9.1% of verses."),
        "languages": ot_langs(99.0, greek=0.9, syriac_latin=0.1),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 19,
            "assumptionLevel": "Moderate",
            "summary": "LXX Joshua is ~5% shorter than MT and 4QJosh^a relocates the altar at Mount Ebal (Josh 8:30-35) before ch. 5/9. ESV follows MT structure with select LXX/DSS corrections in city lists (e.g. Josh 21:36-37).",
            "keyExamples": ["Josh 8:30-35 (4QJosh^a places altar pericope earlier)", "Josh 21:36-37 (two Levitical cities verses bracketed/noted from LXX & medieval Hebrew MSS)"],
        },
        "chapterVariantNotes": {8: "4QJosh^a (~150 BCE) locates the Mount Ebal altar reading earlier.", 21: "Josh 21:36-37 relies on LXX/some Hebrew MSS absent from BHS Leningrad." },
    },
    {
        "id": "judges", "order": 7, "name": "Judges", "abbreviation": "Judg",
        "testament": "OT", "category": "Historical", "chapterCount": 21, "verseCount": 618,
        "sourcePercentages": ot_sources(98.6, dss=0.2, lxx=0.8, versions=0.2, conj=0.2),
        "witnessCoveragePercentages": ot_coverage(8.3, dss_desc="4 DSS manuscripts (1QJudg, 4QJudg^a, 4QJudg^b, XJudg) preserve 8.3% of verses."),
        "languages": ot_langs(99.1, greek=0.8, syriac_latin=0.1),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 16,
            "assumptionLevel": "Moderate",
            "summary": "4QJudg^a omits Judg 6:7–10, suggesting an earlier literary edition. ESV follows MT with occasional LXX/Vulgate notes (e.g., Judg 5 Song of Deborah lexical cruxes, Judg 16:13-14).",
            "keyExamples": ["Judg 6:7-10 (absent in 4QJudg^a)", "Judg 16:13-14 (LXX restores omitted weaving loom lines)"],
        },
        "chapterVariantNotes": {6: "4QJudg^a lacks Judg 6:7-10 prophetic speech.", 16: "Judg 16:13-14 LXX preserves fuller text lost by homoioteleuton in MT." },
    },
    {
        "id": "ruth", "order": 8, "name": "Ruth", "abbreviation": "Ruth",
        "testament": "OT", "category": "Historical", "chapterCount": 4, "verseCount": 85,
        "sourcePercentages": ot_sources(99.2, dss=0.0, lxx=0.5, versions=0.3),
        "witnessCoveragePercentages": ot_coverage(47.1, dss_desc="4 DSS manuscripts (2QRuth^a/b, 4QRuth^a/b) preserve 40 of 85 verses across all 4 chapters."),
        "languages": ot_langs(99.3, greek=0.5, syriac_latin=0.2),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 4,
            "assumptionLevel": "Low",
            "summary": "Ruth is very well preserved across MT, LXX, and Qumran. ESV follows MT closely with minor Kethib/Qere and versional notes (e.g., Ruth 4:5).",
            "keyExamples": ["Ruth 4:5 (Kethib/Qere 'I acquire' vs 'you acquire')"],
        },
        "chapterVariantNotes": {4: "Ruth 4:5 involves classic Hebrew Kethib/Qere textual decision." },
    },
    {
        "id": "1-samuel", "order": 9, "name": "1 Samuel", "abbreviation": "1 Sam",
        "testament": "OT", "category": "Historical", "chapterCount": 31, "verseCount": 810,
        "sourcePercentages": ot_sources(93.8, dss=2.2, lxx=3.0, versions=0.5, conj=0.5, notes={
            "mt": "Primary base, though 1 Samuel MT has suffered the most extensive scribal haplography in the OT.",
            "dss": "4QSam^a and 4QSam^b preserve an older, fuller Hebrew Vorlage aligning closely with LXX.",
            "lxx": "Septuagint frequently restores accidentally omitted lines in 1 Samuel (e.g., 1 Sam 10:1, 14:41).",
            "conj": "Rare textual reconstructions for damaged passages like Saul's regnal formula in 1 Sam 13:1.",
        }),
        "witnessCoveragePercentages": ot_coverage(38.9, dss_desc="4 DSS manuscripts (4QSam^a, 4QSam^b c. 250 BCE, 4QSam^c, 1QSam) preserve 315 of 810 verses."),
        "languages": ot_langs(96.5, greek=3.0, syriac_latin=0.5),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 68,
            "assumptionLevel": "Notable",
            "summary": "1 Samuel has the highest rate of non-MT adoptions in the ESV Old Testament. MT suffered significant copyist omissions (haplography) that 4QSam^a (c. 100–50 BCE) and the LXX help restore, alongside famous cruxes like 1 Sam 13:1 and Goliath's height (17:4).",
            "keyExamples": ["1 Sam 13:1 (lacuna in Saul's age & reign length)", "1 Sam 10:27/11:1 (4QSam^a Nahash paragraph in ESV footnote)", "1 Sam 14:41 (LXX/Vg Urim & Thummim restoration)", "1 Sam 17:4 (MT 6 cubits vs 4QSam^a/LXX 4 cubits)"],
        },
        "chapterVariantNotes": {
            10: "4QSam^a preserves missing paragraph before 11:1 (Nahash gouging eyes).",
            13: "1 Sam 13:1 is a famous Hebrew numerical lacuna requiring editorial reconstruction.",
            14: "1 Sam 14:41 ESV adopts Vulgate/LXX restoration for lost Hebrew clause.",
            17: "1 Sam 17:4 notes 4QSam^a/LXX 'four cubits and a span' vs MT 'six cubits'.",
        },
    },
    {
        "id": "2-samuel", "order": 10, "name": "2 Samuel", "abbreviation": "2 Sam",
        "testament": "OT", "category": "Historical", "chapterCount": 24, "verseCount": 695,
        "sourcePercentages": ot_sources(94.6, dss=1.8, lxx=2.6, versions=0.5, conj=0.5),
        "witnessCoveragePercentages": ot_coverage(54.4, dss_desc="3 DSS manuscripts (4QSam^a, 4QSam^c, 1QSam) preserve 378 of 695 verses (54.4%)."),
        "languages": ot_langs(96.9, greek=2.6, syriac_latin=0.5),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 52,
            "assumptionLevel": "Notable",
            "summary": "Like 1 Samuel, 2 Samuel frequently relies on 4QSam^a and LXX to heal MT scribal corruptions (e.g., 2 Sam 4:6, 13:21, 21:19, 24:13, and Psalm 18 parallel in 2 Sam 22).",
            "keyExamples": ["2 Sam 13:21 (4QSam^a/LXX 'he would not punish Amnon')", "2 Sam 24:13 (4QSam^a/LXX 'three years' vs MT 'seven years')", "2 Sam 21:19 (Elhanan / 'brother of' Goliath from 1 Chr 20:5)"],
        },
        "chapterVariantNotes": {13: "4QSam^a & LXX restore omitted clause on David sparing Amnon (13:21).", 24: "4QSam^a & LXX read 'three years of famine' matching 1 Chr 21:12." },
    },
    {
        "id": "1-kings", "order": 11, "name": "1 Kings", "abbreviation": "1 Kgs",
        "testament": "OT", "category": "Historical", "chapterCount": 22, "verseCount": 816,
        "sourcePercentages": ot_sources(98.4, dss=0.1, lxx=1.0, versions=0.3, conj=0.2),
        "witnessCoveragePercentages": ot_coverage(6.7, dss_desc="3 DSS manuscripts (4QKgs, 5QKgs, 6QpapKgs) preserve 55 of 817 verses (6.7%)."),
        "languages": ot_langs(98.8, greek=1.0, syriac_latin=0.2),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 26,
            "assumptionLevel": "Moderate",
            "summary": "ESV follows MT for Temple architecture & royal annals, adopting occasional LXX/Syriac clarifications (e.g., 1 Kgs 8:12-13 Solomon's temple dedication, 1 Kgs 20:38, 22:38).",
            "keyExamples": ["1 Kgs 8:12-13 (LXX preserves fuller poetic couplet)", "1 Kgs 10:15 / 14:25 (minor LXX/versional notes)"],
        },
        "chapterVariantNotes": {8: "4QKgs preserves 1 Kgs 7–8; LXX adds poetic line in 8:12-13." },
    },
    {
        "id": "2-kings", "order": 12, "name": "2 Kings", "abbreviation": "2 Kgs",
        "testament": "OT", "category": "Historical", "chapterCount": 25, "verseCount": 719,
        "sourcePercentages": ot_sources(98.6, dss=0.0, lxx=0.9, versions=0.3, conj=0.2),
        "witnessCoveragePercentages": ot_coverage(2.1, dss_desc="Only 6QpapKgs preserves 15 verses (2.1%) of 2 Kings (chs. 5–10)."),
        "languages": ot_langs(98.9, greek=0.9, syriac_latin=0.2),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 21,
            "assumptionLevel": "Low",
            "summary": "Very sparse DSS preservation (6QpapKgs chs 5–10). ESV follows MT with select LXX/Lucianic/Vulgate notes in royal chronologies.",
            "keyExamples": ["2 Kgs 11:12 (LXX/parallel clarifying 'testimony' / 'armlets')", "2 Kgs 24:18–25:30 (parallels Jer 52)"],
        },
        "chapterVariantNotes": {6: "6QpapKgs (~100 BCE) preserves portions of Elisha narratives (chs. 5–10)." },
    },
    {
        "id": "1-chronicles", "order": 13, "name": "1 Chronicles", "abbreviation": "1 Chr",
        "testament": "OT", "category": "Historical", "chapterCount": 29, "verseCount": 942,
        "sourcePercentages": ot_sources(98.5, dss=0.0, lxx=1.0, versions=0.3, conj=0.2),
        "witnessCoveragePercentages": ot_coverage(0.0, dss_desc="0% — No confirmed fragments of 1 Chronicles survive among the Dead Sea Scrolls."),
        "languages": ot_langs(98.8, greek=1.0, syriac_latin=0.2),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 24,
            "assumptionLevel": "Moderate",
            "summary": "No DSS fragments of 1 Chronicles survive. Genealogies in chs. 1–9 show minor orthographic/LXX/parallel-text differences (e.g., 1 Chr 1:7 Rodanim vs Dodanim).",
            "keyExamples": ["1 Chr 1:7 (Some Heb MSS / LXX / SP 'Rodanim' vs MT 'Dodanim')", "1 Chr 11:11 (number of slain vs 2 Sam 23:8)"],
        },
        "chapterVariantNotes": {1: "1 Chr 1:7 ESV adopts 'Rodanim' from Samaritan/LXX/Heb MSS." },
    },
    {
        "id": "2-chronicles", "order": 14, "name": "2 Chronicles", "abbreviation": "2 Chr",
        "testament": "OT", "category": "Historical", "chapterCount": 36, "verseCount": 822,
        "sourcePercentages": ot_sources(98.7, dss=0.0, lxx=0.8, versions=0.3, conj=0.2),
        "witnessCoveragePercentages": ot_coverage(0.5, dss_desc="Only 4Q118 (4QChr) preserves 4 verses (2 Chr 28:27–29:3; ~0.5% of book)."),
        "languages": ot_langs(99.0, greek=0.8, syriac_latin=0.2),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 18,
            "assumptionLevel": "Low",
            "summary": "DSS witness is limited to a single tiny fragment (4Q118 covering 2 Chr 28:27–29:3). ESV follows MT with occasional LXX/Syriac notes on royal numbers (e.g., 2 Chr 22:2 'twenty-two' vs 'forty-two').",
            "keyExamples": ["2 Chr 22:2 (Ahaziah's age: MT '42' vs LXX/Syr/2 Kgs '22' in footnote)", "2 Chr 36:9 (Jehoiachin's age 'eight' vs 'eighteen')"],
        },
        "chapterVariantNotes": {28: "4Q118 (4QChr, ~38 BCE) preserves 2 Chr 28:27–29:3.", 29: "4Q118 preserves 2 Chr 29:1–3." },
    },
    {
        "id": "ezra", "order": 15, "name": "Ezra", "abbreviation": "Ezra",
        "testament": "OT", "category": "Historical", "chapterCount": 10, "verseCount": 280,
        "sourcePercentages": ot_sources(98.8, dss=0.1, lxx=0.7, versions=0.2, conj=0.2),
        "witnessCoveragePercentages": ot_coverage(5.4, dss_desc="1 DSS manuscript (4Q117 / 4QEzra) preserves 15 verses in Ezra 4–6 (5.4%)."),
        "languages": ot_langs(75.3, aramaic=24.0, greek=0.6, syriac_latin=0.1, aramaic_note="Ezra 4:8–6:18 and 7:12–26 (67 of 280 verses = 23.9%) are composed in Imperial/Biblical Aramaic."),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 12,
            "assumptionLevel": "Low",
            "summary": "Bilingual Hebrew (~75%) and Imperial Aramaic (~24%, preserving Persian-era official correspondence). 4Q117 confirms pre-Christian transmission of both Hebrew (ch. 4) and Aramaic (chs. 5–6).",
            "keyExamples": ["Ezra 4:8–6:18 (Imperial Aramaic correspondence)", "Ezra 7:12–26 (Artaxerxes' Aramaic decree)", "Ezra 2:1–70 (returnee list compared with Neh 7)"],
        },
        "chapterVariantNotes": {4: "Ezra 4:8 transitions from Hebrew to Imperial Aramaic; 4Q117 preserves vv. 2–6, 9–11.", 5: "Composed in Biblical Aramaic; attested in 4Q117.", 6: "Composed in Biblical Aramaic; attested in 4Q117.", 7: "Ezra 7:12–26 is written in Biblical Aramaic." },
    },
    {
        "id": "nehemiah", "order": 16, "name": "Nehemiah", "abbreviation": "Neh",
        "testament": "OT", "category": "Historical", "chapterCount": 13, "verseCount": 406,
        "sourcePercentages": ot_sources(99.0, dss=0.0, lxx=0.6, versions=0.2, conj=0.2),
        "witnessCoveragePercentages": ot_coverage(0.0, dss_desc="0% — No confirmed fragments of Nehemiah survive among the Dead Sea Scrolls."),
        "languages": ot_langs(99.3, greek=0.6, syriac_latin=0.1),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 11,
            "assumptionLevel": "Low",
            "summary": "Absent from surviving Qumran fragments (though Ezra–Nehemiah formed one book in Jewish tradition). ESV relies on MT with minor LXX/Vulgate notes (e.g., Neh 3:15, 7:68).",
            "keyExamples": ["Neh 7:68 (textual note on omitted/bracketed verse numbering)"],
        },
        "chapterVariantNotes": {},
    },
    {
        "id": "esther", "order": 17, "name": "Esther", "abbreviation": "Esth",
        "testament": "OT", "category": "Historical", "chapterCount": 10, "verseCount": 167,
        "sourcePercentages": ot_sources(99.5, dss=0.0, lxx=0.4, versions=0.1),
        "witnessCoveragePercentages": ot_coverage(0.0, dss_desc="0% — Esther is the only major OT book (with Nehemiah & 1 Chr) with zero confirmed DSS manuscripts."),
        "languages": ot_langs(99.5, greek=0.4, syriac_latin=0.1),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 5,
            "assumptionLevel": "Low",
            "summary": "Esther has 0% DSS representation, making Chester Beatty IX–X (Rahlfs 967, ~200 CE, LXX) and the 4th c. Greek uncials our oldest witnesses, though the ESV strictly translates the shorter Hebrew Masoretic text (omitting the Greek Additions to Esther).",
            "keyExamples": ["0% DSS attestation (no Qumran scroll found)", "Esth 9:29 (minor Hebrew/LXX note; ESV excludes the six Greek Additions)"],
        },
        "chapterVariantNotes": {1: "Esther has no DSS fragments; Chester Beatty 967 (~200 CE) is oldest witness (LXX)."},
    },

    # ==================== WISDOM & POETRY (18-22) ====================
    {
        "id": "job", "order": 18, "name": "Job", "abbreviation": "Job",
        "testament": "OT", "category": "Wisdom & Poetry", "chapterCount": 42, "verseCount": 1070,
        "sourcePercentages": ot_sources(96.5, dss=0.2, lxx=1.8, versions=0.8, conj=0.7, notes={
            "conj": "Job contains rare archaic Hebrew poetry where ESV occasionally adopts vowel repointing or emendation."
        }),
        "witnessCoveragePercentages": ot_coverage(5.8, dss_desc="4 Hebrew DSS MSS (4QJob^a/b, 4QpaleoJob^c, 2QJob) + Aramaic Targum 11QtgJob preserve 5.8% of verses."),
        "languages": ot_langs(97.4, greek=1.8, syriac_latin=0.8),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 45,
            "assumptionLevel": "Notable",
            "summary": "Job's archaic poetic Hebrew contains numerous hapax legomena and syntactic difficulties. Old Greek Job is ~1/6 shorter than MT; ESV adheres to MT where possible while noting/adopting LXX, Syriac, Vulgate, and rare repointings.",
            "keyExamples": ["Job 13:15 ('Though he slay me, I will hope in him' — Qere vs Kethib)", "Job 19:25-27 (famous textual/lexical crux)", "Job 36:33 (obscure Hebrew poetry)"],
        },
        "chapterVariantNotes": {13: "4QpaleoJob^c (~200 BCE) preserves chs. 13–14; 13:15 Kethib/Qere crux.", 42: "11QtgJob (Aramaic Targum of Job) preserves chs. 17–42." },
    },
    {
        "id": "psalms", "order": 19, "name": "Psalms", "abbreviation": "Ps",
        "testament": "OT", "category": "Wisdom & Poetry", "chapterCount": 150, "verseCount": 2461,
        "sourcePercentages": ot_sources(98.3, dss=0.5, lxx=0.7, versions=0.4, conj=0.1),
        "witnessCoveragePercentages": ot_coverage(48.5, dss_desc="41 DSS manuscripts (more than any other book, incl. 11QPs^a, 4QPs^a-x) preserve 1,221 verses (~48.5%)."),
        "languages": ot_langs(98.9, greek=0.7, syriac_latin=0.4),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 58,
            "assumptionLevel": "Moderate",
            "summary": "Psalms is the most copied book at Qumran (41 MSS). ESV mostly follows MT while adopting pivotal Qumran/LXX restorations in Ps 22:16 ('pierced' vs MT 'like a lion'), Ps 145:13b (missing nun acrostic line), and Ps 110:3.",
            "keyExamples": ["Ps 22:16 (5/6HevPs & LXX 'pierced' vs MT 'like a lion')", "Ps 145:13b (11QPs^a & LXX restore missing nun acrostic verse!)", "Ps 42:5 / 43:5 (LXX/Heb MSS refrains)"],
        },
        "chapterVariantNotes": {
            22: "Ps 22:16 ('pierced my hands and feet') relies on Nahal Hever 5/6HevPs & LXX against MT 'like a lion'.",
            145: "Ps 145:13b missing nun acrostic line restored in ESV from 11QPs^a, LXX, and Syriac.",
        },
    },
    {
        "id": "proverbs", "order": 20, "name": "Proverbs", "abbreviation": "Prov",
        "testament": "OT", "category": "Wisdom & Poetry", "chapterCount": 31, "verseCount": 915,
        "sourcePercentages": ot_sources(97.8, dss=0.0, lxx=1.2, versions=0.5, conj=0.5),
        "witnessCoveragePercentages": ot_coverage(5.0, dss_desc="2 DSS manuscripts (4QProv^a, 4QProv^b) preserve 46 verses (5.0%)."),
        "languages": ot_langs(98.3, greek=1.2, syriac_latin=0.5),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 31,
            "assumptionLevel": "Moderate",
            "summary": "LXX Proverbs rearranges chs. 24–31 and includes variant couplets. ESV follows MT order and base text, occasionally adopting LXX/Syriac/repointing solutions for obscure wisdom lines.",
            "keyExamples": ["Prov 14:32 (LXX/Syr 'in his integrity' vs MT 'in his death')", "Prov 26:23 ('like the glaze' repointing from Ugaritic/LXX)"],
        },
        "chapterVariantNotes": {14: "Prov 14:32 ESV notes LXX/Syriac variant.", 26: "Prov 26:23 involves famous vocalic repointing ('glaze' / 'silver dross')." },
    },
    {
        "id": "ecclesiastes", "order": 21, "name": "Ecclesiastes", "abbreviation": "Eccl",
        "testament": "OT", "category": "Wisdom & Poetry", "chapterCount": 12, "verseCount": 222,
        "sourcePercentages": ot_sources(99.0, dss=0.1, lxx=0.5, versions=0.3, conj=0.1),
        "witnessCoveragePercentages": ot_coverage(17.6, dss_desc="2 DSS manuscripts (4QQoh^a c. 175-150 BCE, 4QQoh^b) preserve 39 of 222 verses (17.6%)."),
        "languages": ot_langs(99.2, greek=0.5, syriac_latin=0.3),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 8,
            "assumptionLevel": "Low",
            "summary": "4QQoh^a (c. 175–150 BCE) shows Ecclesiastes circulated early in almost its Masoretic form. ESV retains MT with minimal versional notes.",
            "keyExamples": ["Eccl 3:21 (LXX/Syr interrogative vs MT)", "Eccl 12:1 ('Creator' plural of majesty)"],
        },
        "chapterVariantNotes": {5: "4QQoh^a (~162 BCE) preserves Eccl 5–7."},
    },
    {
        "id": "song-of-solomon", "order": 22, "name": "Song of Solomon", "abbreviation": "Song",
        "testament": "OT", "category": "Wisdom & Poetry", "chapterCount": 8, "verseCount": 117,
        "sourcePercentages": ot_sources(98.6, dss=0.1, lxx=0.7, versions=0.3, conj=0.3),
        "witnessCoveragePercentages": ot_coverage(42.7, dss_desc="4 DSS manuscripts (4QCant^a-c, 6QCant) preserve 50 of 117 verses (42.7%)."),
        "languages": ot_langs(99.0, greek=0.7, syriac_latin=0.3),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 7,
            "assumptionLevel": "Low",
            "summary": "4QCant^a and 4QCant^b reflect abbreviated liturgical/selected editions at Qumran, while ESV follows full MT with minor lexical/versional notes.",
            "keyExamples": ["Song 4:1-16 (preserved in 4QCant^a/b)", "Song 7:9 (LXX/Syr 'lips and teeth')"],
        },
        "chapterVariantNotes": {2: "4QCant^b preserves Song 2:9–17 in abbreviated edition."},
    },

    # ==================== MAJOR PROPHETS (23-27) ====================
    {
        "id": "isaiah", "order": 23, "name": "Isaiah", "abbreviation": "Isa",
        "testament": "OT", "category": "Major Prophets", "chapterCount": 66, "verseCount": 1292,
        "sourcePercentages": ot_sources(98.3, dss=1.1, lxx=0.4, versions=0.2, notes={
            "dss": "Over a dozen explicit ESV adoptions from 1QIsa^a (e.g., Isa 21:8, 45:2, 49:24, 53:11, 60:19)."
        }),
        "witnessCoveragePercentages": ot_coverage(99.2, dss_desc="22 DSS manuscripts including the nearly intact Great Isaiah Scroll (1QIsa^a, ~125 BCE) cover virtually all 66 chapters."),
        "languages": ot_langs(99.4, greek=0.4, syriac_latin=0.2),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 42,
            "assumptionLevel": "Moderate",
            "summary": "1QIsa^a (~125 BCE) is the oldest complete copy of any biblical book. ESV uses MT (1QIsa^b confirms proto-MT stability) while famously adopting ~14–15 superior 1QIsa^a/LXX readings such as Isa 53:11 ('shall see light') and Isa 21:8 ('lookout' vs MT 'lion').",
            "keyExamples": ["Isa 7:14 (almah / LXX parthenos 'virgin')", "Isa 21:8 (1QIsa^a 'lookout' vs MT 'lion')", "Isa 45:2 (1QIsa^a 'mountains' vs MT 'swelling places')", "Isa 53:11 (1QIsa^a/LXX 'out of the anguish of his soul he shall see light')"],
        },
        "chapterVariantNotes": {
            7: "Isa 7:14 (1QIsa^a confirms Hebrew ha-almah; ESV renders 'virgin' aligning with LXX/Matt 1:23).",
            21: "Isa 21:8 ESV adopts 1QIsa^a 'he who saw' / 'lookout' instead of MT 'lion'.",
            53: "Isa 53:11 ESV adopts 'light' from 1QIsa^a, 1QIsa^b, 4QIsa^d, and LXX.",
        },
    },
    {
        "id": "jeremiah", "order": 24, "name": "Jeremiah", "abbreviation": "Jer",
        "testament": "OT", "category": "Major Prophets", "chapterCount": 52, "verseCount": 1364,
        "sourcePercentages": ot_sources(98.5, dss=0.2, lxx=0.9, versions=0.2, conj=0.2),
        "witnessCoveragePercentages": ot_coverage(12.0, dss_desc="6 DSS manuscripts (4QJer^a-e, 2QJer); remarkably 4QJer^b & 4QJer^d witness the shorter Hebrew Vorlage behind the LXX!"),
        "languages": ot_langs(98.8, aramaic=0.1, greek=0.9, syriac_latin=0.2, aramaic_note="Jeremiah 10:11 is written entirely in Biblical Aramaic (~0.07% of the book)."),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 38,
            "assumptionLevel": "Moderate",
            "summary": "Jeremiah exists in two ancient Hebrew editions: the longer MT (backed by 4QJer^a, 4QJer^c) and a ~1/7 shorter text underlying LXX (backed by 4QJer^b, 4QJer^d). ESV translates the longer MT edition while noting key LXX differences and preserving Jer 10:11's Aramaic polemic.",
            "keyExamples": ["Jer 10:11 (single Aramaic verse embedded in Hebrew prophecy)", "Jer 27–29 & 33:14-26 (MT longer edition vs shorter LXX/4QJer^b)", "Jer 52:31 (2 Kgs parallel)"],
        },
        "chapterVariantNotes": {
            10: "Jer 10:11 is in Biblical Aramaic; 4QJer^b (~175 BCE) omits vv. 6–8, 10 matching LXX.",
            33: "Jer 33:14–26 is absent in LXX (the longest omission in Greek Jeremiah).",
        },
    },
    {
        "id": "lamentations", "order": 25, "name": "Lamentations", "abbreviation": "Lam",
        "testament": "OT", "category": "Major Prophets", "chapterCount": 5, "verseCount": 154,
        "sourcePercentages": ot_sources(98.7, dss=0.3, lxx=0.6, versions=0.2, conj=0.2),
        "witnessCoveragePercentages": ot_coverage(22.0, dss_desc="4 DSS manuscripts (3Q3, 4Q111/4QLam, 5Q6, 5Q7) preserve ~22% of verses."),
        "languages": ot_langs(99.2, greek=0.6, syriac_latin=0.2),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 7,
            "assumptionLevel": "Low",
            "summary": "4Q111 (4QLam) shows notable poetic variants in ch. 1 (reversing ayin-pe acrostic order). ESV follows MT with minor versional notes.",
            "keyExamples": ["Lam 1:16-17 (4QLam preserves pe-ayin acrostic order)", "Lam 5:21 (Kethib/Qere)"],
        },
        "chapterVariantNotes": {1: "4Q111 (4QLam) preserves ch. 1 variants and acrostic variation."},
    },
    {
        "id": "ezekiel", "order": 26, "name": "Ezekiel", "abbreviation": "Ezek",
        "testament": "OT", "category": "Major Prophets", "chapterCount": 48, "verseCount": 1273,
        "sourcePercentages": ot_sources(97.1, dss=0.1, lxx=1.8, versions=0.6, conj=0.4),
        "witnessCoveragePercentages": ot_coverage(8.0, dss_desc="6 DSS manuscripts (1QEzek, 3QEzek, 4QEzek^a-c, 11QEzek) + MasEzek preserve ~8% of verses."),
        "languages": ot_langs(97.6, greek=1.8, syriac_latin=0.6),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 44,
            "assumptionLevel": "Notable",
            "summary": "Ezekiel MT contains some of the most challenging Hebrew syntax in the Prophets; LXX (and early Chester Beatty 967, which omits 36:23b–38 and reorders ch. 37) is ~4–5% shorter. ESV frequently consults LXX/Syriac/Vulgate for clarity.",
            "keyExamples": ["Ezek 1:1-28 (merkabah vision textual difficulties)", "Ezek 36:23b-38 (omitted in Papyrus 967)", "Ezek 40–48 (temple measurement notes from LXX)"],
        },
        "chapterVariantNotes": {36: "Chester Beatty IX–X (967, ~200 CE) omits Ezek 36:23b–38.", 37: "967 places ch. 37 after chs. 38–39." },
    },
    {
        "id": "daniel", "order": 27, "name": "Daniel", "abbreviation": "Dan",
        "testament": "OT", "category": "Major Prophets", "chapterCount": 12, "verseCount": 357,
        "sourcePercentages": ot_sources(98.9, dss=0.2, lxx=0.6, versions=0.2, conj=0.1),
        "witnessCoveragePercentages": ot_coverage(35.0, dss_desc="8 DSS manuscripts (1QDan^a/b, 4QDan^a-e, 6QpapDan) preserve 11 of 12 chapters (~35% of verses)."),
        "languages": ot_langs(47.3, aramaic=52.0, greek=0.6, syriac_latin=0.1, aramaic_note="Daniel 2:4b–7:28 (~52% of text) is written in Biblical Aramaic; chs. 1 & 8–12 are in Hebrew."),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 16,
            "assumptionLevel": "Low",
            "summary": "Bilingual Hebrew & Aramaic (Dan 2:4b–7:28). 4QDan^a-c (with 4QDan^c recently radiocarbon-dated to 2nd c. BCE) confirm the exact Hebrew-to-Aramaic transitions. ESV excludes the Greek Additions to Daniel (Prayer of Azariah, Susanna, Bel).",
            "keyExamples": ["Dan 2:4b (exact switch from Hebrew to Biblical Aramaic attested in 1QDan^a/4QDan^a)", "Dan 7:13 (Aramaic 'one like a son of man')", "Dan 9:24-27 (textual notes on seventy weeks)"],
        },
        "chapterVariantNotes": {
            2: "Dan 2:4b switches from Hebrew to Biblical Aramaic (attested in 4QDan^a).",
            7: "Dan 7:13 ('one like a son of man') is in Biblical Aramaic; 967 reorders chs. 7–8 before 5–6.",
        },
    },

    # ==================== MINOR PROPHETS (28-39) ====================
    {
        "id": "hosea", "order": 28, "name": "Hosea", "abbreviation": "Hos",
        "testament": "OT", "category": "Minor Prophets", "chapterCount": 14, "verseCount": 197,
        "sourcePercentages": ot_sources(96.2, dss=0.5, lxx=2.0, versions=0.8, conj=0.5),
        "witnessCoveragePercentages": ot_coverage(35.0, dss_desc="4QXII^c, 4QXII^d, 4QXII^g, and MurXII preserve ~35% of Hosea."),
        "languages": ot_langs(97.2, greek=2.0, syriac_latin=0.8),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 22,
            "assumptionLevel": "Notable",
            "summary": "Hosea's Northern Israelite Hebrew has suffered substantial medieval copying wear; ESV relies heavily on LXX, Syriac, DSS, and careful repointing in difficult poetic passages (e.g., Hos 6:5, 13:14).",
            "keyExamples": ["Hos 6:5 (LXX/Syr 'my judgment goes forth as light')", "Hos 13:14 (LXX 'Where are your plagues, O Death?' cited in 1 Cor 15:55)"],
        },
        "chapterVariantNotes": {6: "Hos 6:5 ESV adopts LXX/Syriac word division.", 13: "Hos 13:14 involves LXX/MT contrast echoed in 1 Cor 15:55." },
    },
    {
        "id": "joel", "order": 29, "name": "Joel", "abbreviation": "Joel",
        "testament": "OT", "category": "Minor Prophets", "chapterCount": 3, "verseCount": 73,
        "sourcePercentages": ot_sources(99.0, dss=0.1, lxx=0.5, versions=0.2, conj=0.2),
        "witnessCoveragePercentages": ot_coverage(45.0, dss_desc="4QXII^c, 4QXII^g, and MurXII preserve portions of all 3 chapters (~45%)."),
        "languages": ot_langs(99.3, greek=0.5, syriac_latin=0.2),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 4,
            "assumptionLevel": "Low",
            "summary": "Well-preserved in MT and Qumran Minor Prophets scrolls; note chapter numbering difference (MT ch. 3–4 = English ch. 2:28–3:21).",
            "keyExamples": ["Joel 2:28–3:21 (chapter versification differs from Hebrew MT 3:1–4:21)"],
        },
        "chapterVariantNotes": {2: "4QXII^c (~75 BCE) preserves Joel 1–2 & 3 (Heb 4)."},
    },
    {
        "id": "amos", "order": 30, "name": "Amos", "abbreviation": "Amos",
        "testament": "OT", "category": "Minor Prophets", "chapterCount": 9, "verseCount": 146,
        "sourcePercentages": ot_sources(98.2, dss=0.2, lxx=1.0, versions=0.3, conj=0.3),
        "witnessCoveragePercentages": ot_coverage(38.0, dss_desc="4QXII^c, 4QXII^g, 5QAmos, and MurXII preserve ~38% of Amos."),
        "languages": ot_langs(98.7, greek=1.0, syriac_latin=0.3),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 10,
            "assumptionLevel": "Low",
            "summary": "Preserved across Cave 4 Twelve Scrolls and Wadi Murabba'at (MurXII). ESV follows MT with occasional LXX/versional adjustments (e.g., Amos 9:12 quoted in Acts 15:17).",
            "keyExamples": ["Amos 9:12 (MT 'remnant of Edom' vs LXX 'remnant of mankind' quoted in Acts 15:17)"],
        },
        "chapterVariantNotes": {9: "Amos 9:12 famously illustrates MT (Edom) vs LXX (Adam/mankind) consonant shift." },
    },
    {
        "id": "obadiah", "order": 31, "name": "Obadiah", "abbreviation": "Obad",
        "testament": "OT", "category": "Minor Prophets", "chapterCount": 1, "verseCount": 21,
        "sourcePercentages": ot_sources(98.8, dss=0.0, lxx=0.8, versions=0.4),
        "witnessCoveragePercentages": ot_coverage(15.0, dss_desc="MurXII (Wadi Murabba'at, ~135 CE) preserves Obad 1–21 fragments (~15%)."),
        "languages": ot_langs(99.0, greek=0.8, syriac_latin=0.2),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 2,
            "assumptionLevel": "Low",
            "summary": "Brief 21-verse prophecy well preserved in MT, MurXII, and LXX.",
            "keyExamples": ["Obad 17 (minor textual note)"],
        },
        "chapterVariantNotes": {},
    },
    {
        "id": "jonah", "order": 32, "name": "Jonah", "abbreviation": "Jonah",
        "testament": "OT", "category": "Minor Prophets", "chapterCount": 4, "verseCount": 48,
        "sourcePercentages": ot_sources(99.2, dss=0.1, lxx=0.5, versions=0.2),
        "witnessCoveragePercentages": ot_coverage(55.0, dss_desc="4QXII^a (~150 BCE), 4QXII^f, 4QXII^g, and MurXII preserve ~55% of Jonah."),
        "languages": ot_langs(99.3, greek=0.5, syriac_latin=0.2),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 3,
            "assumptionLevel": "Low",
            "summary": "Textually stable across 4QXII^a, MurXII, LXX, and MT. ESV notes LXX 'three days' in Jonah 3:4.",
            "keyExamples": ["Jonah 3:4 (MT 'forty days' vs LXX 'three days' noted)"],
        },
        "chapterVariantNotes": {1: "4QXII^a (~150 BCE) & 4QXII^f preserve Jonah 1–3."},
    },
    {
        "id": "micah", "order": 33, "name": "Micah", "abbreviation": "Mic",
        "testament": "OT", "category": "Minor Prophets", "chapterCount": 7, "verseCount": 105,
        "sourcePercentages": ot_sources(97.8, dss=0.2, lxx=1.2, versions=0.4, conj=0.4),
        "witnessCoveragePercentages": ot_coverage(40.0, dss_desc="4QXII^f, 4QXII^g, 1QpMic, 8HevXIIgr, and MurXII preserve ~40% of Micah."),
        "languages": ot_langs(98.4, greek=1.2, syriac_latin=0.4),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 11,
            "assumptionLevel": "Moderate",
            "summary": "Wordplay in Mic 1:10–16 and prophetic messianic texts (Mic 5:2) are well attested in MT, LXX, and MurXII, with occasional versional notes.",
            "keyExamples": ["Mic 1:10-15 (wordplay cruxes)", "Mic 5:2 (Bethlehem Ephrathah quoted in Matt 2:6)"],
        },
        "chapterVariantNotes": {5: "4QXII^f (~50 BCE) preserves Mic 5:1–2."},
    },
    {
        "id": "nahum", "order": 34, "name": "Nahum", "abbreviation": "Nah",
        "testament": "OT", "category": "Minor Prophets", "chapterCount": 3, "verseCount": 47,
        "sourcePercentages": ot_sources(98.0, dss=0.2, lxx=1.1, versions=0.4, conj=0.3),
        "witnessCoveragePercentages": ot_coverage(60.0, dss_desc="4QpNah (Pesher Nahum), 4QXII^g, 8HevXIIgr, and MurXII cover ~60% of Nahum."),
        "languages": ot_langs(98.5, greek=1.1, syriac_latin=0.4),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 6,
            "assumptionLevel": "Low",
            "summary": "Partially broken alphabetic acrostic in Nah 1 prompts minor textual notes; 4QpNah and MurXII attest the text.",
            "keyExamples": ["Nah 1:2-8 (partial Hebrew acrostic)", "Nah 2:7 (minor crux)"],
        },
        "chapterVariantNotes": {},
    },
    {
        "id": "habakkuk", "order": 35, "name": "Habakkuk", "abbreviation": "Hab",
        "testament": "OT", "category": "Minor Prophets", "chapterCount": 3, "verseCount": 56,
        "sourcePercentages": ot_sources(98.1, dss=0.5, lxx=0.8, versions=0.3, conj=0.3),
        "witnessCoveragePercentages": ot_coverage(85.0, dss_desc="1QpHab (Pesher Habakkuk) quotes and interprets nearly all of Hab 1–2 (~85% combined with MurXII & 8HevXIIgr)."),
        "languages": ot_langs(98.9, greek=0.8, syriac_latin=0.3),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 7,
            "assumptionLevel": "Low",
            "summary": "1QpHab (Cave 1, ~50–1 BCE) preserves virtually the entire text of Habakkuk 1–2 verbatim inside a Qumran commentary, confirming proto-MT stability.",
            "keyExamples": ["Hab 1:12 ('we shall not die' — Tiqqun Soferim scribal note)", "Hab 2:4 ('the righteous shall live by his faith')"],
        },
        "chapterVariantNotes": {1: "1QpHab preserves Hab 1–2; Hab 1:12 preserves traditional Tiqqun Soferim scribal correction.", 2: "1QpHab preserves Hab 2:4."},
    },
    {
        "id": "zephaniah", "order": 36, "name": "Zephaniah", "abbreviation": "Zeph",
        "testament": "OT", "category": "Minor Prophets", "chapterCount": 3, "verseCount": 53,
        "sourcePercentages": ot_sources(98.4, dss=0.2, lxx=0.9, versions=0.3, conj=0.2),
        "witnessCoveragePercentages": ot_coverage(45.0, dss_desc="4QXII^b (~150 BCE), 4QXII^c, 4QXII^g, and MurXII preserve ~45% of Zephaniah."),
        "languages": ot_langs(98.8, greek=0.9, syriac_latin=0.3),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 5,
            "assumptionLevel": "Low",
            "summary": "Early Cave 4 witness 4QXII^b (~150 BCE) confirms Zephaniah's text with minor LXX/Syriac notes (e.g., Zeph 3:18).",
            "keyExamples": ["Zeph 3:18 (LXX/Syr 'I will gather those who mourn')"],
        },
        "chapterVariantNotes": {1: "4QXII^b (~150 BCE) preserves Zeph 1–3."},
    },
    {
        "id": "haggai", "order": 37, "name": "Haggai", "abbreviation": "Hag",
        "testament": "OT", "category": "Minor Prophets", "chapterCount": 2, "verseCount": 38,
        "sourcePercentages": ot_sources(99.1, dss=0.1, lxx=0.6, versions=0.2),
        "witnessCoveragePercentages": ot_coverage(35.0, dss_desc="4QXII^b (~150 BCE), 4QXII^e, and MurXII preserve ~35% of Haggai."),
        "languages": ot_langs(99.2, greek=0.6, syriac_latin=0.2),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 3,
            "assumptionLevel": "Low",
            "summary": "Textually stable post-exilic prophecy attested in 4QXII^b/e and MurXII.",
            "keyExamples": ["Hag 2:14 (LXX adds phrase omitted in MT)"],
        },
        "chapterVariantNotes": {},
    },
    {
        "id": "zechariah", "order": 38, "name": "Zechariah", "abbreviation": "Zech",
        "testament": "OT", "category": "Minor Prophets", "chapterCount": 14, "verseCount": 211,
        "sourcePercentages": ot_sources(98.5, dss=0.1, lxx=0.8, versions=0.4, conj=0.2),
        "witnessCoveragePercentages": ot_coverage(45.0, dss_desc="4QXII^a (~150 BCE), 4QXII^e, 4QXII^g, 8HevXIIgr, and MurXII preserve ~45%."),
        "languages": ot_langs(98.8, greek=0.8, syriac_latin=0.4),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 13,
            "assumptionLevel": "Low",
            "summary": "Well attested in Qumran and Nahal Hever Greek scroll (8HevXIIgr); ESV follows MT with minor versional notes (e.g., Zech 12:10 'look on me, on him whom they have pierced').",
            "keyExamples": ["Zech 12:10 (Heb 'on me' vs some Heb MSS 'on him')", "Zech 9:9 (quoted in Matt 21:5)"],
        },
        "chapterVariantNotes": {12: "Zech 12:10 attested in 4QXII^e and MT; quoted in John 19:37."},
    },
    {
        "id": "malachi", "order": 39, "name": "Malachi", "abbreviation": "Mal",
        "testament": "OT", "category": "Minor Prophets", "chapterCount": 4, "verseCount": 55,
        "sourcePercentages": ot_sources(98.9, dss=0.1, lxx=0.6, versions=0.4),
        "witnessCoveragePercentages": ot_coverage(40.0, dss_desc="4QXII^a (~150 BCE) preserves Mal 2:10–3:24 (chs. 2–4 in English)."),
        "languages": ot_langs(99.0, greek=0.6, syriac_latin=0.4),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 4,
            "assumptionLevel": "Low",
            "summary": "Preserved in 4QXII^a (~150 BCE) and MT with minimal variant notes (e.g., Mal 2:15–16 divorce phrasing).",
            "keyExamples": ["Mal 2:16 (DSS 4QXII^a & MT variant on 'hate divorce' vs 'if he hates, send away')"],
        },
        "chapterVariantNotes": {2: "4QXII^a preserves Mal 2:16 textual variant on divorce."},
    },

    # ==================== NEW TESTAMENT: GOSPELS & ACTS (40-44) ====================
    {
        "id": "matthew", "order": 40, "name": "Matthew", "abbreviation": "Matt",
        "testament": "NT", "category": "Gospels", "chapterCount": 28, "verseCount": 1071,
        "sourcePercentages": nt_sources(24.0, 62.0, 12.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(42.0, papyri_desc="24 papyri (incl. P104 2nd c., P64/67 c. 200, P1, P45, P53, P77, P103) cover ~42% of chapters."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 32,
            "assumptionLevel": "Moderate",
            "summary": "NA28/UBS5 primary base. ESV omits or moves to footnotes late Byzantine expansions absent from Sinaiticus/Vaticanus (e.g. Matt 6:13 Lord's Prayer doxology, Matt 17:21, 18:11, 23:14).",
            "keyExamples": ["Matt 6:13 (Doxology 'For yours is the kingdom...' moved to footnote)", "Matt 17:21 (omitted from text, placed in footnote)", "Matt 27:49 (piercing addition in B/א rejected by NA28/ESV)"],
        },
        "chapterVariantNotes": {6: "Matt 6:13 omits the late liturgical doxology from the main text (footnoted).", 17: "Matt 17:21 omitted in earliest Alexandrian MSS (footnoted)."},
    },
    {
        "id": "mark", "order": 41, "name": "Mark", "abbreviation": "Mark",
        "testament": "NT", "category": "Gospels", "chapterCount": 16, "verseCount": 678,
        "sourcePercentages": nt_sources(16.0, 66.0, 14.0, 4.0),
        "witnessCoveragePercentages": nt_coverage(28.0, papyri_desc="Only 4 papyri (P137 Mark 1, P45 chs. 4–9/11–12, P88 ch. 2, P84 chs. 2/6) survive for Mark (~28%)."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 28,
            "assumptionLevel": "Notable",
            "summary": "Mark has the sparsest early papyrus survival among the Gospels. Famous textual questions include Mark 1:1 ('Son of God' omitted in א*), Mark 1:41 ('moved with pity' vs 'indignant'), and Mark 16:9–20 (absent from א and B, bracketed in ESV).",
            "keyExamples": ["Mark 1:1 (P137 lacuna; 'Son of God' absent in א*)", "Mark 16:9-20 (Longer ending absent in א & B; double-bracketed in ESV)"],
        },
        "chapterVariantNotes": {1: "Mark 1:1 textual note on 'Son of God' (א*); P137 (~200 CE) preserves vv. 7–9, 16–18.", 16: "Mark 16:9–20 is absent from Codex Sinaiticus (א) and Codex Vaticanus (B); bracketed in ESV."},
    },
    {
        "id": "luke", "order": 42, "name": "Luke", "abbreviation": "Luke",
        "testament": "NT", "category": "Gospels", "chapterCount": 24, "verseCount": 1151,
        "sourcePercentages": nt_sources(48.0, 40.0, 10.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(75.0, papyri_desc="P75 (c. 200 CE, chs. 3–24), P4 (chs. 1–6), and P45 (chs. 6–14) cover ~75% of Luke."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 31,
            "assumptionLevel": "Moderate",
            "summary": "Exceptional early papyrus foundation via P75 (~200 CE) and P4 (~200 CE), closely matching Codex Vaticanus. Key variants include Luke 2:14 ('peace among those with whom he is pleased'), Luke 22:43–44 (bracketed/noted), and Luke 23:34a.",
            "keyExamples": ["Luke 2:14 (eudokias vs eudokia)", "Luke 22:43-44 (sweat like drops of blood omitted in P75/B/א*)", "Luke 23:34a ('Father, forgive them...' omitted in P75/B/D* but retained in ESV)"],
        },
        "chapterVariantNotes": {22: "Luke 22:43–44 (Gethsemane agony) is absent from P75, Vaticanus (B), and Sinaiticus corrector.", 23: "Luke 23:34a ('Father, forgive them') absent in P75/B/D*."},
    },
    {
        "id": "john", "order": 43, "name": "John", "abbreviation": "John",
        "testament": "NT", "category": "Gospels", "chapterCount": 21, "verseCount": 879,
        "sourcePercentages": nt_sources(62.0, 28.0, 7.0, 3.0),
        "witnessCoveragePercentages": nt_coverage(92.0, papyri_desc="32 papyri (most of any NT book), led by P52 (c. 125 CE), P66 (c. 200 CE), P75 (c. 200 CE), P45, P90 cover ~92% of John."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 34,
            "assumptionLevel": "Notable",
            "summary": "John has the richest and oldest papyrus attestation in the NT (P52 ~125 CE; P66 & P75 c. 200 CE). Major textual variants include John 1:18 ('only God' vs 'only Son'), John 5:3b–4 (angel at pool moved to footnote), and John 7:53–8:11 (Pericope Adulterae, absent in P66/P75/א/B, double-bracketed in ESV).",
            "keyExamples": ["John 1:18 (P66/P75/B/א 'only God' vs later 'only Son')", "John 7:53–8:11 (Pericope Adulterae absent in earliest papyri & uncials)", "John 18:31-33 (P52 oldest extant NT fragment c. 125 CE)"],
        },
        "chapterVariantNotes": {
            1: "John 1:18 ('only God' in P66, P75, א*, B); ESV 2016+ notes variant.",
            7: "John 7:53–8:11 (Pericope Adulterae) is absent from P66, P75, Sinaiticus, Vaticanus, and Alexandrinus.",
            8: "John 8:1–11 bracketed in ESV; earliest Greek witness is Codex Bezae (D, c. 400 CE).",
            18: "John 18:31–33, 37–38 is preserved on P52 (~125 CE), the oldest extant NT fragment.",
        },
    },
    {
        "id": "acts", "order": 44, "name": "Acts", "abbreviation": "Acts",
        "testament": "NT", "category": "Acts", "chapterCount": 28, "verseCount": 1007,
        "sourcePercentages": nt_sources(32.0, 52.0, 14.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(75.0, papyri_desc="17 papyri (incl. P45 chs. 4–17, P48 ch. 23, P127 chs. 10–17, P74 nearly complete 7th c.) cover ~75%."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 36,
            "assumptionLevel": "Moderate",
            "summary": "Acts preserves two ancient text-streams: the concise Alexandrian text (P45/P75-type/B/א) and the ~8.5% longer Western text (Codex Bezae D, P48, P127). ESV follows NA28 Alexandrian text and moves Acts 8:37 (Ethiopian eunuch confession) to a footnote.",
            "keyExamples": ["Acts 8:37 (Western/later confession omitted in P45/P74/א/A/B)", "Acts 20:28 ('church of God' א/B vs 'church of the Lord' P74/A/C/D)"],
        },
        "chapterVariantNotes": {8: "Acts 8:37 omitted from main ESV text (footnoted) as a secondary Western addition.", 20: "Acts 20:28 famous christological variant ('church of God' vs 'of the Lord')."},
    },

    # ==================== PAULINE EPISTLES (45-57) ====================
    {
        "id": "romans", "order": 45, "name": "Romans", "abbreviation": "Rom",
        "testament": "NT", "category": "Pauline Epistles", "chapterCount": 16, "verseCount": 433,
        "sourcePercentages": nt_sources(45.0, 44.0, 9.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(65.0, papyri_desc="P46 (chs. 5–16), P40 (chs. 1–4,6,9), P27 (chs. 8–9), P113, P118, P131 cover ~65%."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 18,
            "assumptionLevel": "Moderate",
            "summary": "Anchored by P46 (c. 200 CE) for chs. 5–16 (note P46 places the 16:25–27 doxology at the end of ch. 15). ESV adopts NA28 'we have peace' (echomen, Rom 5:1) or notes the subjunctive variant.",
            "keyExamples": ["Rom 5:1 (indicative echomen 'we have peace' vs subjunctive echōmen 'let us have peace' in א*/B/A/C/D)", "Rom 16:25-27 (doxology placement varies between ch. 14, 15 in P46, and 16)"],
        },
        "chapterVariantNotes": {5: "Rom 5:1 famous indicative vs subjunctive ('we have peace' vs 'let us have peace') variant.", 16: "P46 places Rom 16:25–27 doxology at end of ch. 15; Rom 16:24 omitted in Alexandrian MSS."},
    },
    {
        "id": "1-corinthians", "order": 46, "name": "1 Corinthians", "abbreviation": "1 Cor",
        "testament": "NT", "category": "Pauline Epistles", "chapterCount": 16, "verseCount": 437,
        "sourcePercentages": nt_sources(58.0, 32.0, 8.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(92.0, papyri_desc="P46 (nearly complete 1 Cor 1–16), P15 (chs. 7–8), P123 (chs. 14–15), P129 cover ~92%."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 15,
            "assumptionLevel": "Low",
            "summary": "Nearly all of 1 Corinthians survives in P46 (c. 200 CE). Notable variants include 1 Cor 13:3 ('burn' vs 'boast' in P46/א/B) and 1 Cor 14:34–35 placement (marked by distigmai in Vaticanus, relocated after v. 40 in Western MSS).",
            "keyExamples": ["1 Cor 13:3 (P46/א/B 'give up my body to be burned / that I may boast')", "1 Cor 14:34-35 (Western transposition after v. 40)"],
        },
        "chapterVariantNotes": {13: "1 Cor 13:3 famous kaf-kauchēsomai ('be burned' vs 'boast') variant in P46/א/B.", 14: "Codex Vaticanus places marginal distigmai beside 1 Cor 14:34–35."},
    },
    {
        "id": "2-corinthians", "order": 47, "name": "2 Corinthians", "abbreviation": "2 Cor",
        "testament": "NT", "category": "Pauline Epistles", "chapterCount": 13, "verseCount": 257,
        "sourcePercentages": nt_sources(58.0, 32.0, 9.0, 1.0),
        "witnessCoveragePercentages": nt_coverage(95.0, papyri_desc="P46 preserves 2 Cor 1–13 almost completely (~95%); supplemented by P117, P124."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 10,
            "assumptionLevel": "Low",
            "summary": "Entirely attested in P46 (c. 200 CE) alongside Sinaiticus and Vaticanus (note Codex Alexandrinus has a large lacuna in 2 Cor 4:13–12:6).",
            "keyExamples": ["2 Cor 5:3 ('having put it on' vs 'being stripped')"],
        },
        "chapterVariantNotes": {},
    },
    {
        "id": "galatians", "order": 48, "name": "Galatians", "abbreviation": "Gal",
        "testament": "NT", "category": "Pauline Epistles", "chapterCount": 6, "verseCount": 149,
        "sourcePercentages": nt_sources(58.0, 32.0, 8.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(94.0, papyri_desc="P46 preserves nearly all of Gal 1–6 (~94%); supplemented by P51 and P135."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 7,
            "assumptionLevel": "Low",
            "summary": "Preserved completely in P46 (c. 200 CE; note P46 places Ephesians before Galatians). Minor variants at Gal 2:5 and 2:20.",
            "keyExamples": ["Gal 2:20 ('Son of God' vs P46/B 'God and Christ')"],
        },
        "chapterVariantNotes": {},
    },
    {
        "id": "ephesians", "order": 49, "name": "Ephesians", "abbreviation": "Eph",
        "testament": "NT", "category": "Pauline Epistles", "chapterCount": 6, "verseCount": 155,
        "sourcePercentages": nt_sources(58.0, 32.0, 8.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(94.0, papyri_desc="P46 preserves Eph 1–6 nearly intact (~94%); supplemented by P49, P92, P132."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 8,
            "assumptionLevel": "Moderate",
            "summary": "Preserved in P46 (c. 200 CE). Famously, P46, א*, and B* omit 'in Ephesus' (en Epheso) in Eph 1:1, suggesting a circular letter; ESV retains 'in Ephesus' with a textual footnote.",
            "keyExamples": ["Eph 1:1 ('in Ephesus' absent from P46, א*, B*)"],
        },
        "chapterVariantNotes": {1: "Eph 1:1 'in Ephesus' is absent in P46, Sinaiticus*, and Vaticanus* (footnoted in ESV)."},
    },
    {
        "id": "philippians", "order": 50, "name": "Philippians", "abbreviation": "Phil",
        "testament": "NT", "category": "Pauline Epistles", "chapterCount": 4, "verseCount": 104,
        "sourcePercentages": nt_sources(58.0, 33.0, 8.0, 1.0),
        "witnessCoveragePercentages": nt_coverage(92.0, papyri_desc="P46 preserves Phil 1–4 (~92%); supplemented by P16 (chs. 3–4)."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 4,
            "assumptionLevel": "Low",
            "summary": "Exceptionally well-preserved in P46 (c. 200 CE), Vaticanus, and Sinaiticus, including the Christ hymn of Phil 2:6–11.",
            "keyExamples": ["Phil 2:6-11 (Christ hymn fully attested in P46, B, א)"],
        },
        "chapterVariantNotes": {2: "Phil 2:6–11 Carmen Christi preserved intact in P46 (c. 200 CE)."},
    },
    {
        "id": "colossians", "order": 51, "name": "Colossians", "abbreviation": "Col",
        "testament": "NT", "category": "Pauline Epistles", "chapterCount": 4, "verseCount": 95,
        "sourcePercentages": nt_sources(56.0, 34.0, 9.0, 1.0),
        "witnessCoveragePercentages": nt_coverage(90.0, papyri_desc="P46 preserves Col 1–4 (~90%)."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 5,
            "assumptionLevel": "Low",
            "summary": "Strongly attested in P46 (c. 200 CE) and Alexandrian uncials with minor pronoun variants (e.g. Col 1:12, 2:2).",
            "keyExamples": ["Col 2:2 ('God's mystery, which is Christ')"],
        },
        "chapterVariantNotes": {},
    },
    {
        "id": "1-thessalonians", "order": 52, "name": "1 Thessalonians", "abbreviation": "1 Thess",
        "testament": "NT", "category": "Pauline Epistles", "chapterCount": 5, "verseCount": 89,
        "sourcePercentages": nt_sources(38.0, 50.0, 10.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(40.0, papyri_desc="P46 (chs. 1, 2, 5), P65 (chs. 1–2), and P30 (chs. 4–5) cover ~40% of 1 Thessalonians."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 4,
            "assumptionLevel": "Low",
            "summary": "Partial P46/P65/P30 papyrus coverage alongside complete 4th c. uncials. Famous minor variant in 1 Thess 2:7 ('gentle' ēpioi vs 'infants' nēpioi).",
            "keyExamples": ["1 Thess 2:7 (ēpioi 'gentle' vs nēpioi 'infants' in P65/B/א*)"],
        },
        "chapterVariantNotes": {2: "1 Thess 2:7 classic letter-nu variant ('gentle' vs 'little children')."},
    },
    {
        "id": "2-thessalonians", "order": 53, "name": "2 Thessalonians", "abbreviation": "2 Thess",
        "testament": "NT", "category": "Pauline Epistles", "chapterCount": 3, "verseCount": 47,
        "sourcePercentages": nt_sources(18.0, 68.0, 12.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(22.0, papyri_desc="P30 (ch. 1:1-2) and P92 (ch. 1:4-5, 11-12) preserve ~22% of 2 Thessalonians; chs. 2–3 rest on 4th c. uncials."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 3,
            "assumptionLevel": "Low",
            "summary": "Only ch. 1 has early papyrus fragments (P30, P92); chs. 2–3 rely on Vaticanus and Sinaiticus.",
            "keyExamples": ["2 Thess 2:13 ('firstfruits' aparchēn vs 'from the beginning' ap' archēs)"],
        },
        "chapterVariantNotes": {},
    },
    {
        "id": "1-timothy", "order": 54, "name": "1 Timothy", "abbreviation": "1 Tim",
        "testament": "NT", "category": "Pauline Epistles", "chapterCount": 6, "verseCount": 113,
        "sourcePercentages": nt_sources(8.0, 72.0, 17.0, 3.0),
        "witnessCoveragePercentages": nt_coverage(12.0, papyri_desc="Only P133 (P.Oxy. 5259, 3rd c., 1 Tim 3:13–4:8) survives (~12%); absent from P46 and Vaticanus."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 7,
            "assumptionLevel": "Moderate",
            "summary": "Absent from both P46 and Codex Vaticanus (B), making Codex Sinaiticus (א), Codex Alexandrinus (A), Codex Ephraemi (C), and the newly published P133 (3rd c.) decisive. Famous Christological variant at 1 Tim 3:16 ('He who' hos vs 'God' theos).",
            "keyExamples": ["1 Tim 3:16 (א*/A*/C* 'He who was manifested' vs later Byzantine 'God was manifested')"],
        },
        "chapterVariantNotes": {3: "1 Tim 3:16 famous hos ('He who') vs theos ('God') uncial variant; P133 (3rd c.) preserves 3:13–4:8."},
    },
    {
        "id": "2-timothy", "order": 55, "name": "2 Timothy", "abbreviation": "2 Tim",
        "testament": "NT", "category": "Pauline Epistles", "chapterCount": 4, "verseCount": 83,
        "sourcePercentages": nt_sources(0.0, 80.0, 18.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(0.0, papyri_desc="0% — No Greek papyrus of 2 Timothy has yet been discovered; oldest witness is Codex Sinaiticus (א, c. 345 CE)."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 4,
            "assumptionLevel": "Low",
            "summary": "2 Timothy has 0% papyrus survival and is absent from Codex Vaticanus (B); its earliest witnesses are the 4th–5th century parchment codices Sinaiticus (א), Alexandrinus (A), and Ephraemi (C).",
            "keyExamples": ["0% extant Greek papyri", "2 Tim 4:10 (Gallia vs Galatia in א/C)"],
        },
        "chapterVariantNotes": {1: "2 Timothy has 0% papyrus coverage and lacks Vaticanus; Sinaiticus (א) is oldest extant witness."},
    },
    {
        "id": "titus", "order": 56, "name": "Titus", "abbreviation": "Titus",
        "testament": "NT", "category": "Pauline Epistles", "chapterCount": 3, "verseCount": 46,
        "sourcePercentages": nt_sources(12.0, 70.0, 16.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(35.0, papyri_desc="P32 (~200 CE, Titus 1:11–15; 2:3–8) and P61 (7th c., ch. 3) cover ~35% of Titus."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 3,
            "assumptionLevel": "Low",
            "summary": "Although absent from P46 and Vaticanus, Titus boasts one of the oldest Pauline fragments: P32 (c. 200 CE) covering chs. 1–2.",
            "keyExamples": ["Titus 1:11–15 / 2:3–8 (attested in P32 c. 200 CE)"],
        },
        "chapterVariantNotes": {1: "P32 (~200 CE) preserves Titus 1:11–15.", 2: "P32 (~200 CE) preserves Titus 2:3–8."},
    },
    {
        "id": "philemon", "order": 57, "name": "Philemon", "abbreviation": "Phlm",
        "testament": "NT", "category": "Pauline Epistles", "chapterCount": 1, "verseCount": 25,
        "sourcePercentages": nt_sources(16.0, 68.0, 14.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(32.0, papyri_desc="P87 (3rd c., vv. 13–15, 24–25), P139 (4th c.), and P61 (7th c.) cover ~32%."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 2,
            "assumptionLevel": "Low",
            "summary": "Brief 25-verse letter attested in 3rd c. papyrus P87 and 4th c. Sinaiticus (absent in Vaticanus).",
            "keyExamples": ["Phlm 9 ('Paul, an old man' presbytēs vs 'ambassador' presbeutēs)"],
        },
        "chapterVariantNotes": {1: "P87 (3rd c.) preserves vv. 13–15, 24–25; absent from Vaticanus."},
    },

    # ==================== GENERAL EPISTLES & APOCALYPTIC (58-66) ====================
    {
        "id": "hebrews", "order": 58, "name": "Hebrews", "abbreviation": "Heb",
        "testament": "NT", "category": "General Epistles", "chapterCount": 13, "verseCount": 303,
        "sourcePercentages": nt_sources(52.0, 36.0, 10.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(85.0, papyri_desc="P46 (complete except minor edge wear, placed after Romans!), P13 (chs. 2–5, 10–12), P114 (ch. 1), P12, P17 cover ~85%."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 12,
            "assumptionLevel": "Moderate",
            "summary": "P46 (c. 200 CE) includes Hebrews directly after Romans. Codex Vaticanus breaks off at Heb 9:14, leaving P46, P13, Sinaiticus, and Alexandrinus for chs. 9–13. Famous variant at Heb 2:9 ('by the grace of God' chariti theou vs 'apart from God' chōris theou).",
            "keyExamples": ["Heb 1:3 (Vaticanus singular reading phanerōn with famous marginal rebuke!)", "Heb 2:9 ('by the grace of God' vs 'apart from God')"],
        },
        "chapterVariantNotes": {
            1: "Heb 1:3 famous Codex Vaticanus margin note ('Fool and knave, leave the old reading!').",
            9: "Codex Vaticanus breaks off at Heb 9:14.",
        },
    },
    {
        "id": "james", "order": 59, "name": "James", "abbreviation": "Jas",
        "testament": "NT", "category": "General Epistles", "chapterCount": 5, "verseCount": 108,
        "sourcePercentages": nt_sources(24.0, 62.0, 12.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(90.0, papyri_desc="P23 (c. 212 CE, ch. 1), P20 (3rd c., chs. 2–3), P100 (chs. 3–5), and P74 (7th c., complete) cover ~90%."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 5,
            "assumptionLevel": "Low",
            "summary": "Early 3rd c. Oxyrhynchus papyri (P23, P20) anchor chs. 1–3, complemented by Vaticanus, Sinaiticus, and the ECM Catholic Epistles.",
            "keyExamples": ["Jas 2:18 ('show me your faith apart from works' vs 'by works')"],
        },
        "chapterVariantNotes": {},
    },
    {
        "id": "1-peter", "order": 60, "name": "1 Peter", "abbreviation": "1 Pet",
        "testament": "NT", "category": "General Epistles", "chapterCount": 5, "verseCount": 105,
        "sourcePercentages": nt_sources(58.0, 32.0, 8.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(100.0, papyri_desc="P72 (Bodmer VIII, c. 300 CE) preserves 100% of 1 Peter; supplemented by P125 and P81."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 5,
            "assumptionLevel": "Low",
            "summary": "100% preserved in Bodmer Papyrus P72 (c. 300 CE) as well as Sinaiticus, Vaticanus, and Alexandrinus.",
            "keyExamples": ["1 Pet 3:18 ('suffered' vs 'died' once for sins)", "1 Pet 5:2 ('exercising oversight' omitted in א*/B*)"],
        },
        "chapterVariantNotes": {},
    },
    {
        "id": "2-peter", "order": 61, "name": "2 Peter", "abbreviation": "2 Pet",
        "testament": "NT", "category": "General Epistles", "chapterCount": 3, "verseCount": 61,
        "sourcePercentages": nt_sources(55.0, 33.0, 9.0, 3.0),
        "witnessCoveragePercentages": nt_coverage(100.0, papyri_desc="P72 (Bodmer VIII, c. 300 CE) preserves 100% of 2 Peter."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 4,
            "assumptionLevel": "Moderate",
            "summary": "100% preserved in P72 (c. 300 CE). Famous textual crux in 2 Pet 3:10 ('will be exposed' heurethēsetai in P72/א/B/K/P vs 'will be burned up' katakaēsetai in A/Byz).",
            "keyExamples": ["2 Pet 3:10 (P72/א/B 'exposed' vs A/Byz 'burned up')"],
        },
        "chapterVariantNotes": {3: "2 Pet 3:10 famous variant: 'exposed' (P72, א, B) vs 'burned up' (A, Majority)."},
    },
    {
        "id": "1-john", "order": 62, "name": "1 John", "abbreviation": "1 John",
        "testament": "NT", "category": "General Epistles", "chapterCount": 5, "verseCount": 105,
        "sourcePercentages": nt_sources(12.0, 74.0, 11.0, 3.0),
        "witnessCoveragePercentages": nt_coverage(30.0, papyri_desc="P9 (3rd c., 1 John 4:11–17) and P74 (7th c., fragmentary chs. 1–5) cover ~30%."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 7,
            "assumptionLevel": "Moderate",
            "summary": "Famous for the Comma Johanneum (1 John 5:7–8 Trinitarian gloss), absent from ALL early Greek papyri/uncials and added in late medieval Greek/Latin MSS; ESV rightly omits it from the text with a footnote.",
            "keyExamples": ["1 John 5:7-8 (Comma Johanneum omitted from ESV main text, noted in footnote)", "1 John 4:3 ('every spirit that does not confess Jesus')"],
        },
        "chapterVariantNotes": {5: "1 John 5:7–8 (Comma Johanneum) is absent in all Greek MSS prior to the 14th century; footnoted in ESV."},
    },
    {
        "id": "2-john", "order": 63, "name": "2 John", "abbreviation": "2 John",
        "testament": "NT", "category": "General Epistles", "chapterCount": 1, "verseCount": 13,
        "sourcePercentages": nt_sources(5.0, 82.0, 11.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(15.0, papyri_desc="Only late 7th c. P74 preserves tiny fragments (vv. 1, 6–7, 13); 4th c. uncials Sinaiticus & Vaticanus are oldest substantial witnesses."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 2,
            "assumptionLevel": "Low",
            "summary": "Brief 13-verse epistle anchored by 4th c. Alexandrian uncials (B, א, A).",
            "keyExamples": ["2 John 8 ('that you may not lose what we/you have worked for')"],
        },
        "chapterVariantNotes": {},
    },
    {
        "id": "3-john", "order": 64, "name": "3 John", "abbreviation": "3 John",
        "testament": "NT", "category": "General Epistles", "chapterCount": 1, "verseCount": 14,
        "sourcePercentages": nt_sources(5.0, 82.0, 11.0, 2.0),
        "witnessCoveragePercentages": nt_coverage(15.0, papyri_desc="Only late 7th c. P74 preserves vv. 6, 12; 4th c. uncials Sinaiticus & Vaticanus are oldest substantial witnesses."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 1,
            "assumptionLevel": "Low",
            "summary": "Shortest book in the NT by word count; remarkably stable in Vaticanus, Sinaiticus, and Alexandrinus.",
            "keyExamples": ["3 John 12 ('we also' vs 'you know')"],
        },
        "chapterVariantNotes": {},
    },
    {
        "id": "jude", "order": 65, "name": "Jude", "abbreviation": "Jude",
        "testament": "NT", "category": "General Epistles", "chapterCount": 1, "verseCount": 25,
        "sourcePercentages": nt_sources(58.0, 30.0, 9.0, 3.0),
        "witnessCoveragePercentages": nt_coverage(100.0, papyri_desc="P72 (Bodmer VII, c. 300 CE) preserves 100% of Jude; supplemented by P78 (vv. 4–8)."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 4,
            "assumptionLevel": "Moderate",
            "summary": "100% attested in P72 (c. 300 CE). Famous textual crux at Jude 5: ESV follows P72/B/A ('Jesus, who saved a people out of the land of Egypt') vs 'the Lord' (א).",
            "keyExamples": ["Jude 5 ('Jesus' in A/B/33 vs 'God Christ' in P72 vs 'the Lord' in א)"],
        },
        "chapterVariantNotes": {1: "Jude 5 ESV adopts 'Jesus' (A, B, NA28 ECM) over 'the Lord' (א); P72 preserves 'God Christ'."},
    },
    {
        "id": "revelation", "order": 66, "name": "Revelation", "abbreviation": "Rev",
        "testament": "NT", "category": "Apocalyptic", "chapterCount": 22, "verseCount": 404,
        "sourcePercentages": nt_sources(38.0, 48.0, 11.0, 3.0),
        "witnessCoveragePercentages": nt_coverage(55.0, papyri_desc="7 papyri (P98 c. 162 CE, P115 c. 250 CE, P47 chs. 9–17, P18, P24, P85, P43) cover ~55% of Revelation."),
        "languages": nt_langs(),
        "textualAssumptionsSummary": {
            "totalVariantNotesEstimate": 25,
            "assumptionLevel": "Moderate",
            "summary": "Absent from Codex Vaticanus (B). Relies on Codex Alexandrinus (A), Codex Ephraemi (C), P115, Codex Sinaiticus (א), and P47. Famously, P115 (3rd c.) and Codex Ephraemi read '616' at Rev 13:18 while P47, א, A read '666' (ESV notes 616 in footnote).",
            "keyExamples": ["Rev 13:18 ('666' in P47/א/A vs '616' in P115/C — footnoted in ESV)", "Rev 22:14 ('wash their robes' א/A vs 'do his commandments' Byz)"],
        },
        "chapterVariantNotes": {
            1: "P98 (~162 CE) & P18 preserve Rev 1; Vaticanus lacks Revelation.",
            13: "Rev 13:18: P115 (~250 CE) and C read 616, whereas P47, א, and A read 666 (ESV footnotes 616).",
        },
    },
]
