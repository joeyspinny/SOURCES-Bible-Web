# Existing Open-Source & Scholarly Efforts: Bible Manuscript Provenance & Textual Criticism

**Scope & Goal:** Avoid reinventing existing scholarly infrastructure. This report documents the primary open-source datasets, digital manuscript archives, IIIF endpoints, and critical-text projects relevant to tracing the **ESV Bible** back to its ancient witnesses—along with live VM reachability tests and ready-to-use files saved under `/home/antigravity/bible-sources-app/research/raw/`.

---

## 1. Top Existing Efforts (Attribution & Links for `existingEfforts`)

Every project below should be credited in the app's **Existing Efforts & Methodology** drawer (`ExistingEffort[]` in `src/types/bible.ts`):

| ID | Project / Effort | Organization / Maintainer | Official URL | Focus | License / Access | How Our App Builds on It |
|---|---|---|---|---|---|---|
| `cntr` | **Center for New Testament Restoration (CNTR)** | Alan Bunning (CNTR) | https://greekcntr.org/ · https://github.com/Center-for-New-Testament-Restoration | Electronic transcriptions of all extant Greek NT manuscripts up to ~400 CE (`MES` format), verse-level collation, and the *Statistical Restoration (SR)* GNT. | CC BY-SA 4.0 (`transcriptions`) · CC BY 4.0 (`SR`) | Grounds early NT manuscript witness coverage (<=400 CE) and algorithmic statistical collation comparisons. |
| `intf-ntvmr` | **INTF New Testament Virtual Manuscript Room (NTVMR) & Kurzgefasste Liste** | Institute for New Testament Textual Research (Münster) & ECM | https://ntvmr.uni-muenster.de/ | Canonical catalog (`Liste`) of ~5,900 Greek NT MSS (GA numbers, dates, repositories, `contentOverview`), manuscript images, and *Editio Critica Maior* (ECM) / NA28. | Open API + CC-licensed published transcriptions | Authoritative GA numbers, paleographic date ranges (`origEarly`–`origLate`), shelfmarks, and chapter/verse coverage. |
| `gntcollations` | **Greek New Testament Collations (`gntcollations`)** | Norman Simón Rodríguez (mirroring INTF NTVMR data) | https://github.com/normansimonr/gntcollations | Machine-readable dump of INTF `liste.csv` and per-manuscript verse logs (`scripts/manuscript_verses_logs/*.csv`, 591 MSS). | Open / INTF-derived | Supplies verified `intf_liste.csv` and exact chapter/verse coverage for 21+ landmark NT papyri and uncials. |
| `csntm` | **Center for the Study of New Testament Manuscripts (CSNTM)** | CSNTM (Daniel B. Wallace) | https://manuscripts.csntm.org/ · https://www.csntm.org/ | High-resolution digital photographs of 1,700+ Greek NT manuscripts across 45+ libraries/monasteries. | Free educational / scholarly viewing (copyrighted photos; link out via `sourceUrl`) | Canonical external archive links (`sourceUrl`) for NT papyri, uncials, and minuscules. |
| `stepbible` | **STEPBible / Tyndale House Open Data** | Tyndale House, Cambridge & STEPBible.org | https://stepbible.github.io/STEPBible-Data/ | `TAHOT` (amalgamated WLC + BHS/Aleppo/DSS/LXX variants), `TAGNT` (NA28/NA27/SBL/THGNT/TR/Byz variants), and `TTESV` (Tyndale Translation Tags for ESV). | CC BY 4.0 (`TAHOT`, `TAGNT`) · CC BY-NC 4.0 (`TTESV`) | Supplies empirical per-book word/variant counts across NA28 vs. Byz/TR/SBL and OT Masoretic/LXX/DSS variant markers. |
| `etcbc-dss` | **ETCBC / CACCHT Dead Sea Scrolls Corpus** | Eep Talstra Centre for Bible and Computer (VU Amsterdam) & Martin Abegg | https://github.com/ETCBC/dss | Text-Fabric (`tf/1.9`) transcriptions & BHS alignment (`alignment/1Qisaa.csv`) of Martin Abegg's biblical & non-biblical DSS data (based on DJD / Ulrich). | CC BY-NC 4.0 | Empirically maps every Qumran/Judean Desert biblical scroll (`1Qisaa`, `4Q51`/`4QSam^a`, `11Q5`/`11QPs^a`, etc.) to exact OT books & chapters—confirming Esther's complete absence. |
| `dss-iaa-imj` | **Leon Levy Dead Sea Scrolls Digital Library & Israel Museum Digital DSS** | Israel Antiquities Authority (IAA) & Israel Museum, Jerusalem | https://www.deadseascrolls.org.il/ · http://dss.collections.imj.org.il/ | Multispectral high-res images of Qumran fragments (IAA) and interactive Great Isaiah Scroll / Temple Scroll viewer (IMJ); linked with Göttingen's *Qumran-Digital* / SQE. | Open educational viewing (`sourceUrl` attribution) | Authoritative archive links & historical metadata for Qumran biblical scrolls (supplementing Ulrich's *Biblical Qumran Scrolls* / *Dead Sea Scrolls Bible*). |
| `codex-sinaiticus` | **Codex Sinaiticus Project & ITSEE XML** | British Library, National Library of Russia, St Catherine's Monastery, Leipzig Univ. Library & ITSEE Birmingham | https://codexsinaiticus.org/ · https://github.com/itsee-birmingham/codex-sinaiticus | Digital reunification of all surviving folios of Codex Sinaiticus (`א`/01) plus TEI XML transcription (`sinaiticus_full_v195.xml`). | Open access XML (CC BY-NC-SA) / Project images | Provides verified OT (LXX) + NT folio coverage and links to the unified diplomatic edition. |
| `digivatlib` | **DigiVatLib (Biblioteca Apostolica Vaticana)** | Vatican Apostolic Library | https://digi.vatlib.it/view/MSS_Vat.gr.1209 | Open IIIF Presentation API v2 manifests & zoomable JP2/JPG images for Codex Vaticanus (`Vat.gr.1209`, B/03). | Open IIIF access (BAV) | Live IIIF manifest (`1,555` canvases) and public image references for Codex Vaticanus. |
| `cbl-viewer` | **Chester Beatty Online Collections** | Chester Beatty Library, Dublin | https://viewer.cbl.ie/ | IIIF manifests & direct JPEG derivatives (CC-licensed for PD materials) for Chester Beatty Biblical Papyri (`BP II`/P46, `BP III`/P47, `BP VI`/Rahlfs 963). | Creative Commons Open Access | Live IIIF JPEG endpoints for P46, P47, and LXX Numbers–Deuteronomy (963). |
| `openscriptures-oshb` | **Open Scriptures Hebrew Bible (OSHB)** | Open Scriptures Project | https://github.com/openscriptures/morphhb | Westminster Leningrad Codex (WLC) in OSIS XML with lemma/morphology tagging (public domain base text, CC BY 4.0 morphology). | Public Domain (WLC) / CC BY 4.0 | Open Hebrew Masoretic base text underlying BHS / OT comparisons. |
| `sblgnt-opengnt` | **SBLGNT & OpenGNT** | SBL Press / Michael W. Holmes & Eliran Wong | https://github.com/LogosBible/SBLGNT · https://github.com/eliranwong/OpenGNT | Open critically edited GNT (`SBLGNT`) with critical apparatus (`sblgntapp`), and NA28-equivalent aligned corpus (`OpenGNT`) with variant markers. | CC BY 4.0 (`SBLGNT`) / CC BY-SA 4.0 (`OpenGNT`) | Open-access critical GNT apparatus and edition-comparison baseline alongside NA28/UBS5. |
| `amsterdam-ntce` | **Amsterdam Database of NT Conjectural Emendation** | VU Amsterdam / PThU (Jan Krans et al.), hosted in NTVMR | https://ntvmr.uni-muenster.de/nt-conjectures | Catalog of >6,000 scholarly conjectural emendations on the Greek NT. | Open academic reference | Documents the rarity of conjectural emendations in the NT vs. OT (important for Stage 2 textual-assumption transparency). |
| `wikimedia-commons` | **Wikimedia Commons Manuscript Archives** | Wikimedia Foundation & contributing museums/libraries | https://commons.wikimedia.org/ | Public-domain & CC-licensed manuscript photography across Dead Sea Scrolls, Ketef Hinnom, Nash Papyrus, Leningrad/Aleppo Codices, NT papyri, and Great Uncials. | Public Domain / CC0 / CC BY-SA | Primary source of verified, locally cached manuscript images under `public/images/manuscripts/`. |

---

## 2. Live VM Reachability & Network Notes

Tested directly from this VM on `2026-12-04`:

| Endpoint / Host | Status | Notes for Team |
|---|---|---|
| `github.com` / `raw.githubusercontent.com` | **HTTP 200** | Fast & reliable. Prefer `raw.githubusercontent.com` over `api.github.com` (unauthenticated `api.github.com` hits the 60 req/hr rate limit). |
| `commons.wikimedia.org` / `upload.wikimedia.org` | **HTTP 200 (IPv4 only)** | **Important VM quirk:** Python `urllib` occasionally tries IPv6 and hits `Errno 101 Network is unreachable` or timeouts. Always pass `-4` to `curl` or force `socket.AF_INET` in Python! |
| `ntvmr.uni-muenster.de/community/vmr/api/` | **HTTP 200** | `metadata/manuscript/get/?docID=...` returns XML; `metadata/liste/search/...&format=csv` downloads full Liste. |
| `digi.vatlib.it/iiif/MSS_Vat.gr.1209/manifest.json` | **HTTP 200** | Returns full IIIF v2 manifest (1,555 canvases). |
| `viewer.cbl.ie/viewer/api/v1/records/...` | **HTTP 200** | Works for `BP_II_f_57` (P46), `BP_III_f_7` (P47), `BP_VI_f_44` (963); note some records like `BP_I_f_13` return `403`. |
| `www.deadseascrolls.org.il` & `dss.collections.imj.org.il` | **HTTP 200** | Root portals reachable; deep manuscript item URLs vary (`404` on guessed slugs). |
| `manuscripts.csntm.org` | **HTTP 200** | Reachable for `sourceUrl` links. |
| `codexsinaiticus.org` | **Timed out** | Direct site timed out from VM; use `github.com/itsee-birmingham/codex-sinaiticus` for text/XML and Wikimedia Commons `Category:Codex_Sinaiticus` for images. |
| `archive.org` / `iiif.archive.org` | **Timed out** | Timed out from VM; use Wikimedia Commons for Leningrad Codex & Aleppo Codex images instead. |
| `api.esv.org` | **HTTP 403** | Requires Crossway API token; do not scrape or bypass—use concise fair-use quotations & Crossway's published ESV Preface / 2025 update notes. |

---

## 3. Ready-to-Use Files Saved in `/home/antigravity/bible-sources-app/research/raw/`

All files below are already downloaded, verified, and ready for `@cataloger-manuscripts` and `@analyst-esv` to read directly:

1. **`wikimedia_manuscript_images.json`** (47 KB) — 114 verified Wikimedia Commons direct image URLs, MIME types, pixel dimensions, and licenses across **27 manuscript categories** (`ketef_hinnom`, `nash_papyrus`, `great_isaiah_scroll`, `dss_general`, `aleppo_codex`, `leningrad_codex`, `samaritan_pentateuch`, `peshitta`, `codex_amiatinus`, `codex_sinaiticus`, `codex_vaticanus`, `codex_alexandrinus`, `codex_ephraemi`, `codex_bezae`, `codex_claromontanus`, `codex_washingtonianus`, `p1`, `p4`, `p45`, `p46`, `p47`, `p52`, `p66`, `p72`, `p75`, `p98`, `p115`).
2. **`intf_liste.csv`** (1.5 MB) — Full official INTF *Kurzgefasste Liste* downloaded from `normansimonr/gntcollations` (`origEarly`, `origLate`, `gaNum`, `docID`, `shelfNumber`, `leavesDescription`, `contentOverview`).
3. **`intf_key_manuscripts.json`** (15 KB) — Pre-filtered JSON for all **28 target NT manuscripts** (`P1`, `P4`, `P5`, `P13`, `P23`, `P45`, `P46`, `P47`, `P52`, `P64`, `P66`, `P67`, `P72`, `P75`, `P90`, `P98`, `P100`, `P104`, `P115`, `01`–`06`, `032`, `33`, `2815`) with exact INTF dates and repository shelfmarks.
4. **`intf_nt_verse_coverage.json`** (17 KB) — Exact chapter-by-chapter verse counts extracted from `gntcollations/scripts/manuscript_verses_logs/*.csv` for 21 key NT witnesses (`docID`s `10001`–`10115`, `20001`–`20032`).
5. **`etcbc_dss_biblical_coverage.json`** (53 KB) — Complete empirical mapping of every Dead Sea / Judean Desert biblical scroll in Martin Abegg / ETCBC's DJD corpus (`ETCBC/dss` `tf/1.9`) to OT books & chapter numbers (38 book keys; confirms `Est` = absent, `Isa` = 22 scrolls, `Psa` = 39 scrolls, `1Sam` = 4 scrolls, `Ezra` = `4Q117` ch. 4–6, `2Chr` = `4Q118` ch. 28–29).
6. **`stepbible_tahot_variant_summary.json`** (6.6 KB) — Word-level counts across all 39 OT books from STEPBible `TAHOT` (`X` = LXX restorations in BHS/BHK apparatus, `Q` = Qere, `R` = Restored parallel text, `var_D`/`var_E`/`var_A`).
7. **`stepbible_tagnt_variant_summary.json`** (6.0 KB) — Word-level counts across all 27 NT books from STEPBible `TAGNT` (`total_words`, `unanimous_NKO`, `in_NA28`, `in_Byz`, `in_TR`, `in_SBL`, `meaning_variants`).
8. **Reference READMEs & Format Samples:** `stepbible_readme.md`, `TAHOT_header.txt`, `TAGNT_header.txt`, `TTESV_sample.txt`, `cntr_sr_readme.md`, `cntr_transcriptions_readme.md`, `CNTR_SR_sample.tsv`, `bhs_ref_sample.csv`, `etcbc_dss_about.md`.

---

## 4. Actionable Handoff Notes

### For `@cataloger-manuscripts`
- **Images (use `curl -4` or Python IPv4):** Pull straight from `research/raw/wikimedia_manuscript_images.json` (114 verified URLs with PD/CC licenses) and Chester Beatty IIIF (`https://viewer.cbl.ie/viewer/api/v1/records/BP_II_f_57/files/images/BP_02_057a_k.jpg/full/800,/0/default.jpg` for P46, `BP_III_f_7` -> `BP_03_007a_k.jpg` for P47, `BP_VI_f_44` -> `BP_VI_044a_k.jpg` for LXX 963). Always check downloaded files with `file` and download with `-4`.
- **Exact Dates & Coverage:** Use `research/raw/intf_key_manuscripts.json` + `intf_nt_verse_coverage.json` for NT manuscripts, and `research/raw/etcbc_dss_biblical_coverage.json` for DSS scroll-to-chapter coverage (note: in `etcbc_dss_biblical_coverage.json`, Abegg's `Deut` includes phylactery/tefillin scrolls, `Is` = Isaiah, `1Q8` = `1QIsa^b`, `Mur88` = `MurXII`; Esther has 0 DSS fragments).

### For `@analyst-esv`
- **ESV Textual Basis (2016 / 2025 Text Edition):** Crossway's official preface specifies **OT:** Masoretic Text in *Biblia Hebraica Stuttgartensia* (BHS, 5th corrected ed., 1997, based on Codex Leningradensis B19A), consulting DSS, LXX, Samaritan Pentateuch, Syriac Peshitta, Latin Vulgate, Targums, and rare conjectural emendations in difficult cases; **NT:** UBS5 (2014) / NA28 (2012), with rare departures noted in footnotes. Note the **2025 ESV Text Edition** (announced Feb 2025) modified 36 passages / 42 verses / 57 footnotes (including John 1:18 and Gen 3:16; 4:7) without changing the BHS/NA28 base editions.
- **Empirical Book-by-Book Stats:**
  - Use `research/raw/stepbible_tagnt_variant_summary.json` to ground NT variant density (`unanimous_NKO` vs `in_NA28` vs `in_Byz` vs `meaning_variants`) and `research/raw/intf_nt_verse_coverage.json` + `intf_liste.csv` for actual chapter-level papyrus/uncial attestation per NT book.
  - Use `research/raw/etcbc_dss_biblical_coverage.json` for actual chapter-level DSS attestation across all 39 OT books (`extantWitnessCoverage` and `chapterOldestAges`).
  - Use `research/raw/stepbible_tahot_variant_summary.json` (plus `TAHOT_header.txt` lines 24–27 listing 30+ explicit LXX/BHS restorations `X`, e.g., Gen 4:8; 1 Sam 10:1, 13:1, 14:41; Ps 145:13; and `1Sa` having 59 LXX-restored words) alongside standard scholarly literature on ESV OT departures (1–2 Sam `4QSam^a`/LXX, Deut 32:8/43 `4QDeut^q`, Isa 53:11 `1QIsa^a`, Ps 22:16, Ps 145:13b `11QPs^a`, Job/Hosea/Ezekiel conjectural/versional notes).
  -Note on **no Open ESV Footnote Dump:** Crossway does not publish an open machine-readable JSON of all ESV textual footnotes (`api.esv.org` requires a key and restricts bulk redistribution; STEPBible's `TTESV` provides word-alignment tags without Crossway's copyrighted English text). Therefore `build_dataset.py` should combine the open empirical datasets (`TAHOT`, `TAGNT`, `ETCBC/dss`, `INTF Liste`) with curated, cited textual-departure counts and spotlight verse records.
