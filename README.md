# Where did it come from Bible (Desktop Archival Web App)

Museum-archival interactive explorer of the ancient manuscripts, textual traditions, and translation history behind all 66 books of the Bible—prioritizing the **Dead Sea Scrolls** and oldest surviving witnesses first.

## Features
- **3D Canon Atlas & Single-View Zoom Explorer**: Explore all 66 books, source composition %, languages, median age of oldest extant witnesses, and 9 ancient scroll traditions.
- **Exact-Pixel Manuscript Word Provenance**: Inspect 616,073 word bounding boxes across 1,545 local high-resolution manuscript folios—led by all **54 columns of the Great Isaiah Scroll (`1QIsaᵃ`, c. 125 BCE)**, early NT papyri (`P52`, `P66`, `P46`, `P75`), Ketef Hinnom, Nash Papyrus, Codex Vaticanus, Codex Sinaiticus, and the Leningrad Codex.
- **Dead Sea Scrolls & Oldest-Source Priority**: Automatic oldest-first witness sorting, **Earliest Surviving Source** priority callouts, Exact-Match-Only photography, and an oldest-first **Contributing Sources Bookshelf** with standalone book details.
- **19,570-Lemma Lexicon & Verbatim Historical English Translations**: Word-level Hebrew/Aramaic/Greek definitions plus Tyndale 1526, Geneva 1599, KJV 1611, YLT 1862, and ASV 1901 verse comparisons.
- **How We Got the Bible**: 8-era historical narrative and interactive 84-manuscript catalog.

## Run Locally
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
```

## GitHub Pages (1-Step Auto-Deploy)
This repository includes [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml), which builds a 100% static, subpath-safe bundle (`VITE_BASE_PATH="/<repo>/"`) with zero backend dependencies on every push to `main`.

1. On GitHub, open **Settings -> Pages -> Source: GitHub Actions**.
2. Push to `main` (or trigger **Actions -> Deploy to GitHub Pages -> Run workflow**) to publish at `https://<user>.github.io/<repo>/` (e.g. `https://joeyspinny.github.io/SOURCES-Bible-Web/`).

