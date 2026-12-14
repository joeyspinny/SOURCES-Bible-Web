import type {
  Manuscript,
  ManuscriptCoverage,
  ManuscriptTradition,
} from '../types/bible';
import type { PixelWitnessEntry } from '../hooks/usePixelLookup';
import type { ExactFolioHighlight } from '../data/scrollHighlights';
import type { IntermediarySourceBook } from '../data/intermediarySources';

/**
 * Canonical midpoint calendar years (negative = BCE, positive = CE)
 * for every manuscript and intermediary corpus in the dataset.
 */
const MANUSCRIPT_MID_YEARS: Record<string, number> = {
  'ketef-hinnom': -600,
  '4qexod-lev-f': -250,
  '4qsam-b': -250,
  'dead-sea-scrolls': -200,
  '4qqoh-a': -175,
  '4qjer-b': -175,
  '4qjer-d': -175,
  'nash-papyrus': -150,
  '4qps-a': -150,
  '4qxii-a': -150,
  '4qxii-b': -150,
  'p-rylands-458': -150,
  'septuagint-lxx': -150,
  '1qisa-a': -125,
  '6qpapkgs': -112,
  '4qgen-exod-a': -100,
  '4qpaleoexod-m': -100,
  '4qjosh-a': -100,
  '4qjob-a': -100,
  '4qdan-c': -100,
  '4qlxxlev-b': -100,
  '4qxii-c': -75,
  '1qisa-b': -50,
  '4qgen-g': -50,
  '4qdeut-q': -50,
  '4qjudg-a': -50,
  '4qruth-a': -50,
  '4qsam-a': -50,
  '4qezra': -50,
  '4qezek-a': -50,
  '4qdan-a': -50,
  'p-fouad-266': -50,
  '4qkgs': -38,
  '1qphab': -25,
  '11qpaleolev': -25,
  '4qnum-b': -25,
  '4qchr': -25,
  '4qprov-a': -25,
  '4qcant-b': -25,
  '4qlam': -15,
  '4qxii-g': -15,
  '11qps-a': 25,
  '11qtgjob': 35,
  '4qgen-b': 50,
  '4qdeut-j': 50,
  'mur-xii': 125,
  p52: 125,
  'chester-beatty-6': 150,
  p98: 175,
  p137: 190,
  p46: 200,
  p66: 200,
  p75: 200,
  'p64-p67': 200,
  p32: 200,
  'chester-beatty-9-10': 200,
  p23: 225,
  'chester-beatty-7': 225,
  p87: 238,
  p45: 250,
  p1: 250,
  p13: 250,
  p30: 250,
  p133: 250,
  p9: 250,
  p47: 275,
  p115: 275,
  p72: 300,
  'chester-beatty-4-5': 300,
  'codex-vaticanus': 325,
  'codex-sinaiticus': 350,
  'codex-bezae': 400,
  'codex-washingtonianus': 400,
  'codex-alexandrinus': 425,
  'codex-ephraemi': 450,
  'peshitta-5b1': 464,
  'codex-claromontanus': 550,
  'codex-ambrosianus-syriac': 600,
  'codex-amiatinus': 703,
  'minuscule-33': 850,
  'cairo-codex-prophets': 895,
  'aleppo-codex': 930,
  'damascus-pentateuch': 1000,
  'leningrad-codex': 1008,
  'abisha-scroll': 1150,
  'minuscule-2815': 1150,
  'english-lineage': 1526,
  'hebrew-lexicon': 1906,
  'greek-lexicon': 1921,
  bhs: 1967,
  na28: 2012,
};

const PRE_DSS_IDS = new Set(['ketef-hinnom', 'nash-papyrus']);
const DSS_PATTERN = /^(1q|4q(?!lxx)|6q|11q|mur-)/i;
const EARLY_NT_PAPYRUS_PATTERN = /^p\d+/i;

/**
 * Parse a human-readable dateDisplay string (e.g. "c. 125 BCE", "c. 325–350 CE",
 * "c. 3rd c. CE", "250 BCE – 68 CE") into an approximate midpoint calendar year.
 */
export function parseDateDisplayMidYear(dateDisplay?: string | null): number {
  if (!dateDisplay) return 9999;
  const raw = dateDisplay.trim();
  if (!raw) return 9999;

  // Mixed BCE – CE range (e.g. "250 BCE – 68 CE")
  const bceCeMatch = raw.match(/(\d{1,4})\s*BCE\s*[–-]\s*(\d{1,4})\s*CE/i);
  if (bceCeMatch) {
    const start = -Number(bceCeMatch[1]);
    const end = Number(bceCeMatch[2]);
    return Math.round((start + end) / 2);
  }

  // Century notations (e.g. "c. 1st c. BCE – 1st c. CE", "3rd c. CE", "c. 9th c. CE")
  const centuryMatches = Array.from(
    raw.matchAll(/(\d{1,2})(?:st|nd|rd|th)\s*c\.\s*(BCE|CE)?/gi),
  );
  if (centuryMatches.length > 0) {
    const fallbackEra = /\bBCE\b/i.test(raw) ? 'BCE' : 'CE';
    const years = centuryMatches.map((m) => {
      const cent = Number(m[1]);
      const era = (m[2] || fallbackEra).toUpperCase();
      const mid = (cent - 1) * 100 + 50;
      return era === 'BCE' ? -mid : mid;
    });
    const avg = years.reduce((a, b) => a + b, 0) / years.length;
    return Math.round(avg);
  }

  // Numeric year range or single year with BCE/CE
  const isBce = /\bBCE\b/i.test(raw);
  const nums = Array.from(raw.matchAll(/\b(\d{2,4})\b/g)).map((m) => Number(m[1]));
  if (nums.length > 0) {
    const first = nums[0];
    const second = nums.length > 1 && nums[1] >= first ? nums[1] : first;
    const mid = Math.round((first + second) / 2);
    return isBce ? -mid : mid;
  }

  return 9999;
}

/**
 * Returns the canonical midpoint calendar year (negative = BCE, positive = CE)
 * for any manuscript ID or dateDisplay string.
 */
export function getManuscriptMidYear(
  manuscriptId?: string | null,
  dateDisplay?: string | null,
): number {
  const id = (manuscriptId || '').trim().toLowerCase();
  if (id && id in MANUSCRIPT_MID_YEARS) {
    return MANUSCRIPT_MID_YEARS[id];
  }
  return parseDateDisplayMidYear(dateDisplay);
}

/**
 * True if the source belongs to the Dead Sea Scrolls (Qumran / Judean Desert Hebrew & Aramaic).
 */
export function isDeadSeaScrollSource(
  manuscriptId?: string | null,
  tradition?: ManuscriptTradition | string | null,
): boolean {
  if (tradition === 'dead_sea_scrolls') return true;
  const id = (manuscriptId || '').trim().toLowerCase();
  if (!id) return false;
  if (id === 'dead-sea-scrolls') return true;
  if (tradition && tradition !== 'dead_sea_scrolls') return false;
  return DSS_PATTERN.test(id);
}

/**
 * True if the source is an ultra-ancient manuscript predating the 4th-century uncial codices
 * (Ketef Hinnom, Nash Papyrus, Dead Sea Scrolls, 2nd–3rd c. NT Papyri, or early pre-320 CE LXX papyri).
 */
export function isUltraAncientSource(
  manuscriptId?: string | null,
  tradition?: ManuscriptTradition | string | null,
  dateDisplay?: string | null,
): boolean {
  const id = (manuscriptId || '').trim().toLowerCase();
  if (isDeadSeaScrollSource(id, tradition)) return true;
  if (tradition === 'pre_dss_hebrew' || tradition === 'nt_papyri') return true;
  if (PRE_DSS_IDS.has(id) || id === 'septuagint-lxx') return true;
  if (EARLY_NT_PAPYRUS_PATTERN.test(id)) return true;
  if (id === '4qlxxlev-b' || id === 'p-rylands-458' || id === 'p-fouad-266') return true;
  const mid = getManuscriptMidYear(id, dateDisplay);
  return mid < 320;
}

function getWitnessPrecisionTier(w: PixelWitnessEntry): number {
  if (w.precision === 'hand-verified-word') return 4;
  if (w.precision === 'kraken-ctc-verified') return 3;
  if (w.precision === 'word-exact') return 2;
  if (w.precision === 'cv-ocr-word') return 1;
  return 0;
}

function getWitnessPrecisionScore(w: PixelWitnessEntry): number {
  const precisionBonus = getWitnessPrecisionTier(w) * 100;
  const wordCount = Array.isArray(w.words) ? w.words.length : 0;
  return precisionBonus + wordCount;
}

/**
 * Returns all distinct column/folio entries in `rawWitnesses` that belong to
 * `manuscriptId` (e.g. Great Isaiah Scroll Col. 26 + Col. 27 when a verse
 * wraps across two scroll columns), deduplicating overlapping entries on the
 * exact same image.
 */
export function getSameManuscriptColumns(
  rawWitnesses: PixelWitnessEntry[],
  manuscriptId: string,
): PixelWitnessEntry[] {
  if (!Array.isArray(rawWitnesses) || rawWitnesses.length === 0 || !manuscriptId) return [];
  const targetId = manuscriptId.trim().toLowerCase();
  const byImage = new Map<string, PixelWitnessEntry>();
  for (const w of rawWitnesses) {
    if ((w.manuscriptId || '').trim().toLowerCase() !== targetId) continue;
    const imgKey = `${(w.imagePath || '').trim().toLowerCase()}|${(w.folio || '').trim().toLowerCase()}`;
    const existing = byImage.get(imgKey);
    if (!existing || getWitnessPrecisionScore(w) > getWitnessPrecisionScore(existing)) {
      byImage.set(imgKey, w);
    }
  }
  return Array.from(byImage.values());
}

/**
 * True if the manuscript is a Qumran / Judean Desert Dead Sea Scroll
 * (including Qumran Cave 4 Greek Septuagint fragment 4QLXXLev-b / 4Q120).
 */
export function isQumranManuscript(ms?: Manuscript | null): boolean {
  if (!ms) return false;
  if (isDeadSeaScrollSource(ms.id, ms.tradition)) return true;
  if (ms.id.trim().toLowerCase() === '4qlxxlev-b') return true;
  return false;
}

/**
 * Extracts a concise Qumran / Judean Desert discovery badge (e.g. "Qumran Cave 11",
 * "Qumran Cave 4", "Wadi Murabba'at") from a manuscript's discoveryLocation string.
 */
export function extractQumranCaveBadge(discoveryLocation?: string | null): string | null {
  if (!discoveryLocation) return null;
  const caveMatch = discoveryLocation.match(/Qumran\s+Cave\s+\d+[a-z]?/i);
  if (caveMatch) return caveMatch[0];
  const murMatch = discoveryLocation.match(/Wadi\s+Murabba['’]?at/i);
  if (murMatch) return murMatch[0];
  if (/Qumran/i.test(discoveryLocation)) return 'Qumran';
  return null;
}

function isPrimaryLanguageWitnessId(id: string, isOT: boolean): boolean {
  const norm = id.toLowerCase();
  if (isOT) {
    // Hebrew/Aramaic primary witnesses ahead of any Greek LXX if ever mixed
    if (
      norm === 'codex-vaticanus' ||
      norm === 'codex-sinaiticus' ||
      norm === 'codex-alexandrinus' ||
      norm === '4qlxxlev-b' ||
      norm === 'p-rylands-458' ||
      norm === 'p-fouad-266' ||
      norm.startsWith('chester-beatty-')
    ) {
      return false;
    }
    return true;
  }
  return true;
}

/**
 * Strictly orders primary-language exact-match pixel witnesses oldest extant source FIRST
 * (Ketef Hinnom / Nash Papyrus / Dead Sea Scrolls / 2nd–3rd c. NT Papyri ahead of
 * Codex Vaticanus, Codex Sinaiticus, and Leningrad Codex), deduplicating redundant
 * entries with the same manuscriptId while preserving the starting column on
 * multi-column scroll splits (e.g. 1QIsa-a Col. 26 before Col. 27 on Isaiah 33:1).
 */
export function sortPixelWitnessesOldestFirst(
  witnesses: PixelWitnessEntry[],
  isOT: boolean,
): PixelWitnessEntry[] {
  if (!Array.isArray(witnesses) || witnesses.length === 0) return [];

  const byId = new Map<string, PixelWitnessEntry>();
  for (const w of witnesses) {
    const key = (w.manuscriptId || '').trim().toLowerCase();
    const existing = byId.get(key);
    if (!existing) {
      byId.set(key, w);
      continue;
    }
    const sameImage =
      (existing.imagePath || '').trim().toLowerCase() ===
      (w.imagePath || '').trim().toLowerCase();
    const tierDiff = getWitnessPrecisionTier(w) - getWitnessPrecisionTier(existing);
    if (tierDiff > 0 || (sameImage && getWitnessPrecisionScore(w) > getWitnessPrecisionScore(existing))) {
      byId.set(key, w);
    }
  }

  return Array.from(byId.values()).sort((a, b) => {
    const aPrimary = isPrimaryLanguageWitnessId(a.manuscriptId, isOT);
    const bPrimary = isPrimaryLanguageWitnessId(b.manuscriptId, isOT);
    if (aPrimary !== bPrimary) return aPrimary ? -1 : 1;

    const aYear = getManuscriptMidYear(a.manuscriptId, a.dateDisplay);
    const bYear = getManuscriptMidYear(b.manuscriptId, b.dateDisplay);
    if (aYear !== bYear) return aYear - bYear;

    // Prefer higher precision / richer word alignments when dates tie (e.g. P66 vs P75 at c. 200 CE)
    const scoreDiff = getWitnessPrecisionScore(b) - getWitnessPrecisionScore(a);
    if (scoreDiff !== 0) return scoreDiff;

    return a.manuscriptId.localeCompare(b.manuscriptId);
  });
}

/**
 * Sorts ExactFolioHighlight fallbacks oldest extant source first, deduplicating by manuscriptId.
 */
export function sortExactHighlightsOldestFirst(
  highlights: ExactFolioHighlight[],
  manuscriptsById: Map<string, Manuscript>,
): ExactFolioHighlight[] {
  if (!Array.isArray(highlights) || highlights.length === 0) return [];
  const byId = new Map<string, ExactFolioHighlight>();
  for (const h of highlights) {
    const existing = byId.get(h.manuscriptId);
    if (!existing || h.regions.length > existing.regions.length) {
      byId.set(h.manuscriptId, h);
    }
  }
  return Array.from(byId.values()).sort((a, b) => {
    const msA = manuscriptsById.get(a.manuscriptId);
    const msB = manuscriptsById.get(b.manuscriptId);
    const yA = msA?.dateMidYear ?? getManuscriptMidYear(a.manuscriptId, msA?.dateDisplay);
    const yB = msB?.dateMidYear ?? getManuscriptMidYear(b.manuscriptId, msB?.dateDisplay);
    if (yA !== yB) return yA - yB;
    return a.manuscriptId.localeCompare(b.manuscriptId);
  });
}

// ---------------------------------------------------------------------------
// Accurate Chapter + Verse-Range Coverage Matching
// ---------------------------------------------------------------------------

const BOOK_PREFIX_PATTERN =
  /^(?:(?:1|2|3)\s*)?(?:gen(?:esis)?|exod(?:us)?|lev(?:iticus)?|num(?:bers)?|deut(?:eronomy)?|josh(?:ua)?|judg(?:es)?|ruth|sam(?:uel)?|kgs|kings|chr(?:onicles)?|ezra|neh(?:emiah)?|esth(?:er)?|job|ps(?:alms?)?|prov(?:erbs)?|eccl(?:esiastes)?|qoh(?:eleth)?|song(?:\s+of\s+solomon)?|cant(?:icles)?|isa(?:iah)?|jer(?:emiah)?|lam(?:entations)?|ezek(?:iel)?|dan(?:iel)?|hos(?:ea)?|joel|amos|obad(?:iah)?|jonah|mic(?:ah)?|nah(?:um)?|hab(?:akkuk)?|zeph(?:aniah)?|hag(?:gai)?|zech(?:ariah)?|mal(?:achi)?|matt(?:hew)?|mark|luke|john|acts|rom(?:ans)?|cor(?:inthians)?|gal(?:atians)?|eph(?:esians)?|phil(?:ippians)?|col(?:ossians)?|thess(?:alonians)?|tim(?:othy)?|titus|phlm|philemon|heb(?:rews)?|jas|james|pet(?:er)?|jude|rev(?:elation)?)\.?\s+/i;

function toVerseOrderKey(ch: number, vs: number): number {
  return ch * 1000 + vs;
}

function parseSingleRangeSegment(
  segment: string,
  defaultChapter: number,
  hasChapterContext = true,
): {
  startKey: number;
  endKey: number;
  endChapter: number;
  isChapterRange: boolean;
} | null {
  const raw = segment.trim();
  if (!raw) return null;

  const hasBookPrefix = BOOK_PREFIX_PATTERN.test(raw);
  const cleaned = raw
    .replace(BOOK_PREFIX_PATTERN, '')
    .replace(/\bch(?:ap(?:ters?)?|\.)?\s*/i, '')
    .trim();
  if (!cleaned) return null;

  // Segment without colon: either a book-prefixed chapter range (e.g. "Ps 93-150", "Isa 40")
  // or a verse-only continuation within defaultChapter (e.g. "13-22", "6-7", "12")
  if (!cleaned.includes(':')) {
    const numRange = cleaned.match(/^(\d{1,3})[a-z]?\s*[–—-]\s*(\d{1,3}|end)[a-z]?$/i);
    if (numRange) {
      const n1 = Number(numRange[1]);
      const n2 = numRange[2].toLowerCase() === 'end' ? 999 : Number(numRange[2]);
      if (hasBookPrefix || (!hasChapterContext && /^ch/i.test(raw))) {
        return {
          startKey: toVerseOrderKey(n1, 1),
          endKey: toVerseOrderKey(n2, 999),
          endChapter: n2,
          isChapterRange: true,
        };
      }
      return {
        startKey: toVerseOrderKey(defaultChapter, n1),
        endKey: toVerseOrderKey(defaultChapter, n2),
        endChapter: defaultChapter,
        isChapterRange: false,
      };
    }

    const singleNum = cleaned.match(/^(\d{1,3})[a-z]?$/i);
    if (singleNum) {
      const n = Number(singleNum[1]);
      if (hasBookPrefix) {
        return {
          startKey: toVerseOrderKey(n, 1),
          endKey: toVerseOrderKey(n, 999),
          endChapter: n,
          isChapterRange: true,
        };
      }
      return {
        startKey: toVerseOrderKey(defaultChapter, n),
        endKey: toVerseOrderKey(defaultChapter, n),
        endChapter: defaultChapter,
        isChapterRange: false,
      };
    }
    return null;
  }

  // Range with at least one colon:
  // Examples: "1:1-66:end", "Isa 7:20-66:24", "18:31-33", "23:7", "1:1-13:end"
  const parts = cleaned.split(/\s*[–—-]\s*/);
  const left = parts[0]?.trim() || '';
  const right = parts[1]?.trim() || '';

  let startCh = defaultChapter;
  let startVs = 1;
  const leftCv = left.match(/^(\d{1,3}):(\d{1,3})[a-z]?$/i);
  const leftV = left.match(/^(\d{1,3})[a-z]?$/i);
  if (leftCv) {
    startCh = Number(leftCv[1]);
    startVs = Number(leftCv[2]);
  } else if (leftV) {
    startCh = defaultChapter;
    startVs = Number(leftV[1]);
  } else {
    return null;
  }

  if (!right) {
    return {
      startKey: toVerseOrderKey(startCh, startVs),
      endKey: toVerseOrderKey(startCh, startVs),
      endChapter: startCh,
      isChapterRange: false,
    };
  }

  let endCh = startCh;
  let endVs = startVs;
  const rightCv = right.match(/^(\d{1,3}):(\d{1,3}|end)[a-z]?$/i);
  const rightV = right.match(/^(\d{1,3}|end)[a-z]?$/i);
  if (rightCv) {
    endCh = Number(rightCv[1]);
    endVs = rightCv[2].toLowerCase() === 'end' ? 999 : Number(rightCv[2]);
  } else if (rightV) {
    endCh = startCh;
    endVs = rightV[1].toLowerCase() === 'end' ? 999 : Number(rightV[1]);
  }

  return {
    startKey: toVerseOrderKey(startCh, startVs),
    endKey: toVerseOrderKey(endCh, endVs),
    endChapter: endCh,
    isChapterRange: false,
  };
}

function matchesVerseRangeList(
  rangeText: string,
  chapter: number,
  verse: number,
): boolean {
  const targetKey = toVerseOrderKey(chapter, verse);

  // Check explicit exclusion clauses like "(missing 7:53-8:11)" or "(omits 7:53-8:11)"
  const omissionMatches = Array.from(
    rangeText.matchAll(/\((?:missing|omits)\s+([^)]+)\)/gi),
  );
  for (const om of omissionMatches) {
    const omSegs = om[1].split(/[,;]+/).map((s) => s.trim());
    let curCh = chapter;
    let hasChCtx = false;
    for (const seg of omSegs) {
      const parsed = parseSingleRangeSegment(seg, curCh, hasChCtx);
      if (parsed) {
        curCh = parsed.endChapter;
        hasChCtx = true;
        if (targetKey >= parsed.startKey && targetKey <= parsed.endKey) {
          return false;
        }
      }
    }
  }

  // Strip parenthetical annotations before parsing positive ranges
  const stripped = rangeText.replace(/\([^)]*\)/g, '').trim();
  if (!stripped || !/\d/.test(stripped)) return true;

  const segments = stripped
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  let currentChapter = chapter;
  let hasChapterContext = false;
  for (const seg of segments) {
    const parsed = parseSingleRangeSegment(seg, currentChapter, hasChapterContext);
    if (!parsed) continue;
    currentChapter = parsed.endChapter;
    hasChapterContext = true;

    if (targetKey >= parsed.startKey && targetKey <= parsed.endKey) {
      return true;
    }
  }

  return false;
}

function isExplicitlyOmittedInRangeText(
  rangeText: string,
  chapter: number,
  verse: number,
): boolean {
  const targetKey = toVerseOrderKey(chapter, verse);
  const omissionMatches = Array.from(
    rangeText.matchAll(/\((?:missing|omits)\s+([^)]+)\)/gi),
  );
  for (const om of omissionMatches) {
    const omSegs = om[1].split(/[,;]+/).map((s) => s.trim());
    let curCh = chapter;
    let hasChCtx = false;
    for (const seg of omSegs) {
      const parsed = parseSingleRangeSegment(seg, curCh, hasChCtx);
      if (parsed) {
        curCh = parsed.endChapter;
        hasChCtx = true;
        if (targetKey >= parsed.startKey && targetKey <= parsed.endKey) {
          return true;
        }
      }
    }
  }
  return false;
}

export function doesCoverageAttestVerse(
  cov: ManuscriptCoverage,
  chapter: number,
  verse: number,
): boolean {
  if (Array.isArray(cov.chapters) && cov.chapters.length > 0) {
    if (!cov.chapters.includes(chapter)) {
      return false;
    }
  }

  if (!Array.isArray(cov.verseRanges) || cov.verseRanges.length === 0) {
    return true;
  }

  // Check omissions across ALL verseRanges entries first (e.g. P66 lists "(missing 7:53-8:11)" on its 3rd segment)
  for (const rangeStr of cov.verseRanges) {
    if (isExplicitlyOmittedInRangeText(rangeStr, chapter, verse)) {
      return false;
    }
  }

  for (const rangeStr of cov.verseRanges) {
    if (matchesVerseRangeList(rangeStr, chapter, verse)) {
      return true;
    }
  }

  return false;
}

/**
 * Checks coverage (`chapters` & `verseRanges`) in `manuscripts` to find every
 * Dead Sea Scroll, Pre-DSS Hebrew witness, and early pre-350 CE manuscript
 * (early NT papyri & early pre-320 CE LXX papyri) attesting that exact verse,
 * sorted strictly oldest-first.
 */
export function getEarliestAttestingManuscriptsForVerse(
  bookId: string,
  chapter: number,
  verse: number,
  manuscripts: Manuscript[],
): Manuscript[] {
  if (!bookId || !Array.isArray(manuscripts) || manuscripts.length === 0) {
    return [];
  }
  const targetBook = bookId.trim().toLowerCase();

  const matches: Manuscript[] = [];
  for (const ms of manuscripts) {
    const midYear =
      typeof ms.dateMidYear === 'number' && Number.isFinite(ms.dateMidYear)
        ? ms.dateMidYear
        : getManuscriptMidYear(ms.id, ms.dateDisplay);

    const isEarlyTradition =
      ms.tradition === 'pre_dss_hebrew' ||
      ms.tradition === 'dead_sea_scrolls' ||
      ms.tradition === 'nt_papyri' ||
      (ms.tradition === 'septuagint' && midYear < 320);

    if (!isEarlyTradition) {
      continue;
    }

    const cov = ms.coverage.find((c) => c.bookId.toLowerCase() === targetBook);
    if (!cov) continue;

    if (doesCoverageAttestVerse(cov, chapter, verse)) {
      matches.push(ms);
    }
  }

  return matches.sort((a, b) => {
    const yA =
      typeof a.dateMidYear === 'number' && Number.isFinite(a.dateMidYear)
        ? a.dateMidYear
        : getManuscriptMidYear(a.id, a.dateDisplay);
    const yB =
      typeof b.dateMidYear === 'number' && Number.isFinite(b.dateMidYear)
        ? b.dateMidYear
        : getManuscriptMidYear(b.id, b.dateDisplay);
    if (yA !== yB) return yA - yB;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Pins Dead Sea Scrolls, Pre-DSS Hebrew, and earliest NT papyri leftmost on the
 * Contributing Sources Bookshelf, followed strictly chronologically oldest-first.
 */
export function sortBookshelfSourcesOldestFirst(
  sources: IntermediarySourceBook[],
): IntermediarySourceBook[] {
  if (!Array.isArray(sources) || sources.length === 0) return [];

  const getShelfTier = (src: IntermediarySourceBook): number => {
    const id = src.id.toLowerCase();
    if (PRE_DSS_IDS.has(id) || isDeadSeaScrollSource(id)) return 0;
    if (EARLY_NT_PAPYRUS_PATTERN.test(id) && id !== 'p-rylands-458' && id !== 'p-fouad-266') {
      return 0;
    }
    if (id === 'septuagint-lxx' || id === 'p-rylands-458' || id === 'p-fouad-266' || id === '4qlxxlev-b') {
      return 1;
    }
    if (src.category === 'codex') return 2;
    if (src.category === 'translation') return 3;
    if (src.category === 'lexicon') return 4;
    return 5; // critical_edition
  };

  return [...sources].sort((a, b) => {
    const tierA = getShelfTier(a);
    const tierB = getShelfTier(b);
    if (tierA !== tierB) return tierA - tierB;

    const yA = getManuscriptMidYear(a.id, a.dateDisplay);
    const yB = getManuscriptMidYear(b.id, b.dateDisplay);
    if (yA !== yB) return yA - yB;

    return a.id.localeCompare(b.id);
  });
}

export interface WitnessPriorityBadge {
  kind: 'pre-dss' | 'dss' | 'papyrus' | 'early-lxx';
  shortTag: string;
  badgeText: string;
  tabBadgeText: string;
}

export function getWitnessPriorityBadge(
  manuscriptId?: string | null,
  tradition?: ManuscriptTradition | string | null,
  dateDisplay?: string | null,
): WitnessPriorityBadge | null {
  const id = (manuscriptId || '').trim().toLowerCase();
  if (!id) return null;
  const dateSuffix = dateDisplay ? ` · ${dateDisplay}` : '';

  if (tradition === 'pre_dss_hebrew' || PRE_DSS_IDS.has(id)) {
    return {
      kind: 'pre-dss',
      shortTag: 'Pre-DSS Hebrew',
      badgeText: `★ PRE-DSS HEBREW${dateSuffix}`,
      tabBadgeText: '★ PRE-DSS',
    };
  }
  if (isDeadSeaScrollSource(id, tradition)) {
    return {
      kind: 'dss',
      shortTag: 'Dead Sea Scroll',
      badgeText: `★ DEAD SEA SCROLL${dateSuffix}`,
      tabBadgeText: '★ DSS',
    };
  }
  if (tradition === 'nt_papyri' || (EARLY_NT_PAPYRUS_PATTERN.test(id) && !id.startsWith('p-'))) {
    return {
      kind: 'papyrus',
      shortTag: 'Early NT Papyrus',
      badgeText: `★ EARLY PAPYRUS${dateSuffix}`,
      tabBadgeText: '★ PAPYRUS',
    };
  }
  const mid = getManuscriptMidYear(id, dateDisplay);
  if (
    (tradition === 'septuagint' ||
      id === 'septuagint-lxx' ||
      id === '4qlxxlev-b' ||
      id === 'p-rylands-458' ||
      id === 'p-fouad-266' ||
      id.startsWith('chester-beatty-')) &&
    mid < 320
  ) {
    return {
      kind: 'early-lxx',
      shortTag: 'Early Septuagint Papyrus',
      badgeText: `★ EARLY PAPYRUS (LXX)${dateSuffix}`,
      tabBadgeText: '★ EARLY LXX',
    };
  }
  return null;
}

/**
 * Formats a human-readable age advantage label, e.g.
 * "~1,130 yrs older than Leningrad Codex" or "~140 yrs older than Codex Vaticanus".
 */
export function formatAgeAdvantageLabel(
  olderMidYear: number,
  baselineMidYear: number,
  baselineName: string,
): string | null {
  if (!Number.isFinite(olderMidYear) || !Number.isFinite(baselineMidYear)) return null;
  if (olderMidYear >= baselineMidYear) return null;

  const crossedZero = olderMidYear < 0 && baselineMidYear > 0 ? 1 : 0;
  const rawDiff = baselineMidYear - olderMidYear - crossedZero;
  if (rawDiff < 15) return null;

  const rounded = rawDiff >= 100 ? Math.round(rawDiff / 10) * 10 : Math.round(rawDiff / 5) * 5;
  const displayYears = (rounded > 0 ? rounded : rawDiff).toLocaleString();
  return `~${displayYears} yrs older than ${baselineName}`;
}
