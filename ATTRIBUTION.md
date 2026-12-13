# Attribution, Licensing & Zero-Source-Cache Compliance

SOURCES Bible is a non-commercial educational and textual-provenance explorer. In strict compliance with Scripture copyright and open-data licenses, **zero English Bible text is cached or bundled in this repository's source code**. All English translations are streamed live at runtime via official open or user-authenticated APIs into ephemeral in-memory session caches only.

---

## 1. Live Runtime Scripture APIs (Zero Source-Code Caching)

### HelloAO Free Use Bible API
- **Endpoint:** `https://bible.helloao.org/api/{translationId}/{USFM}/{chapter}.simple.json`
- **Platform License:** MIT-licensed API platform by AO Lab (`https://bible.helloao.org`)
- **Translations Served Live:**
  - **Berean Standard Bible (`BSB`):** Public Domain (CC0 1.0), Berean Bible / Bible Hub (`https://berean.bible/`).
  - **World English Bible (`ENGWEBP` / `WEB`):** Public Domain (`https://ebible.org/Scriptures/details.php?id=engwebp`), Rainbow Missions / eBible.org.
  - **Literal Standard Version (`eng_lsv` / `LSV`) — Attribution Required:**  
    *"The Holy Bible, Literal Standard Version (LSV), Copyright © 2020 Covenant Press. Used under Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)."* (`https://creativecommons.org/licenses/by-sa/4.0/`)
  - **Free Bible Version (`eng_fbv` / `FBV`) — Attribution Required:**  
    *"Free Bible Version (FBV), Copyright © 2018 Dr. Jonathan Gallagher. Used under Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)."* (`https://creativecommons.org/licenses/by-sa/4.0/`)
  - **Majority Standard Bible (`eng_msb` / `MSB`):** Public Domain (CC0), Berean / eBible.org (`https://ebible.org/Scriptures/details.php?id=engmsb`).
  - **American Standard Version 1901 (`eng_asv` / `ASV`):** Public Domain (`https://ebible.org/Scriptures/details.php?id=eng-asv`).
  - **Young's Literal Translation 1898 (`eng_ylt` / `YLT`):** Public Domain (`https://ebible.org/Scriptures/details.php?id=engylt`).
  - **King James / Authorized Version (`eng_kjv` / `KJV`):** Public Domain worldwide; in the United Kingdom, Rights in the Authorized Version are vested in the Crown (administered by Cambridge University Press by Letters Patent).
  - **Douay-Rheims 1899 (`eng_dra` / `DRA`):** Public Domain (`https://ebible.org/Scriptures/details.php?id=engDRA`). Uses Vulgate/LXX Psalm numbering.
  - **LXX2012: Septuagint in American English (`eng_lxx` / `LXXSA`):** Public Domain (`https://ebible.org/Scriptures/details.php?id=eng-lxx2012`). Covers the 39 canonical Old Testament books; uses LXX Psalm numbering.

### NET Bible® Live API (Non-Commercial Free Mode)
- **Endpoint:** `https://labs.bible.org/api/?passage={book}+{chapter}&type=json&formatting=plain`
- **Required Notice:**  
  *"Scripture quoted by permission. Quotations designated (NET) are from the NET Bible® copyright © 1996, 2019 by Biblical Studies Press, L.L.C. (`https://netbible.com`). All rights reserved."*
- **Compliance Posture:** Enabled strictly in free, non-commercial mode (`VITE_ENABLE_NET_NONCOMMERCIAL`, zero paywalls/ads, NET Translator's Notes excluded).

### Crossway ESV API (BYOK — Personal Non-Commercial Key Only)
- **Endpoint:** `https://api.esv.org/v3/passage/text/`
- **Required Notice (displayed whenever ESV text is shown):**  
  *"Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved."* (`https://www.esv.org`)
- **Compliance Posture:**
  - User supplies their own personal Crossway API token stored only in browser `localStorage`.
  - Ephemeral session-only memory LRU capped at **≤ 500 verses total** AND **≤ 50% of any single book** (1-chapter books — Obadiah, Philemon, 2 John, 3 John, Jude — are never cached).
  - Zero `localStorage`/`IndexedDB`/source-code scripture caching and zero AI/LLM ingestion of BYOK text.

### API.Bible Starter (BYOK — Personal Non-Commercial Key Only)
- **Endpoint:** `https://api.scripture.api.bible/v1/`
- **Compliance Posture:**
  - User supplies their own free non-commercial API.Bible Starter key (up to 3 user-selected modern copyrighted Bibles such as NKJV, NLT, NASB, or CSB).
  - Ephemeral session-only memory capped at `< 450` verses total and `≤ 50%` of any single book (zero persistent scripture caching).
  - Dynamically displays the exact `copyright` string returned by API.Bible and activates the official **FUMS v3** Fair Use Management System tracker (`https://pkg.api.bible/fumsV3.min.js`).

---

## 2. Original Biblical Texts & Manuscript Corpora

- **STEPBible Translators Amalgamated Hebrew OT (TAHOT) & Greek NT (TAGNT):**  
  Licensed under **Creative Commons Attribution 4.0 International (CC BY 4.0)** by STEPBible (`https://www.STEPBible.org`). Powers the Hebrew/Aramaic/Greek chapter alignment shards in `public/bible-text/original/`.
- **ETCBC / Dead Sea Scrolls Morphological & Biblical Corpus (`ETCBC/dss`):**  
  Licensed under **Creative Commons Attribution-NonCommercial 4.0 International (CC BY-NC 4.0)** (`https://github.com/ETCBC/dss`). Strictly non-commercial research/educational provenance alignment.
- **Codex Sinaiticus XML Transcription (`codexsinaiticus.org`):**  
  Licensed under **Creative Commons Attribution-NonCommercial-ShareAlike (CC BY-NC-SA)** (`https://codexsinaiticus.org`). Used strictly for non-commercial scholarly manuscript folio inspection and textual comparison.
- **Dead Sea Scrolls & Archival Manuscript Plates:**  
  Israel Antiquities Authority / Leon Levy Dead Sea Scrolls Digital Library, Shrine of the Book (1QIsaᵃ), National Library of Russia (Leningrad Codex B19A), Biblioteca Apostolica Vaticana (Codex Vaticanus), and British Library (Codex Sinaiticus & Alexandrinus) — referenced for non-commercial educational study.

---

## 3. Scripture Pixels Word-Level Manuscript Alignment (`.spix.json` v1.1.0)

- **Scripture Pixels Standoff Alignment Data (`https://github.com/joeyspinny/scripture-pixels`):**  
  Standoff polygon coordinates, reading-order indices, and community verification patches in `public/data/scripture-pixels/` are licensed under **Creative Commons Zero 1.0 Universal (`CC0-1.0`) / Creative Commons Attribution 4.0 (`CC-BY-4.0`)** without claiming rights over underlying institutional scans.
- **Clear-Bible MACULA Hebrew OT & Greek NT Word Identifiers (`BCVWW`):**  
  Canonical word/morpheme identifiers (`o...`, `n...`) provided by Clear-Bible MACULA (`https://github.com/Clear-Bible/macula-hebrew`, `https://github.com/Clear-Bible/macula-greek`) under **Creative Commons Attribution 4.0 International (`CC BY 4.0`)**.
- **Codex Vaticanus (`Vat.gr.1209`, GA 03 / B):**  
  Official IIIF Presentation/Image API manifests, canvases, and archival folio scans served by **Biblioteca Apostolica Vaticana — DigiVatLib** (`https://digi.vatlib.it/view/MSS_Vat.gr.1209`), copyright © Biblioteca Apostolica Vaticana; referenced via IIIF standoff URIs and lightweight web preview plates.
- **Leningrad Codex (`Firkovich B 19a`):**  
  Public domain archival folio scans of Codex Leningradensis (c. 1008–1009 CE, National Library of Russia, St. Petersburg) sourced via Wikimedia Commons / public domain digital archives.

