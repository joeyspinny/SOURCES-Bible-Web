import React, { useEffect, useMemo, useRef, useState } from 'react';
import { assetUrl } from '../utils/assetUrl';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  GitCompare,
  HelpCircle,
  KeyRound,
  ScrollText,
  Search,
  Sparkles,
  X,
  ZoomOut,
} from 'lucide-react';
import type {
  BookAnalysis,
  BookCategory,
  ChapterOldestSource,
  Manuscript,
  ManuscriptTradition,
  VerseProvenance,
  VerseScrollWitness,
  VerseTranslationStep,
} from '../types/bible';
import { TRADITION_META, getTraditionColor, getTraditionLabel } from '../constants/traditions';
import {
  DEFAULT_TRANSLATIONS,
  useBibleManifest,
  useBookText,
  useOriginalBookText,
} from '../hooks/useBibleText';
import {
  ESV_COPYRIGHT_NOTICE,
  ESV_ORG_URL,
  requestOpenEsvModal,
} from '../utils/esvApi';
import { getExactFolioHighlightsForVerse } from '../data/scrollHighlights';
import { VerseScrollFlowInspector } from './VerseScrollFlowInspector';
import '../styles/canonZoom.css';

export interface CanonZoomExplorerProps {
  books: BookAnalysis[];
  manuscripts: Manuscript[];
  manuscriptsById: Map<string, Manuscript>;
  verseProvenances: VerseProvenance[];
  initialBookId?: string | null;
  translationId?: string;
  onChangeTranslation?: (id: string) => void;
  onOpenEsvModal?: () => void;
  onSelectManuscript: (manuscriptId: string) => void;
  onSelectTradition: (tradition: ManuscriptTradition) => void;
  onOpenBookFlow: (bookId: string) => void;
}

type ZoomDepth = 1 | 2 | 3 | 4;
type PreservationBadgeKind = 'intact' | 'fragmentary' | 'damaged' | 'variant';

interface ShelfDefinition {
  id: string;
  label: string;
  subtitle: string;
  categories: BookCategory[];
  wide?: boolean;
}

interface LayTermItem {
  term: string;
  definition: string;
}

interface DisplaySourceCard {
  manuscriptId: string | null;
  label: string;
  siglum: string;
  tradition: ManuscriptTradition;
  dateDisplay: string;
  ageYears2026: number;
  language: string;
  script: string | null;
  imagePath: string | null;
  badgeKind: PreservationBadgeKind;
  badgeLabel: string;
  alignmentNote: string | null;
  readingOriginal: string | null;
  readingEnglish: string | null;
  notes: string;
}

const OT_SHELVES: ShelfDefinition[] = [
  { id: 'law', label: 'Law (Torah)', subtitle: 'Genesis – Deuteronomy', categories: ['Pentateuch'] },
  { id: 'history', label: 'History', subtitle: 'Joshua – Esther', categories: ['Historical'] },
  {
    id: 'poetry',
    label: 'Poetry & Wisdom',
    subtitle: 'Job – Song of Solomon',
    categories: ['Wisdom & Poetry'],
  },
  {
    id: 'prophets',
    label: 'Prophets',
    subtitle: 'Major & Minor Prophets (Isaiah – Malachi)',
    categories: ['Major Prophets', 'Minor Prophets'],
    wide: true,
  },
];

const NT_SHELVES: ShelfDefinition[] = [
  { id: 'gospels', label: 'Gospels', subtitle: 'Matthew – John', categories: ['Gospels'] },
  { id: 'acts', label: 'Acts', subtitle: 'Early Church History', categories: ['Acts'] },
  {
    id: 'paul',
    label: "Paul's Letters",
    subtitle: 'Romans – Philemon',
    categories: ['Pauline Epistles'],
    wide: true,
  },
  {
    id: 'general',
    label: 'General Letters',
    subtitle: 'Hebrews – Jude',
    categories: ['General Epistles'],
  },
  { id: 'revelation', label: 'Revelation', subtitle: 'Apocalyptic Vision', categories: ['Apocalyptic'] },
];

const ICONIC_BOOKS: Array<{ id: string; hook: string }> = [
  { id: 'isaiah', hook: 'Complete Dead Sea Scroll' },
  { id: 'psalms', hook: 'Qumran Psalms Scroll' },
  { id: '1-samuel', hook: 'DSS vs. Masoretic clues' },
  { id: 'john', hook: 'Earliest NT papyrus (𝔓52)' },
  { id: 'romans', hook: 'c. 200 CE Paul codex (𝔓46)' },
  { id: 'revelation', hook: 'Papyri & Great Uncials' },
];

const PLAIN_ENGLISH_TERMS: LayTermItem[] = [
  {
    term: 'Scroll vs. Codex',
    definition:
      'A scroll is a long rolled sheet of leather or papyrus; a codex is an early bound book with pages you can flip—pioneered by early Christians.',
  },
  {
    term: 'Masoretic Text',
    definition:
      'The carefully guarded Hebrew Old Testament copied by Jewish scholars (Masoretes) around 900–1000 CE, who added vowel marks and letter counts.',
  },
  {
    term: 'Dead Sea Scrolls',
    definition:
      'Jewish scrolls hidden in Judean desert caves at Qumran (c. 250 BCE – 68 CE) and found in 1947—1,000 years older than medieval copies.',
  },
  {
    term: 'Septuagint',
    definition:
      'The ancient Greek translation of the Old Testament made by Jewish scholars in Egypt starting around 250 BCE, often quoted in the New Testament.',
  },
  {
    term: 'Papyrus',
    definition:
      'Ancient writing sheets pressed from Nile River reeds. Fragile in damp climates, yet preserved for nearly 2,000 years in dry Egyptian sand.',
  },
  {
    term: 'Uncial',
    definition:
      'Ancient Greek books written entirely in stately capital letters without spaces between words (like 4th-century Codex Sinaiticus and Vaticanus).',
  },
  {
    term: 'Lacuna / Assumption',
    definition:
      'A lacuna is a physical hole or torn edge where ink is missing; an editorial assumption is where scholars transparently reconstruct or weigh variants.',
  },
];

const PRESERVATION_BADGE_LABELS: Record<PreservationBadgeKind, string> = {
  intact: 'Intact',
  fragmentary: 'Fragmentary',
  damaged: 'Damaged / Missing Line',
  variant: 'Variant Wording',
};

const CONFIDENCE_PLAIN_LABELS: Record<VerseProvenance['confidenceLevel'], string> = {
  high: 'High Scholarly Consensus',
  moderate: 'Moderate Consensus',
  disputed: 'Active Scholarly Discussion',
  conjectural: 'Careful Reconstruction',
};

const DEPTH_LABELS: Record<ZoomDepth, string> = {
  1: 'Level 1 of 4: Whole Bible',
  2: 'Level 2 of 4: Book',
  3: 'Level 3 of 4: Chapter',
  4: 'Level 4 of 4: Verse & Original Sources',
};

const DISCOVERY_KEYWORDS = [
  'dss',
  'dead sea',
  'qumran',
  '1qisa',
  '4q',
  '11q',
  'sinaiticus',
  'vaticanus',
  'alexandrinus',
  'papyr',
  'p52',
  'p46',
  'p66',
  'p75',
  'discover',
  'chester beatty',
  'bodmer',
  'aleph',
];

function normalizeSearchText(value: string): string {
  return value
    .replace(/𝔓/g, 'p')
    .replace(/ᵠ/g, 'q')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function getAgeTint(ageYears: number | undefined): string | undefined {
  if (!ageYears || Number.isNaN(ageYears)) return undefined;
  const minAge = 1000;
  const maxAge = 2650;
  const t = Math.max(0, Math.min(1, (ageYears - minAge) / (maxAge - minAge)));
  const r = Math.round(250 + (227 - 250) * t);
  const g = Math.round(247 + (200 - 247) * t);
  const b = Math.round(241 + (165 - 241) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

function getPrimaryTradition(
  book: BookAnalysis,
  oldestMs: Manuscript | undefined
): ManuscriptTradition {
  const ranked = [...book.sourcePercentages]
    .filter((s) => s.tradition !== 'editorial_assumption')
    .sort((a, b) => b.percentage - a.percentage);
  if (ranked.length > 0 && ranked[0].tradition !== 'editorial_assumption') {
    return ranked[0].tradition;
  }
  return oldestMs?.tradition ?? (book.testament === 'OT' ? 'masoretic' : 'alexandrian_uncials');
}

function buildLaySurvivalSummary(book: BookAnalysis, oldestMs: Manuscript | undefined): string {
  const langs = book.languages.map((l) => l.language).join(' and ');
  const oldestPiece = oldestMs
    ? `${oldestMs.name} (${oldestMs.siglum}, ${oldestMs.dateDisplay})`
    : `surviving copies from ${book.oldestSourceDateDisplay}`;
  const ageStr = Math.round(book.oldestSourceAgeYears).toLocaleString();
  const baseSummary = book.textualAssumptionsSummary.summary;
  const firstSentence = `Originally written in ${langs}, ${book.name} survives today in ${book.manuscriptIds.length} cataloged ancient manuscripts—the oldest dating back ~${ageStr} years to ${oldestPiece}.`;
  return `${firstSentence} ${baseSummary}`;
}

function verseMatchesChapterNumber(v: VerseProvenance, chapter: number, num: number): boolean {
  const end = v.verseEnd;
  if (v.chapter === chapter) {
    if (end === undefined || end >= v.verse) {
      return num >= v.verse && num <= (end ?? v.verse);
    }
    return num >= v.verse;
  }
  if (v.chapter + 1 === chapter && end !== undefined && end < v.verse) {
    return num <= end;
  }
  return false;
}

function getSpotlightTag(v: VerseProvenance): { label: string; tone: 'assumption' | 'dss' | 'papyri' | 'consensus' } {
  if (v.hasTextualAssumption) {
    return { label: 'Textual assumption / reconstruction', tone: 'assumption' };
  }
  if (v.originalScrolls.some((w) => w.tradition === 'dead_sea_scrolls')) {
    return { label: 'Dead Sea Scroll witness', tone: 'dss' };
  }
  if (v.originalScrolls.some((w) => w.tradition === 'nt_papyri')) {
    return { label: 'Earliest NT papyrus', tone: 'papyri' };
  }
  return { label: 'Unanimous ancient witness', tone: 'consensus' };
}

function isDiscoveryTimelineStep(step: VerseTranslationStep): boolean {
  const text = `${step.version} ${step.textualChoiceNote}`.toLowerCase();
  return DISCOVERY_KEYWORDS.some((kw) => text.includes(kw));
}

function buildBookTranslationTimeline(book: BookAnalysis): VerseTranslationStep[] {
  if (book.testament === 'OT') {
    return [
      {
        version: 'William Tyndale & Coverdale',
        year: 1535,
        rendering: '',
        textualChoiceNote:
          'First English Old Testament translations printed from early Renaissance Hebrew and Latin editions.',
      },
      {
        version: 'King James Version (KJV)',
        year: 1611,
        rendering: '',
        textualChoiceNote:
          'Translated directly from medieval Masoretic Hebrew manuscripts—336 years before the Dead Sea Scrolls were found.',
      },
      {
        version: 'American Standard Version (ASV)',
        year: 1901,
        rendering: '',
        textualChoiceNote:
          'Refined Hebrew phrasing closely following the Masoretic Text while beginning to note ancient Greek comparisons.',
      },
      {
        version: 'Revised Standard Version (RSV)',
        year: 1952,
        rendering: '',
        textualChoiceNote:
          'First major English translation shaped by the 1947 discovery of the Dead Sea Scrolls alongside the Septuagint.',
      },
      {
        version: 'English Standard Version (ESV)',
        year: 2016,
        rendering: '',
        textualChoiceNote:
          'Anchored in the Masoretic Text (BHS) while transparently footnoting older Dead Sea Scroll and Greek Septuagint readings.',
      },
    ];
  }

  return [
    {
      version: 'William Tyndale New Testament',
      year: 1526,
      rendering: '',
      textualChoiceNote:
        'First printed English New Testament, translated from a handful of late medieval Byzantine Greek manuscripts.',
    },
    {
      version: 'King James Version (KJV)',
      year: 1611,
      rendering: '',
      textualChoiceNote:
        'Followed those medieval Byzantine Greek copies before 4th-century parchment Bibles or 2nd-century papyri were rediscovered.',
    },
    {
      version: 'Revised Version / ASV',
      year: 1901,
      rendering: '',
      textualChoiceNote:
        'Updated using the newly studied 4th-century Great Uncials (Codex Sinaiticus and Codex Vaticanus).',
    },
    {
      version: 'Revised Standard Version (RSV)',
      year: 1946,
      rendering: '',
      textualChoiceNote:
        'Incorporated 20th-century Egyptian papyrus discoveries (Chester Beatty & Rylands papyri) from the 2nd–3rd centuries.',
    },
    {
      version: 'English Standard Version (ESV)',
      year: 2016,
      rendering: '',
      textualChoiceNote:
        'Essentially literal translation based on the Nestle-Aland NA28 / UBS5 critical Greek text weighing the earliest papyri and uncials.',
    },
  ];
}

export const CanonZoomExplorer: React.FC<CanonZoomExplorerProps> = ({
  books,
  manuscripts,
  manuscriptsById,
  verseProvenances,
  initialBookId = null,
  translationId,
  onChangeTranslation,
  onOpenEsvModal,
  onSelectManuscript,
  onSelectTradition,
  onOpenBookFlow,
}) => {
  const booksMap = useMemo(() => {
    const map = new Map<string, BookAnalysis>();
    for (const b of books) map.set(b.id, b);
    return map;
  }, [books]);

  const [localTranslationId, setLocalTranslationId] = useState<string>('esv');
  const activeTranslationId = translationId ?? localTranslationId;
  const handleTranslationChange = onChangeTranslation ?? setLocalTranslationId;
  const openEsvModal = onOpenEsvModal ?? requestOpenEsvModal;

  const [depth, setDepth] = useState<ZoomDepth>(() =>
    initialBookId && books.some((b) => b.id === initialBookId) ? 2 : 1
  );
  const [selectedBookId, setSelectedBookId] = useState<string | null>(() =>
    initialBookId && books.some((b) => b.id === initialBookId) ? initialBookId : null
  );
  const [selectedChapter, setSelectedChapter] = useState<number>(1);
  const [selectedVerseNumber, setSelectedVerseNumber] = useState<number>(1);
  const [selectedVerseId, setSelectedVerseId] = useState<string | null>(null);

  const [zoomDirection, setZoomDirection] = useState<'in' | 'out'>('in');
  const [showTerms, setShowTerms] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [verseJumpText, setVerseJumpText] = useState<string>('1');
  const [compareReadingsMode, setCompareReadingsMode] = useState<boolean>(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const rootRef = useRef<HTMLDivElement | null>(null);
  const prevInitialBookIdRef = useRef<string | null | undefined>(initialBookId);

  const { manifest } = useBibleManifest();
  const availableTranslations = manifest?.translations ?? DEFAULT_TRANSLATIONS;
  const {
    chapters: bookTextChapters,
    loading: bookTextLoading,
    error: bookTextError,
    isEsvLive,
    isEsvFallback,
    esvError,
    hasEsvKey,
  } = useBookText(
    selectedBookId && depth >= 3 ? selectedBookId : null,
    activeTranslationId,
    selectedChapter
  );
  const { chapters: originalBookChapters } = useOriginalBookText(
    selectedBookId && depth === 4 ? selectedBookId : null,
    selectedChapter
  );

  const activeTranslationMeta = useMemo(() => {
    return (
      availableTranslations.find((t) => t.id === activeTranslationId) ??
      availableTranslations[0] ??
      null
    );
  }, [activeTranslationId, availableTranslations]);

  const translationShortLabel = isEsvLive
    ? 'ESV'
    : isEsvFallback
      ? 'BSB'
      : activeTranslationMeta?.shortName ?? activeTranslationId.toUpperCase();

  useEffect(() => {
    if (initialBookId !== prevInitialBookIdRef.current) {
      prevInitialBookIdRef.current = initialBookId;
      if (initialBookId && booksMap.has(initialBookId)) {
        setZoomDirection('in');
        setSelectedBookId(initialBookId);
        setSelectedChapter(1);
        setSelectedVerseNumber(1);
        setSelectedVerseId(null);
        setCompareReadingsMode(false);
        setDepth(2);
      }
    }
  }, [initialBookId, booksMap]);

  const scrollToExplorerTop = () => {
    if (typeof window === 'undefined') return;
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect && rect.top < 0) {
      window.scrollTo({ top: Math.max(0, window.scrollY + rect.top - 64), behavior: 'smooth' });
    } else if (window.scrollY > 120) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Pre-index verses by bookId and (bookId, chapter)
  const versesByBookId = useMemo(() => {
    const map = new Map<string, VerseProvenance[]>();
    for (const v of verseProvenances) {
      const arr = map.get(v.bookId) ?? [];
      arr.push(v);
      map.set(v.bookId, arr);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);
    }
    return map;
  }, [verseProvenances]);

  const activeBook = selectedBookId ? booksMap.get(selectedBookId) ?? null : null;

  const bookVerses = useMemo(
    () => (activeBook ? versesByBookId.get(activeBook.id) ?? [] : []),
    [activeBook, versesByBookId]
  );

  const chapterVersesMap = useMemo(() => {
    const map = new Map<number, VerseProvenance[]>();
    for (const v of bookVerses) {
      const list = map.get(v.chapter) ?? [];
      list.push(v);
      map.set(v.chapter, list);
      if (v.verseEnd !== undefined && v.verseEnd < v.verse) {
        const nextList = map.get(v.chapter + 1) ?? [];
        nextList.push(v);
        map.set(v.chapter + 1, nextList);
      }
    }
    return map;
  }, [bookVerses]);

  const chapterMetaMap = useMemo(() => {
    const map = new Map<number, ChapterOldestSource>();
    if (!activeBook) return map;
    for (const entry of activeBook.chapterOldestAges) {
      map.set(entry.chapter, entry);
    }
    return map;
  }, [activeBook]);

  // All manuscripts preserving activeBook (sorted oldest first)
  const bookManuscripts = useMemo(() => {
    if (!activeBook) return [];
    const seen = new Set<string>();
    const result: Manuscript[] = [];
    for (const msId of activeBook.manuscriptIds) {
      const ms = manuscriptsById.get(msId);
      if (ms && !seen.has(ms.id)) {
        seen.add(ms.id);
        result.push(ms);
      }
    }
    for (const ms of manuscripts) {
      if (!seen.has(ms.id) && ms.coverage.some((c) => c.bookId === activeBook.id)) {
        seen.add(ms.id);
        result.push(ms);
      }
    }
    result.sort((a, b) => b.ageYears2026 - a.ageYears2026 || a.name.localeCompare(b.name));
    return result;
  }, [activeBook, manuscripts, manuscriptsById]);

  // All manuscripts covering (activeBook, selectedChapter) sorted oldest first
  const chapterManuscripts = useMemo(() => {
    if (!activeBook) return [];
    const chMeta = chapterMetaMap.get(selectedChapter);
    const ids = new Set<string>();

    if (chMeta?.oldestManuscriptId) ids.add(chMeta.oldestManuscriptId);
    for (const id of chMeta?.witnessManuscriptIds ?? []) ids.add(id);

    for (const ms of bookManuscripts) {
      if (
        ms.coverage.some(
          (cov) =>
            cov.bookId === activeBook.id &&
            (cov.chapters.includes(selectedChapter) || cov.completeness === 'complete')
        )
      ) {
        ids.add(ms.id);
      }
    }

    const list: Manuscript[] = [];
    for (const id of ids) {
      const ms = manuscriptsById.get(id);
      if (ms) list.push(ms);
    }
    list.sort((a, b) => b.ageYears2026 - a.ageYears2026 || a.name.localeCompare(b.name));
    return list;
  }, [activeBook, bookManuscripts, chapterMetaMap, manuscriptsById, selectedChapter]);

  // Filtered books for Level 1
  const filteredBooks = useMemo(() => {
    const q = normalizeSearchText(searchQuery.trim());
    const qCompact = q.replace(/[-\s]+/g, '');
    return books.filter((book) => {
      if (testamentFilter !== 'ALL' && book.testament !== testamentFilter) return false;
      if (!q) return true;
      const matchesBook =
        normalizeSearchText(book.name).includes(q) ||
        normalizeSearchText(book.abbreviation).includes(q) ||
        normalizeSearchText(book.category).includes(q) ||
        normalizeSearchText(book.id).includes(q);
      if (matchesBook) return true;
      return book.manuscriptIds.some((msId) => {
        const ms = manuscriptsById.get(msId);
        if (!ms) return false;
        return (
          normalizeSearchText(ms.id).includes(q) ||
          normalizeSearchText(ms.id).replace(/[-\s]+/g, '').includes(qCompact) ||
          normalizeSearchText(ms.name).includes(q) ||
          normalizeSearchText(ms.siglum).includes(q) ||
          normalizeSearchText(ms.siglum).replace(/[-\s]+/g, '').includes(qCompact)
        );
      });
    });
  }, [books, manuscriptsById, searchQuery, testamentFilter]);

  // Level navigation helpers
  const zoomToWholeBible = () => {
    setZoomDirection('out');
    setDepth(1);
    setSelectedBookId(null);
    setSelectedVerseId(null);
    setCompareReadingsMode(false);
    scrollToExplorerTop();
  };

  const zoomToBook = (bookId: string) => {
    if (!booksMap.has(bookId)) return;
    setZoomDirection(depth > 2 ? 'out' : 'in');
    setSelectedBookId(bookId);
    setSelectedChapter(1);
    setSelectedVerseNumber(1);
    setSelectedVerseId(null);
    setCompareReadingsMode(false);
    setDepth(2);
    scrollToExplorerTop();
  };

  const zoomToChapter = (chapter: number) => {
    if (!activeBook) return;
    const clamped = Math.max(1, Math.min(activeBook.chapterCount, chapter));
    setZoomDirection(depth > 3 ? 'out' : 'in');
    setSelectedChapter(clamped);
    setSelectedVerseNumber(1);
    setVerseJumpText('1');
    setSelectedVerseId(null);
    setCompareReadingsMode(false);
    setDepth(3);
    scrollToExplorerTop();
  };

  const zoomToVerse = (verseNum: number, explicitVerseId?: string | null, chapterOverride?: number) => {
    if (!activeBook) return;
    const targetChapter = chapterOverride ?? selectedChapter;
    const maxAllowed = activeBook.chapterCount === 1 ? activeBook.verseCount : 176;
    const clamped = Math.max(1, Math.min(maxAllowed, Math.floor(verseNum)));
    const chList = chapterVersesMap.get(targetChapter) ?? [];
    const matched = explicitVerseId
      ? bookVerses.find((v) => v.id === explicitVerseId) ?? null
      : chList.find((v) => verseMatchesChapterNumber(v, targetChapter, clamped)) ?? null;

    setZoomDirection('in');
    if (chapterOverride !== undefined) setSelectedChapter(chapterOverride);
    setSelectedVerseNumber(clamped);
    setVerseJumpText(String(clamped));
    setSelectedVerseId(matched ? matched.id : null);
    setCompareReadingsMode(false);
    setDepth(4);
    scrollToExplorerTop();
  };

  const handleZoomOut = () => {
    if (depth === 4) {
      setZoomDirection('out');
      setDepth(3);
      scrollToExplorerTop();
    } else if (depth === 3) {
      setZoomDirection('out');
      setDepth(2);
      scrollToExplorerTop();
    } else if (depth === 2) {
      zoomToWholeBible();
    }
  };

  // Level 3 Verse Grid & Readable Chapter Text
  const currentChapterSpotlights = useMemo(
    () => chapterVersesMap.get(selectedChapter) ?? [],
    [chapterVersesMap, selectedChapter]
  );

  const currentChapterReadableVerses = useMemo(() => {
    const chObj = bookTextChapters?.[String(selectedChapter)];
    if (!chObj) return [];
    return Object.entries(chObj)
      .map(([vKey, text]) => ({
        verse: Number(vKey),
        text,
      }))
      .filter((item) => Number.isFinite(item.verse))
      .sort((a, b) => a.verse - b.verse);
  }, [bookTextChapters, selectedChapter]);

  const maxAllowedVerse = useMemo(() => {
    if (currentChapterReadableVerses.length > 0) {
      return currentChapterReadableVerses[currentChapterReadableVerses.length - 1].verse;
    }
    if (!activeBook) return 176;
    return activeBook.chapterCount === 1 ? Math.max(1, activeBook.verseCount) : 176;
  }, [activeBook, currentChapterReadableVerses]);

  const currentLevel4EnglishText = useMemo(() => {
    const chObj = bookTextChapters?.[String(selectedChapter)];
    return chObj?.[String(selectedVerseNumber)] ?? null;
  }, [bookTextChapters, selectedChapter, selectedVerseNumber]);

  const currentLevel4OriginalVerse = useMemo(() => {
    const chObj = originalBookChapters?.[String(selectedChapter)];
    return chObj?.[String(selectedVerseNumber)] ?? null;
  }, [originalBookChapters, selectedChapter, selectedVerseNumber]);

  const estimatedChapterVerseCount = useMemo(() => {
    if (!activeBook) return 25;
    if (activeBook.chapterCount === 1) return Math.max(1, activeBook.verseCount);
    const avgCeil = Math.ceil(activeBook.verseCount / Math.max(1, activeBook.chapterCount));
    const maxCurated = currentChapterSpotlights.reduce((max, v) => {
      if (v.chapter === selectedChapter) {
        if (v.verseEnd !== undefined && v.verseEnd < v.verse) {
          return Math.max(max, v.verse);
        }
        return Math.max(max, v.verseEnd ?? v.verse);
      }
      if (v.chapter + 1 === selectedChapter && v.verseEnd !== undefined && v.verseEnd < v.verse) {
        return Math.max(max, v.verseEnd);
      }
      return max;
    }, 0);
    return Math.min(176, Math.max(16, avgCeil + 6, maxCurated));
  }, [activeBook, currentChapterSpotlights, selectedChapter]);

  // Level 4 active curated verse & witnesses
  const activeCuratedVerse: VerseProvenance | null = useMemo(() => {
    if (selectedVerseId) {
      const found = bookVerses.find((v) => v.id === selectedVerseId);
      if (found) return found;
    }
    return (
      currentChapterSpotlights.find((v) =>
        verseMatchesChapterNumber(v, selectedChapter, selectedVerseNumber)
      ) ?? null
    );
  }, [bookVerses, currentChapterSpotlights, selectedChapter, selectedVerseId, selectedVerseNumber]);

  const level4Sources: DisplaySourceCard[] = useMemo(() => {
    if (!activeBook) return [];

    if (activeCuratedVerse) {
      const sorted = [...activeCuratedVerse.originalScrolls].sort(
        (a, b) => b.ageYears2026 - a.ageYears2026
      );
      return sorted.map((w: VerseScrollWitness) => {
        const ms = w.manuscriptId ? manuscriptsById.get(w.manuscriptId) : undefined;
        const cov = ms?.coverage.find((c) => c.bookId === activeBook.id);

        let badgeKind: PreservationBadgeKind = 'intact';
        let alignmentNote: string | null = null;
        if (w.status === 'variant') {
          badgeKind = 'variant';
          alignmentNote = 'Wording differs from ESV main text';
        } else if (w.status === 'lacuna' || w.status === 'absent') {
          badgeKind = 'damaged';
          alignmentNote =
            w.status === 'absent'
              ? 'Not present in this ancient copy'
              : 'Damaged edge / missing letters';
        } else {
          badgeKind = cov?.completeness === 'fragmentary' ? 'fragmentary' : 'intact';
          alignmentNote = 'Matches the ESV text';
        }

        return {
          manuscriptId: w.manuscriptId,
          label: w.label,
          siglum: w.siglum,
          tradition: w.tradition,
          dateDisplay: w.dateDisplay,
          ageYears2026: w.ageYears2026,
          language: w.originalLanguage,
          script: ms?.script ?? null,
          imagePath: ms?.imagePath ?? null,
          badgeKind,
          badgeLabel: PRESERVATION_BADGE_LABELS[badgeKind],
          alignmentNote,
          readingOriginal: w.readingOriginal || null,
          readingEnglish: w.readingEnglish || null,
          notes: w.notes,
        };
      });
    }

    return chapterManuscripts.map((ms) => {
      const cov = ms.coverage.find((c) => c.bookId === activeBook.id);
      const badgeKind: PreservationBadgeKind =
        cov?.completeness === 'complete' ? 'intact' : 'fragmentary';
      const ranges =
        cov && cov.verseRanges.length > 0 ? cov.verseRanges.join(', ') : `Chapter ${selectedChapter}`;

      return {
        manuscriptId: ms.id,
        label: ms.name,
        siglum: ms.siglum,
        tradition: ms.tradition,
        dateDisplay: ms.dateDisplay,
        ageYears2026: ms.ageYears2026,
        language: ms.language,
        script: ms.script,
        imagePath: ms.imagePath,
        badgeKind,
        badgeLabel: PRESERVATION_BADGE_LABELS[badgeKind],
        alignmentNote:
          cov?.completeness === 'complete'
            ? `Preserves entire book (${ranges})`
            : `Preserves ${ranges}`,
        readingOriginal: null,
        readingEnglish: null,
        notes: ms.summary,
      };
    });
  }, [activeBook, activeCuratedVerse, chapterManuscripts, manuscriptsById, selectedChapter]);

  const timelineSteps = useMemo(() => {
    if (!activeBook) return [];
    if (activeCuratedVerse) {
      return [...activeCuratedVerse.translationEfforts].sort((a, b) => a.year - b.year);
    }
    return buildBookTranslationTimeline(activeBook);
  }, [activeBook, activeCuratedVerse]);

  const comparableReadings = useMemo(
    () =>
      activeCuratedVerse
        ? level4Sources.filter((s) => Boolean(s.readingEnglish) || Boolean(s.readingOriginal))
        : [],
    [activeCuratedVerse, level4Sources]
  );

  const transitionKey = `${depth}:${selectedBookId ?? 'all'}:${selectedChapter}:${selectedVerseNumber}:${selectedVerseId ?? 'none'}`;

  return (
    <div className="cz-root" ref={rootRef}>
      {/* 1. Persistent Sticky Zoom Breadcrumb & Depth Strip */}
      <div className="cz-sticky-bar" role="navigation" aria-label="Canon Zoom Breadcrumb">
        <div className="cz-sticky-inner">
          <div className="cz-breadcrumb">
            <button
              type="button"
              className={`cz-crumb-btn ${depth === 1 ? 'is-current' : ''}`}
              onClick={zoomToWholeBible}
              aria-current={depth === 1 ? 'location' : undefined}
            >
              <BookOpen size={14} />
              <span>All 66 Books</span>
            </button>

            {depth >= 2 && activeBook && (
              <>
                <span className="cz-crumb-sep" aria-hidden="true">
                  <ChevronRight size={14} />
                </span>
                <button
                  type="button"
                  className={`cz-crumb-btn ${depth === 2 ? 'is-current' : ''}`}
                  onClick={() => zoomToBook(activeBook.id)}
                  aria-current={depth === 2 ? 'location' : undefined}
                >
                  <span>{activeBook.name}</span>
                </button>
              </>
            )}

            {depth >= 3 && activeBook && (
              <>
                <span className="cz-crumb-sep" aria-hidden="true">
                  <ChevronRight size={14} />
                </span>
                <button
                  type="button"
                  className={`cz-crumb-btn ${depth === 3 ? 'is-current' : ''}`}
                  onClick={() => zoomToChapter(selectedChapter)}
                  aria-current={depth === 3 ? 'location' : undefined}
                >
                  <span>Chapter {selectedChapter}</span>
                </button>
              </>
            )}

            {depth === 4 && activeBook && (
              <>
                <span className="cz-crumb-sep" aria-hidden="true">
                  <ChevronRight size={14} />
                </span>
                <span className="cz-crumb-btn is-current" aria-current="location">
                  <span>
                    Verse {activeCuratedVerse ? activeCuratedVerse.verse : selectedVerseNumber}
                    {activeCuratedVerse?.verseEnd &&
                    activeCuratedVerse.verseEnd >= activeCuratedVerse.verse
                      ? `–${activeCuratedVerse.verseEnd}`
                      : ''}
                  </span>
                </span>
              </>
            )}
          </div>

          <div className="cz-bar-actions">
            {depth > 1 && (
              <button
                type="button"
                className="btn-archival"
                style={{ padding: '5px 11px', fontSize: '0.8rem' }}
                onClick={handleZoomOut}
              >
                <ZoomOut size={14} />
                <span>Zoom Out</span>
              </button>
            )}

            <div className="cz-depth-pill" aria-label={DEPTH_LABELS[depth]}>
              <span className="cz-depth-dots" aria-hidden="true">
                {([1, 2, 3, 4] as ZoomDepth[]).map((lvl) => (
                  <span
                    key={lvl}
                    className={`cz-depth-dot ${lvl <= depth ? 'is-filled' : ''}`}
                  />
                ))}
              </span>
              <span>{DEPTH_LABELS[depth]}</span>
            </div>

            <button
              type="button"
              className={`cz-terms-btn ${showTerms ? 'is-open' : ''}`}
              aria-expanded={showTerms}
              onClick={() => setShowTerms((prev) => !prev)}
            >
              <HelpCircle size={14} />
              <span>Plain-English Terms</span>
            </button>
          </div>
        </div>

        {showTerms && (
          <div className="cz-terms-drawer" role="region" aria-label="Plain-English Terms Reference">
            <div className="cz-terms-inner">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span className="eyebrow">
                  Plain-English Guide to Ancient Bible Terms
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 26, height: 26 }}
                  onClick={() => setShowTerms(false)}
                  aria-label="Close Plain-English Terms"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="cz-terms-grid">
                {PLAIN_ENGLISH_TERMS.map((item) => (
                  <div key={item.term} className="cz-term-card">
                    <div className="cz-term-title">{item.term}</div>
                    <div className="cz-term-desc">{item.definition}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Spatial Zoom Stage */}
      <div className="cz-stage">
        <div
          key={transitionKey}
          className={`cz-level-frame ${zoomDirection === 'in' ? 'is-zoom-in' : 'is-zoom-out'}`}
        >
          {/* ==============================================================
              LEVEL 1 — WHOLE BIBLE (ALL 66 BOOKS)
              ============================================================== */}
          {depth === 1 && (
            <>
              <div className="cz-l1-hero">
                <div>
                  <div className="eyebrow">Spatial Canon Explorer · All 66 Books</div>
                  <h2 className="cz-l1-title">Zoom from the Whole Bible to Original Scrolls</h2>
                  <p className="cz-l1-lead">
                    Choose any book below to see how old its earliest surviving copies are, explore every
                    chapter, and inspect the real ancient scrolls behind your ESV Bible.
                  </p>
                </div>

                <div className="cz-l1-controls">
                  <div className="cz-search-box">
                    <Search size={15} className="search-icon" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter book or manuscript (e.g. Isaiah, P52)..."
                      aria-label="Search books or manuscripts"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="search-clear"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search filter"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  <select
                    className="select-archival"
                    value={testamentFilter}
                    onChange={(e) => setTestamentFilter(e.target.value as 'ALL' | 'OT' | 'NT')}
                    aria-label="Filter by Testament"
                  >
                    <option value="ALL">All 66 Books</option>
                    <option value="OT">Old Testament (39)</option>
                    <option value="NT">New Testament (27)</option>
                  </select>
                </div>
              </div>

              {/* Iconic Starter Suggestion Row */}
              <div className="cz-iconic-strip">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span className="eyebrow">Start with an iconic book</span>
                  <span style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    Great first stops with famous manuscript discoveries
                  </span>
                </div>
                <div className="cz-iconic-row">
                  {ICONIC_BOOKS.map((item) => {
                    const b = booksMap.get(item.id);
                    if (!b) return null;
                    const oldestMs = manuscriptsById.get(b.oldestSourceManuscriptId);
                    const primaryTrad = getPrimaryTradition(b, oldestMs);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className="cz-iconic-chip"
                        onClick={() => zoomToBook(b.id)}
                      >
                        <span
                          className="cz-tradition-dot"
                          style={{ backgroundColor: getTraditionColor(primaryTrad) }}
                          aria-hidden="true"
                        />
                        <strong style={{ fontWeight: 600 }}>{b.name}</strong>
                        <span className="cz-iconic-hook">· {item.hook}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Old Testament & New Testament Shelves */}
              {filteredBooks.length === 0 ? (
                <div className="archival-panel empty-state">
                  No books or manuscripts matched “{searchQuery}”. Try clearing the filter or searching
                  a book name like <strong>Isaiah</strong> or siglum like <strong>P52</strong>.
                </div>
              ) : (
                <>
                  {(testamentFilter === 'ALL' || testamentFilter === 'OT') &&
                    filteredBooks.some((b) => b.testament === 'OT') && (
                      <section className="cz-testament-block" aria-label="Old Testament">
                        <div className="cz-testament-header">
                          <h3 className="cz-testament-title">Old Testament · 39 Books</h3>
                          <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                            Originally written mostly in Hebrew (with portions in Aramaic)
                          </span>
                        </div>

                        <div className="cz-shelves-grid">
                          {OT_SHELVES.map((shelf) => {
                            const shelfBooks = filteredBooks.filter(
                              (b) => b.testament === 'OT' && shelf.categories.includes(b.category)
                            );
                            if (shelfBooks.length === 0) return null;
                            return (
                              <div
                                key={shelf.id}
                                className={`cz-shelf-card ${shelf.wide ? 'is-wide' : ''}`}
                              >
                                <div className="cz-shelf-head">
                                  <h4 className="cz-shelf-title">{shelf.label}</h4>
                                  <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                                    {shelfBooks.length} {shelfBooks.length === 1 ? 'book' : 'books'}
                                  </span>
                                </div>
                                <div className="cz-book-tiles">
                                  {shelfBooks.map((book) => {
                                    const oldestMs = manuscriptsById.get(book.oldestSourceManuscriptId);
                                    const primaryTrad = getPrimaryTradition(book, oldestMs);
                                    const spotlightCount = (versesByBookId.get(book.id) ?? []).length;
                                    return (
                                      <button
                                        key={book.id}
                                        type="button"
                                        className="cz-book-tile"
                                        onClick={() => zoomToBook(book.id)}
                                      >
                                        <div className="cz-book-tile-top">
                                          <span className="cz-book-name-row">
                                            <span
                                              className="cz-tradition-dot"
                                              style={{ backgroundColor: getTraditionColor(primaryTrad) }}
                                              title={getTraditionLabel(primaryTrad)}
                                              aria-hidden="true"
                                            />
                                            <span className="cz-book-name">{book.name}</span>
                                          </span>
                                          {spotlightCount > 0 && (
                                            <span
                                              className="cz-spotlight-badge"
                                              title={`${spotlightCount} curated spotlight ${
                                                spotlightCount === 1 ? 'discovery' : 'discoveries'
                                              }`}
                                            >
                                              <Sparkles size={10} />
                                              {spotlightCount}
                                            </span>
                                          )}
                                        </div>
                                        <div className="cz-book-meta">
                                          <span className="font-mono">
                                            {Math.round(book.medianOldestSourceAgeYears).toLocaleString()} yrs median
                                          </span>
                                          <span>{book.chapterCount} ch.</span>
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}

                  {(testamentFilter === 'ALL' || testamentFilter === 'NT') &&
                    filteredBooks.some((b) => b.testament === 'NT') && (
                      <section className="cz-testament-block" aria-label="New Testament">
                        <div className="cz-testament-header">
                          <h3 className="cz-testament-title">New Testament · 27 Books</h3>
                          <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                            Originally written in everyday Koine Greek
                          </span>
                        </div>

                        <div className="cz-shelves-grid">
                          {NT_SHELVES.map((shelf) => {
                            const shelfBooks = filteredBooks.filter(
                              (b) => b.testament === 'NT' && shelf.categories.includes(b.category)
                            );
                            if (shelfBooks.length === 0) return null;
                            return (
                              <div
                                key={shelf.id}
                                className={`cz-shelf-card ${shelf.wide ? 'is-wide' : ''}`}
                              >
                                <div className="cz-shelf-head">
                                  <h4 className="cz-shelf-title">{shelf.label}</h4>
                                  <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                                    {shelfBooks.length} {shelfBooks.length === 1 ? 'book' : 'books'}
                                  </span>
                                </div>
                                <div className="cz-book-tiles">
                                  {shelfBooks.map((book) => {
                                    const oldestMs = manuscriptsById.get(book.oldestSourceManuscriptId);
                                    const primaryTrad = getPrimaryTradition(book, oldestMs);
                                    const spotlightCount = (versesByBookId.get(book.id) ?? []).length;
                                    return (
                                      <button
                                        key={book.id}
                                        type="button"
                                        className="cz-book-tile"
                                        onClick={() => zoomToBook(book.id)}
                                      >
                                        <div className="cz-book-tile-top">
                                          <span className="cz-book-name-row">
                                            <span
                                              className="cz-tradition-dot"
                                              style={{ backgroundColor: getTraditionColor(primaryTrad) }}
                                              title={getTraditionLabel(primaryTrad)}
                                              aria-hidden="true"
                                            />
                                            <span className="cz-book-name">{book.name}</span>
                                          </span>
                                          {spotlightCount > 0 && (
                                            <span
                                              className="cz-spotlight-badge"
                                              title={`${spotlightCount} curated spotlight ${
                                                spotlightCount === 1 ? 'discovery' : 'discoveries'
                                              }`}
                                            >
                                              <Sparkles size={10} />
                                              {spotlightCount}
                                            </span>
                                          )}
                                        </div>
                                        <div className="cz-book-meta">
                                          <span className="font-mono">
                                            {Math.round(book.medianOldestSourceAgeYears).toLocaleString()} yrs median
                                          </span>
                                          <span>{book.chapterCount} ch.</span>
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}
                </>
              )}
            </>
          )}

          {/* ==============================================================
              LEVEL 2 — BOOK VIEW (CHAPTERS + ORIGINAL SOURCES)
              ============================================================== */}
          {depth === 2 && activeBook && (
            <>
              <div className="cz-book-hero">
                <div className="cz-book-hero-top">
                  <div>
                    <div className="eyebrow">
                      Book {activeBook.order} of 66 ·{' '}
                      {activeBook.testament === 'OT' ? 'Old Testament' : 'New Testament'} ·{' '}
                      {activeBook.category}
                    </div>
                    <h2 className="cz-book-display-title">{activeBook.name}</h2>
                    <p className="cz-survival-summary">
                      {buildLaySurvivalSummary(
                        activeBook,
                        manuscriptsById.get(activeBook.oldestSourceManuscriptId)
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="btn-archival"
                    onClick={() => onOpenBookFlow(activeBook.id)}
                  >
                    <span>Open Full Provenance Flow Diagram</span>
                    <ArrowRight size={14} />
                  </button>
                </div>

                {/* Key Age Metrics */}
                <div className="cz-metrics-grid">
                  <div className="cz-metric-card">
                    <div className="eyebrow" style={{ fontSize: '0.68rem' }}>
                      Oldest Surviving Scroll
                    </div>
                    <div className="cz-metric-value">
                      ~{Math.round(activeBook.oldestSourceAgeYears).toLocaleString()} yrs
                    </div>
                    <div className="cz-metric-sub">
                      {activeBook.oldestSourceDateDisplay} ·{' '}
                      <span className="font-mono">
                        {manuscriptsById.get(activeBook.oldestSourceManuscriptId)?.siglum ??
                          activeBook.oldestSourceManuscriptId}
                      </span>
                    </div>
                  </div>

                  <div className="cz-metric-card">
                    <div className="eyebrow" style={{ fontSize: '0.68rem' }}>
                      Average Oldest Age
                    </div>
                    <div className="cz-metric-value">
                      ~{Math.round(activeBook.averageOldestSourceAgeYears).toLocaleString()} yrs
                    </div>
                    <div className="cz-metric-sub">
                      Mean across all {activeBook.chapterCount}{' '}
                      {activeBook.chapterCount === 1 ? 'chapter' : 'chapters'}
                    </div>
                  </div>

                  <div className="cz-metric-card">
                    <div className="eyebrow" style={{ fontSize: '0.68rem' }}>
                      Median Oldest Age
                    </div>
                    <div className="cz-metric-value">
                      ~{Math.round(activeBook.medianOldestSourceAgeYears).toLocaleString()} yrs
                    </div>
                    <div className="cz-metric-sub">
                      Typical chapter age ({activeBook.verseCount.toLocaleString()} verses)
                    </div>
                  </div>
                </div>

                {/* Compact Horizontal Source-% Bar + Clickable Tradition Pills */}
                <div className="cz-source-bar-wrap">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <span className="eyebrow" style={{ fontSize: '0.68rem' }}>
                      What Ancient Traditions Shape the ESV Translation of {activeBook.name}
                    </span>
                    <span style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                      Click any tradition pill to learn how those manuscripts survived
                    </span>
                  </div>

                  <div className="breakdown-bar" role="img" aria-label="ESV source tradition breakdown">
                    {activeBook.sourcePercentages.map((item) => (
                      <div
                        key={item.key}
                        className="breakdown-segment"
                        style={{
                          width: `${item.percentage}%`,
                          backgroundColor: getTraditionColor(item.tradition),
                        }}
                        title={`${item.label}: ${item.percentage}%`}
                      />
                    ))}
                  </div>

                  <div className="cz-tradition-pills">
                    {activeBook.sourcePercentages.map((item) => {
                      const isInteractive = item.tradition !== 'editorial_assumption';
                      const color = getTraditionColor(item.tradition);
                      if (!isInteractive) {
                        return (
                          <span
                            key={item.key}
                            className="cz-tradition-pill is-static"
                            title={item.notes ?? item.label}
                          >
                            <span
                              className="cz-tradition-dot"
                              style={{ backgroundColor: color }}
                              aria-hidden="true"
                            />
                            <span>{item.label}</span>
                            <span className="font-mono" style={{ color: 'var(--ink-secondary)' }}>
                              {item.percentage}%
                            </span>
                          </span>
                        );
                      }
                      const trad = item.tradition as ManuscriptTradition;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          className="cz-tradition-pill"
                          onClick={() => onSelectTradition(trad)}
                          title={item.notes ?? `Learn about ${item.label}`}
                        >
                          <span
                            className="cz-tradition-dot"
                            style={{ backgroundColor: color }}
                            aria-hidden="true"
                          />
                          <span>{item.label}</span>
                          <span className="font-mono" style={{ color: 'var(--ink-secondary)' }}>
                            {item.percentage}%
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Level 2 Split: Interactive Chapter Grid + Surviving Original Sources */}
              <div className="cz-l2-split">
                <section className="archival-panel" aria-label="Chapters">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <h3 className="panel-heading">
                        Choose a Chapter ({activeBook.chapterCount})
                      </h3>
                      <p className="panel-subtitle">
                        Warm shading shows older surviving manuscripts. Click any chapter to zoom into its verses.
                      </p>
                    </div>
                    {bookVerses.length > 0 && (
                      <span className="cz-spotlight-badge">
                        <Sparkles size={11} />
                        {bookVerses.length} spotlight {bookVerses.length === 1 ? 'verse' : 'verses'}
                      </span>
                    )}
                  </div>

                  <div className="cz-chapter-grid">
                    {Array.from({ length: activeBook.chapterCount }, (_, idx) => idx + 1).map(
                      (ch) => {
                        const meta = chapterMetaMap.get(ch);
                        const chSpotlights = chapterVersesMap.get(ch) ?? [];
                        const hasDiscovery =
                          chSpotlights.length > 0 || Boolean(meta?.hasTextualVariantNote);
                        const tint = getAgeTint(meta?.ageYears2026);
                        return (
                          <button
                            key={ch}
                            type="button"
                            className="cz-chapter-tile"
                            style={tint ? { backgroundColor: tint } : undefined}
                            onClick={() => zoomToChapter(ch)}
                          >
                            <div className="cz-chapter-num">Ch. {ch}</div>
                            {meta ? (
                              <>
                                <div className="cz-chapter-age">
                                  ~{Math.round(meta.ageYears2026).toLocaleString()} yrs
                                </div>
                                <div className="cz-chapter-date" title={`${meta.oldestManuscriptName} (${meta.dateDisplay})`}>
                                  {meta.dateDisplay}
                                </div>
                              </>
                            ) : (
                              <div className="cz-chapter-date">
                                {activeBook.oldestSourceDateDisplay}
                              </div>
                            )}
                            {hasDiscovery && (
                              <span
                                className="cz-chapter-spotlight-dot"
                                title={
                                  chSpotlights.length > 0
                                    ? `${chSpotlights.length} spotlight discovery`
                                    : 'Textual variant note'
                                }
                              >
                                <Sparkles size={9} />
                                {chSpotlights.length > 0 ? chSpotlights.length : 'Note'}
                              </span>
                            )}
                          </button>
                        );
                      }
                    )}
                  </div>
                </section>

                <aside className="archival-panel" aria-label={`Surviving Original Sources for ${activeBook.name}`}>
                  <h3 className="panel-heading">
                    Surviving Original Sources ({bookManuscripts.length})
                  </h3>
                  <p className="panel-subtitle">
                    Ancient scrolls and codices preserving {activeBook.name}, oldest first. Click any to inspect.
                  </p>

                  <div className="cz-ms-gallery">
                    {bookManuscripts.map((ms) => {
                      const imgKey = `l2-${ms.id}`;
                      const showImg = Boolean(ms.imagePath) && !failedImages[imgKey];
                      const tradColor = getTraditionColor(ms.tradition);
                      return (
                        <button
                          key={ms.id}
                          type="button"
                          className="cz-ms-card"
                          onClick={() => onSelectManuscript(ms.id)}
                          style={{ borderLeft: `3px solid ${tradColor}` }}
                        >
                          {showImg ? (
                            <img
                              src={assetUrl(ms.imagePath!)}
                              alt={ms.name}
                              className="cz-ms-thumb"
                              onError={() =>
                                setFailedImages((prev) => ({ ...prev, [imgKey]: true }))
                              }
                            />
                          ) : (
                            <div className="cz-ms-thumb-placeholder">
                              <span>{ms.siglum}</span>
                            </div>
                          )}
                          <div className="cz-ms-info">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '0.9rem', color: 'var(--ink-primary)' }}>
                                {ms.name}
                              </strong>
                              <span className="siglum" style={{ fontSize: '0.72rem' }}>
                                {ms.siglum}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.77rem', color: 'var(--ink-secondary)' }}>
                              <span className="font-mono">{ms.dateDisplay}</span> · ~
                              {Math.round(ms.ageYears2026).toLocaleString()} yrs old
                            </div>
                            <div style={{ fontSize: '0.75rem', color: tradColor, fontWeight: 600 }}>
                              {TRADITION_META[ms.tradition]?.label ?? ms.tradition}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </aside>
              </div>
            </>
          )}

          {/* ==============================================================
              LEVEL 3 — CHAPTER VIEW (VERSES + CHAPTER ORIGINAL SOURCES)
              ============================================================== */}
          {depth === 3 && activeBook && (
            <>
              <div className="cz-chapter-header-card">
                <div>
                  <div className="eyebrow">
                    {activeBook.testament === 'OT' ? 'Old Testament' : 'New Testament'} · Chapter{' '}
                    {selectedChapter} of {activeBook.chapterCount}
                  </div>
                  <h2 className="cz-chapter-title">
                    {activeBook.name} Chapter {selectedChapter}
                  </h2>
                  {(() => {
                    const chMeta = chapterMetaMap.get(selectedChapter);
                    if (!chMeta) {
                      return (
                        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                          Preserved across {chapterManuscripts.length} cataloged ancient{' '}
                          {chapterManuscripts.length === 1 ? 'manuscript' : 'manuscripts'}.
                        </p>
                      );
                    }
                    return (
                      <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                        Oldest surviving witness: <strong>{chMeta.oldestManuscriptName}</strong>{' '}
                        <span className="siglum" style={{ fontSize: '0.74rem' }}>
                          {chMeta.oldestManuscriptSiglum}
                        </span>{' '}
                        ({chMeta.dateDisplay}, ~{Math.round(chMeta.ageYears2026).toLocaleString()} yrs old)
                        {chMeta.note ? ` — ${chMeta.note}` : ''}
                      </p>
                    );
                  })()}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-archival"
                    disabled={selectedChapter <= 1}
                    onClick={() => zoomToChapter(selectedChapter - 1)}
                    style={selectedChapter <= 1 ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                  >
                    <ArrowLeft size={14} />
                    <span>Prev Chapter</span>
                  </button>
                  <button
                    type="button"
                    className="btn-archival"
                    disabled={selectedChapter >= activeBook.chapterCount}
                    onClick={() => zoomToChapter(selectedChapter + 1)}
                    style={
                      selectedChapter >= activeBook.chapterCount
                        ? { opacity: 0.45, cursor: 'not-allowed' }
                        : undefined
                    }
                  >
                    <span>Next Chapter</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>

              {/* Top Spotlight Strip when Chapter has Curated Verses */}
              {currentChapterSpotlights.length > 0 && (
                <section aria-label="Chapter Spotlight Discoveries">
                  <div style={{ marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <span className="eyebrow">
                      Spotlight Discoveries in {activeBook.name} {selectedChapter}
                    </span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                      Click a spotlight card to zoom straight into the verse &amp; its scrolls
                    </span>
                  </div>
                  <div className="cz-spotlight-strip">
                    {currentChapterSpotlights.map((v) => {
                      const tag = getSpotlightTag(v);
                      const snippet =
                        v.esvText.length > 130 ? `${v.esvText.slice(0, 127).trim()}…` : v.esvText;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          className="cz-spotlight-card"
                          onClick={() => zoomToVerse(v.verse, v.id)}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <strong className="font-serif" style={{ fontSize: '1.2rem' }}>
                              {v.reference}
                            </strong>
                            <span
                              className={`cz-discovery-pill ${
                                tag.tone === 'dss'
                                  ? 'is-dss'
                                  : tag.tone === 'papyri'
                                    ? 'is-papyri'
                                    : tag.tone === 'consensus'
                                      ? 'is-consensus'
                                      : ''
                              }`}
                            >
                              <Sparkles size={10} />
                              {tag.label}
                            </span>
                          </div>
                          <div className="font-serif" style={{ fontSize: '1.02rem', color: 'var(--ink-primary)', lineHeight: 1.42 }}>
                            “{snippet}”
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--accent-mt)', fontWeight: 500 }}>
                            Inspect {v.originalScrolls.length} original{' '}
                            {v.originalScrolls.length === 1 ? 'source' : 'sources'} →
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Split: All Verses in Chapter (Readable Full Text) + Always-Visible Chapter Original Sources */}
              <div className="cz-l3-split">
                <section className="archival-panel" aria-label={`All Verses in Chapter ${selectedChapter}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <h3 className="panel-heading">
                        Read {activeBook.name} Chapter {selectedChapter}
                      </h3>
                      <p className="panel-subtitle">
                        Click any verse to zoom into its original Hebrew/Greek script, key words, and highlighted scroll letters.
                      </p>
                    </div>

                    <form
                      className="cz-verse-jump-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const parsed = parseInt(verseJumpText, 10);
                        if (!Number.isNaN(parsed)) {
                          zoomToVerse(parsed);
                        }
                      }}
                    >
                      <label htmlFor="cz-verse-jump" className="eyebrow" style={{ fontSize: '0.67rem' }}>
                        Go to v.
                      </label>
                      <input
                        id="cz-verse-jump"
                        type="number"
                        min={1}
                        max={maxAllowedVerse}
                        value={verseJumpText}
                        onChange={(e) => setVerseJumpText(e.target.value)}
                        className="cz-verse-jump-input"
                      />
                      <button
                        type="submit"
                        className="btn-archival"
                        style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                      >
                        Zoom
                      </button>
                    </form>
                  </div>

                  <div className="cz-chapter-reader-bar">
                    <span style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                      <strong style={{ color: 'var(--ink-primary)' }}>
                        {isEsvLive
                          ? 'English Standard Version (ESV)'
                          : isEsvFallback
                            ? 'Berean Standard Bible (BSB)'
                            : activeTranslationMeta?.name ?? translationShortLabel}
                      </strong>{' '}
                      ·{' '}
                      {isEsvLive
                        ? 'Official Crossway ESV API'
                        : isEsvFallback
                          ? 'Public Domain (CC0) · ESV Fallback'
                          : activeTranslationMeta?.license ?? 'Public Domain'}
                    </span>

                    <div className="translation-pill-group" role="group" aria-label="Chapter Translation">
                      {availableTranslations.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          className={`translation-pill-btn ${
                            activeTranslationId === t.id ? 'is-active' : ''
                          }`}
                          onClick={() => handleTranslationChange(t.id)}
                          title={t.name}
                        >
                          <span>{t.shortName}</span>
                          {t.id === 'esv' && hasEsvKey && (
                            <span className="esv-live-dot" aria-label="ESV API connected" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  {isEsvFallback && (
                    <div
                      className="esv-connect-banner"
                      role="note"
                      data-testid="esv-connect-banner"
                    >
                      <div className="esv-connect-banner-text">
                        <KeyRound size={14} className="esv-banner-icon" aria-hidden="true" />
                        <span>
                          {esvError
                            ? `ESV primary · ${esvError} (showing BSB)`
                            : 'ESV primary · Connect your free Crossway API key for live ESV text (showing BSB)'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="esv-connect-btn"
                        onClick={openEsvModal}
                        data-testid="esv-connect-btn"
                      >
                        <span>{esvError ? 'Manage ESV Key' : 'Connect ESV Key'}</span>
                      </button>
                    </div>
                  )}

                  {isEsvLive && (
                    <div
                      className="esv-attribution-bar"
                      role="note"
                      data-testid="esv-attribution-notice"
                    >
                      <div className="esv-attribution-text">
                        <span className="esv-live-badge">ESV LIVE</span>
                        <span>
                          {ESV_COPYRIGHT_NOTICE}{' '}
                          <a
                            href={ESV_ORG_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="esv-org-link"
                          >
                            <span>esv.org</span>
                            <ExternalLink size={11} aria-hidden="true" />
                          </a>
                        </span>
                      </div>
                      <button
                        type="button"
                        className="esv-manage-btn"
                        onClick={openEsvModal}
                      >
                        <KeyRound size={12} aria-hidden="true" />
                        <span>Manage Key</span>
                      </button>
                    </div>
                  )}

                  {bookTextLoading ? (
                    <div style={{ padding: '22px 12px', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                      Loading {activeBook.name} Chapter {selectedChapter} ({translationShortLabel})...
                    </div>
                  ) : !bookTextError && currentChapterReadableVerses.length > 0 ? (
                    <div className="cz-readable-verses-list">
                      {currentChapterReadableVerses.map(({ verse: num, text }) => {
                        const curatedMatch = currentChapterSpotlights.find((v) =>
                          verseMatchesChapterNumber(v, selectedChapter, num)
                        );
                        const hasScrollLetters =
                          getExactFolioHighlightsForVerse(activeBook.id, selectedChapter, num)
                            .length > 0;
                        const hasAssumption = Boolean(curatedMatch?.hasTextualAssumption);

                        return (
                          <button
                            key={num}
                            type="button"
                            className={`cz-readable-verse-row ${
                              hasScrollLetters ? 'has-scroll' : ''
                            } ${hasAssumption ? 'has-assumption' : ''}`}
                            onClick={() => zoomToVerse(num, curatedMatch?.id ?? null)}
                            title={
                              curatedMatch
                                ? `${curatedMatch.reference} (Spotlight discovery)`
                                : `${activeBook.name} ${selectedChapter}:${num}`
                            }
                          >
                            <span className="cz-readable-verse-num">{num}</span>
                            <span className="cz-readable-verse-body">
                              <span className="cz-readable-verse-text">{text}</span>
                              {(hasScrollLetters || curatedMatch) && (
                                <span className="cz-readable-verse-badges">
                                  {hasScrollLetters && (
                                    <span className="cz-verse-badge-scroll">
                                      <ScrollText size={11} />
                                      <span>Scroll Letters</span>
                                    </span>
                                  )}
                                  {hasAssumption && (
                                    <span className="cz-verse-badge-assumption">
                                      <Sparkles size={11} />
                                      <span>ESV Textual Note</span>
                                    </span>
                                  )}
                                  {curatedMatch && !hasAssumption && (
                                    <span className="cz-verse-badge-spotlight">
                                      <Sparkles size={11} />
                                      <span>Spotlight Witness</span>
                                    </span>
                                  )}
                                </span>
                              )}
                            </span>
                            <span className="cz-readable-verse-cue" aria-hidden="true">
                              <ArrowRight size={14} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="cz-verse-grid">
                      {Array.from({ length: estimatedChapterVerseCount }, (_, idx) => idx + 1).map(
                        (num) => {
                          const curatedMatch = currentChapterSpotlights.find((v) =>
                            verseMatchesChapterNumber(v, selectedChapter, num)
                          );
                          return (
                            <button
                              key={num}
                              type="button"
                              className={`cz-verse-btn ${curatedMatch ? 'is-spotlight' : ''}`}
                              onClick={() => zoomToVerse(num, curatedMatch?.id ?? null)}
                              title={
                                curatedMatch
                                  ? `${curatedMatch.reference} (Spotlight discovery)`
                                  : `${activeBook.name} ${selectedChapter}:${num}`
                              }
                            >
                              <span>v.{num}</span>
                              {curatedMatch && (
                                <span
                                  className="cz-tradition-dot"
                                  style={{
                                    width: 5,
                                    height: 5,
                                    backgroundColor: curatedMatch.hasTextualAssumption
                                      ? 'var(--accent-assumption)'
                                      : 'var(--accent-dss)',
                                  }}
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        }
                      )}
                    </div>
                  )}
                </section>

                <aside
                  className="archival-panel"
                  aria-label={`Original Sources Preserving Chapter ${selectedChapter}`}
                >
                  <h3 className="panel-heading">
                    Original Sources Preserving Chapter {selectedChapter} ({chapterManuscripts.length})
                  </h3>
                  <p className="panel-subtitle">
                    Ancient manuscripts covering {activeBook.name} {selectedChapter}, sorted oldest first.
                  </p>

                  <div className="cz-ms-gallery">
                    {chapterManuscripts.length === 0 ? (
                      <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', padding: '8px 0' }}>
                        No chapter-specific manuscript entries were loaded for this chapter.
                      </div>
                    ) : (
                      chapterManuscripts.map((ms) => {
                        const cov = ms.coverage.find((c) => c.bookId === activeBook.id);
                        const imgKey = `l3-${ms.id}`;
                        const showImg = Boolean(ms.imagePath) && !failedImages[imgKey];
                        const tradColor = getTraditionColor(ms.tradition);
                        const completenessLabel =
                          cov?.completeness === 'complete'
                            ? 'Complete book preserved'
                            : cov?.completeness === 'substantial'
                              ? 'Substantial preservation'
                              : 'Fragmentary witness';
                        return (
                          <button
                            key={ms.id}
                            type="button"
                            className="cz-ms-card"
                            onClick={() => onSelectManuscript(ms.id)}
                            style={{ borderLeft: `3px solid ${tradColor}` }}
                          >
                            {showImg ? (
                              <img
                                src={assetUrl(ms.imagePath!)}
                                alt={ms.name}
                                className="cz-ms-thumb"
                                onError={() =>
                                  setFailedImages((prev) => ({ ...prev, [imgKey]: true }))
                                }
                              />
                            ) : (
                              <div className="cz-ms-thumb-placeholder">
                                <span>{ms.siglum}</span>
                              </div>
                            )}
                            <div className="cz-ms-info">
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <strong style={{ fontSize: '0.88rem', color: 'var(--ink-primary)' }}>
                                  {ms.name}
                                </strong>
                                <span className="siglum" style={{ fontSize: '0.71rem' }}>
                                  {ms.siglum}
                                </span>
                              </div>
                              <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                                <span className="font-mono">{ms.dateDisplay}</span> · ~
                                {Math.round(ms.ageYears2026).toLocaleString()} yrs old
                              </div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                                {completenessLabel}
                                {cov && cov.verseRanges.length > 0
                                  ? ` · ${cov.verseRanges.join(', ')}`
                                  : ''}
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </aside>
              </div>
            </>
          )}

          {/* ==============================================================
              LEVEL 4 — VERSE & ORIGINAL SOURCES VIEW
              ============================================================== */}
          {depth === 4 && activeBook && (
            <>
              <div className="cz-l4-header">
                <div className="cz-l4-header-top">
                  <div>
                    <div className="eyebrow">
                      Verse &amp; Original Sources ·{' '}
                      {activeCuratedVerse ? 'Curated Spotlight Passage' : 'Chapter-Level Witness Trace'}
                    </div>
                    <h2 className="cz-chapter-title" style={{ marginBottom: 0 }}>
                      {activeCuratedVerse
                        ? activeCuratedVerse.reference
                        : `${activeBook.name} ${selectedChapter}:${selectedVerseNumber}`}
                    </h2>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {(() => {
                      const prevTarget =
                        activeCuratedVerse && activeCuratedVerse.chapter === selectedChapter
                          ? activeCuratedVerse.verse - 1
                          : selectedVerseNumber - 1;
                      const nextTarget =
                        activeCuratedVerse &&
                        activeCuratedVerse.chapter === selectedChapter &&
                        activeCuratedVerse.verseEnd !== undefined &&
                        activeCuratedVerse.verseEnd >= activeCuratedVerse.verse
                          ? activeCuratedVerse.verseEnd + 1
                          : selectedVerseNumber + 1;
                      return (
                        <>
                          <button
                            type="button"
                            className="btn-archival"
                            disabled={prevTarget < 1}
                            onClick={() => zoomToVerse(prevTarget)}
                            style={
                              prevTarget < 1 ? { opacity: 0.45, cursor: 'not-allowed' } : undefined
                            }
                          >
                            <ArrowLeft size={14} />
                            <span>Prev Verse</span>
                          </button>
                          <button
                            type="button"
                            className="btn-archival"
                            disabled={nextTarget > maxAllowedVerse}
                            onClick={() => zoomToVerse(nextTarget)}
                            style={
                              nextTarget > maxAllowedVerse
                                ? { opacity: 0.45, cursor: 'not-allowed' }
                                : undefined
                            }
                          >
                            <span>Next Verse</span>
                            <ArrowRight size={14} />
                          </button>
                        </>
                      );
                    })()}
                  </div>
                </div>

                {bookVerses.length > 0 && (
                  <div className="cz-curated-switcher">
                    <span className="eyebrow" style={{ fontSize: '0.67rem', marginRight: 4 }}>
                      Spotlight verses in {activeBook.name}:
                    </span>
                    {bookVerses.map((v) => {
                      const isActive = activeCuratedVerse?.id === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          className={`cz-pill-btn ${isActive ? 'is-active' : ''}`}
                          onClick={() => zoomToVerse(v.verse, v.id, v.chapter)}
                        >
                          {v.hasTextualAssumption && (
                            <span
                              className="cz-tradition-dot"
                              style={{
                                width: 6,
                                height: 6,
                                backgroundColor: isActive
                                  ? '#f29d8f'
                                  : 'var(--accent-assumption)',
                              }}
                              aria-hidden="true"
                            />
                          )}
                          <span>{v.reference}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <VerseScrollFlowInspector
                book={activeBook}
                chapter={selectedChapter}
                verse={selectedVerseNumber}
                englishText={currentLevel4EnglishText}
                translationLabel={translationShortLabel}
                isEsvLive={isEsvLive}
                isEsvFallback={isEsvFallback}
                esvError={esvError}
                onOpenEsvModal={openEsvModal}
                originalVerse={currentLevel4OriginalVerse}
                curatedProvenance={activeCuratedVerse}
                manuscripts={manuscripts}
                manuscriptsById={manuscriptsById}
                onSelectManuscript={onSelectManuscript}
                onSelectTradition={onSelectTradition}
              />

              {/* Heart of the View: Serene Cormorant Garamond ESV Verse Card */}
              {activeCuratedVerse ? (
                <section className="cz-esv-heart-card" aria-label="ESV Text and Footnotes">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <span className="eyebrow">
                      {activeCuratedVerse.esvResult.edition} · {activeCuratedVerse.reference}
                    </span>

                    {comparableReadings.length > 0 && (
                      <button
                        type="button"
                        className="btn-archival"
                        style={{ padding: '5px 11px', fontSize: '0.79rem' }}
                        onClick={() => setCompareReadingsMode((prev) => !prev)}
                      >
                        <GitCompare size={13} />
                        <span>
                          {compareReadingsMode
                            ? 'Show Clean ESV Text'
                            : 'Compare Ancient Wording'}
                        </span>
                      </button>
                    )}
                  </div>

                  {!compareReadingsMode ? (
                    <>
                      <blockquote className="cz-esv-quote">
                        “{activeCuratedVerse.esvText}”
                        {activeCuratedVerse.esvFootnotes.map((_, idx) => (
                          <span key={idx} className="cz-esv-footnote-mark">
                            [{idx + 1}]
                          </span>
                        ))}
                      </blockquote>

                      {activeCuratedVerse.esvFootnotes.length > 0 && (
                        <div className="cz-esv-footnotes">
                          <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
                            ESV Margin Footnotes
                          </span>
                          {activeCuratedVerse.esvFootnotes.map((fn, idx) => (
                            <div key={idx}>
                              <span
                                className="font-mono"
                                style={{ color: 'var(--accent-assumption)', marginRight: 6 }}
                              >
                                [{idx + 1}]
                              </span>
                              <span>{fn}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                        {activeCuratedVerse.esvResult.renderingNote}
                        {activeCuratedVerse.esvResult.footnoteExplanation && (
                          <div style={{ marginTop: 4 }}>
                            <strong>Footnote note:</strong>{' '}
                            {activeCuratedVerse.esvResult.footnoteExplanation}
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div
                        style={{
                          padding: '12px 14px',
                          background: 'var(--bg-parchment)',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--rule-hairline)',
                        }}
                      >
                        <div className="eyebrow" style={{ fontSize: '0.66rem', marginBottom: 4 }}>
                          ESV Main Translation
                        </div>
                        <div className="font-serif" style={{ fontSize: '1.25rem', lineHeight: 1.45 }}>
                          “{activeCuratedVerse.esvText}”
                        </div>
                      </div>
                      {comparableReadings.map((src, idx) => (
                        <div
                          key={`${src.siglum}-${idx}`}
                          style={{
                            padding: '11px 14px',
                            background: 'var(--bg-parchment)',
                            border: '1px solid var(--rule-hairline)',
                            borderLeft: `3px solid ${
                              src.badgeKind === 'variant'
                                ? 'var(--accent-assumption)'
                                : getTraditionColor(src.tradition)
                            }`,
                            borderRadius: 'var(--radius-sm)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.86rem' }}>
                              {src.label} ({src.siglum})
                            </strong>
                            <span className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>
                              {src.dateDisplay} · ~{Math.round(src.ageYears2026).toLocaleString()} yrs
                            </span>
                          </div>
                          {src.readingEnglish && (
                            <div className="font-serif" style={{ fontSize: '1.08rem', fontStyle: 'italic' }}>
                              “{src.readingEnglish}”
                            </div>
                          )}
                          {src.readingOriginal && (
                            <div className="font-mono" dir="auto" style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                              {src.readingOriginal}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              ) : (
                <section className="cz-esv-heart-card" aria-label="Chapter-Level Provenance Trace">
                  <span className="eyebrow">
                    ESV (2001 / 2016 / 2025 Text Edition) · Chapter-Level Provenance Trace
                  </span>
                  <div
                    className="font-serif"
                    style={{
                      fontSize: '1.6rem',
                      fontWeight: 600,
                      paddingLeft: 16,
                      borderLeft: '3px solid var(--rule-strong)',
                    }}
                  >
                    {activeBook.name} {selectedChapter}:{selectedVerseNumber}
                  </div>
                  <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                    {activeBook.name} {selectedChapter}:{selectedVerseNumber} is preserved across{' '}
                    <strong>
                      {chapterManuscripts.length} surviving ancient{' '}
                      {chapterManuscripts.length === 1 ? 'manuscript' : 'manuscripts'}
                    </strong>
                    {chapterManuscripts[0]
                      ? `, beginning with ${chapterManuscripts[0].name} (${chapterManuscripts[0].dateDisplay}, ~${Math.round(chapterManuscripts[0].ageYears2026).toLocaleString()} years old)`
                      : ''}
                    . In the ESV, this passage is translated from{' '}
                    <strong>
                      {activeBook.testament === 'OT'
                        ? 'Biblia Hebraica Stuttgartensia (BHS), anchored in the Masoretic Hebrew text and cross-checked against Dead Sea Scrolls and Septuagint witnesses'
                        : 'the Nestle-Aland NA28 & UBS5 critical Greek text, weighing the earliest papyri and 4th-century parchment codices'}
                    </strong>
                    .
                  </p>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                    Full public-domain text ({translationShortLabel}) and original-language lexical
                    analysis are displayed above; curated ESV quotations and apparatus footnotes are
                    included for spotlight passages.
                  </p>
                  {bookVerses.length > 0 && (
                    <div>
                      <button
                        type="button"
                        className="btn-archival"
                        onClick={() => {
                          const target = currentChapterSpotlights[0] ?? bookVerses[0];
                          zoomToVerse(target.verse, target.id, target.chapter);
                        }}
                      >
                        <Sparkles size={14} />
                        <span>
                          Explore Spotlight Passage: {(currentChapterSpotlights[0] ?? bookVerses[0]).reference}
                        </span>
                      </button>
                    </div>
                  )}
                </section>
              )}

              {/* Connected Original Sources (Visual Cards, Oldest First) */}
              <section className="archival-panel" aria-label="Connected Original Sources">
                <h3 className="panel-heading">
                  Connected Original Sources ({level4Sources.length})
                </h3>
                <p className="panel-subtitle">
                  Surviving ancient scrolls and codices preserving this passage, arranged from oldest
                  to newest. Click any archival photo to inspect the full manuscript.
                </p>

                {level4Sources.length === 0 ? (
                  <p style={{ margin: '14px 0 0', fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                    No chapter-specific manuscript records were matched in this dataset slice for{' '}
                    {activeBook.name} {selectedChapter}:{selectedVerseNumber}.
                  </p>
                ) : (
                  <div className="cz-witness-grid">
                    {level4Sources.map((src, idx) => {
                      const imgKey = `l4-${src.manuscriptId ?? src.siglum}-${idx}`;
                      const showPhoto = Boolean(src.imagePath) && !failedImages[imgKey];
                      const tradColor = getTraditionColor(src.tradition);
                      const hasModal = Boolean(src.manuscriptId && manuscriptsById.get(src.manuscriptId));

                      return (
                        <article
                          key={`${src.siglum}-${idx}`}
                          className="cz-witness-card"
                          style={{ borderTop: `3px solid ${tradColor}` }}
                        >
                          {showPhoto &&
                            (hasModal ? (
                              <button
                                type="button"
                                className="cz-witness-photo-btn"
                                onClick={() => onSelectManuscript(src.manuscriptId!)}
                                aria-label={`Inspect photograph of ${src.label}`}
                              >
                                <img
                                  src={assetUrl(src.imagePath!)}
                                  alt={src.label}
                                  className="cz-witness-photo"
                                  onError={() =>
                                    setFailedImages((prev) => ({ ...prev, [imgKey]: true }))
                                  }
                                />
                                <span className="cz-witness-photo-caption">
                                  <ExternalLink size={11} />
                                  Inspect Manuscript
                                </span>
                              </button>
                            ) : (
                              <img
                                src={assetUrl(src.imagePath!)}
                                alt={src.label}
                                className="cz-witness-photo"
                                onError={() =>
                                  setFailedImages((prev) => ({ ...prev, [imgKey]: true }))
                                }
                              />
                            ))}

                          <div className="cz-witness-body">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                              <div>
                                <h4 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 600 }}>
                                  {src.label}
                                </h4>
                                <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                                  <span className="font-mono">{src.dateDisplay}</span> · ~
                                  {Math.round(src.ageYears2026).toLocaleString()} yrs old
                                </div>
                              </div>
                              <span className="siglum" style={{ fontSize: '0.73rem' }}>
                                {src.siglum}
                              </span>
                            </div>

                            <div style={{ fontSize: '0.77rem', color: 'var(--ink-secondary)' }}>
                              {src.language}
                              {src.script ? ` · ${src.script}` : ''}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                              <span className={`cz-preservation-badge is-${src.badgeKind}`}>
                                {src.badgeLabel}
                              </span>
                              {src.alignmentNote && (
                                <span style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>
                                  {src.alignmentNote}
                                </span>
                              )}
                            </div>

                            {(src.readingEnglish || src.readingOriginal) && (
                              <div className="cz-witness-reading-box">
                                {src.readingEnglish && (
                                  <div className="font-serif" style={{ fontSize: '1.02rem', fontStyle: 'italic', lineHeight: 1.38 }}>
                                    “{src.readingEnglish}”
                                  </div>
                                )}
                                {src.readingOriginal && (
                                  <div className="font-mono" dir="auto" style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)', wordBreak: 'break-word' }}>
                                    {src.readingOriginal}
                                  </div>
                                )}
                              </div>
                            )}

                            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.48 }}>
                              {src.notes}
                            </p>

                            {hasModal && (
                              <div style={{ marginTop: 'auto', paddingTop: 4 }}>
                                <button
                                  type="button"
                                  className="btn-archival"
                                  style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                                  onClick={() => onSelectManuscript(src.manuscriptId!)}
                                >
                                  <span>View Full Archival Record</span>
                                  <ExternalLink size={12} />
                                </button>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* What Translators Had to Decide + How English Translations Evolved */}
              <div className="cz-l4-bottom-grid">
                <section className="archival-panel" aria-label="What Translators Had to Decide">
                  <h3 className="panel-heading">What Translators Had to Decide</h3>
                  <p className="panel-subtitle">
                    How scholars compared the surviving scrolls and whether any reconstruction was needed.
                  </p>

                  {activeCuratedVerse ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}>
                      <div
                        style={{
                          padding: '11px 13px',
                          background: 'var(--bg-parchment)',
                          border: '1px solid var(--rule-hairline)',
                          borderRadius: 'var(--radius-sm)',
                        }}
                      >
                        <div className="eyebrow" style={{ fontSize: '0.66rem', marginBottom: 4 }}>
                          Scholarly Reference Text
                        </div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                          {activeCuratedVerse.consolidatedSolution.edition}
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4, lineHeight: 1.48 }}>
                          {activeCuratedVerse.consolidatedSolution.textualBasis}
                        </div>
                      </div>

                      <div style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                        <strong style={{ color: 'var(--ink-primary)' }}>How the Scrolls Compare:</strong>{' '}
                        {activeCuratedVerse.consolidatedSolution.scholarlyRationale}
                      </div>

                      {activeCuratedVerse.hasTextualAssumption ? (
                        <div className="cz-decision-box is-assumption" role="note">
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.84rem', color: '#963829' }}>
                              <AlertTriangle size={14} />
                              Editorial Assumption / Decision Explained
                            </span>
                            <span className="cz-discovery-pill">
                              {CONFIDENCE_PLAIN_LABELS[activeCuratedVerse.confidenceLevel]}
                            </span>
                          </div>
                          {activeCuratedVerse.assumptionSummary && (
                            <p style={{ margin: 0, fontSize: '0.83rem', lineHeight: 1.5, color: 'var(--ink-primary)' }}>
                              {activeCuratedVerse.assumptionSummary}
                            </p>
                          )}
                          {activeCuratedVerse.consolidatedSolution.assumptionsRequired.length > 0 && (
                            <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.48 }}>
                              {activeCuratedVerse.consolidatedSolution.assumptionsRequired.map(
                                (req, i) => (
                                  <li key={i} style={{ marginBottom: 3 }}>
                                    {req}
                                  </li>
                                )
                              )}
                            </ul>
                          )}
                        </div>
                      ) : (
                        <div className="cz-decision-box is-consensus">
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.84rem', color: '#39553e' }}>
                              <CheckCircle2 size={14} />
                              Strong Ancient Agreement
                            </span>
                            <span className="cz-discovery-pill is-consensus">
                              {CONFIDENCE_PLAIN_LABELS[activeCuratedVerse.confidenceLevel]}
                            </span>
                          </div>
                          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.48 }}>
                            No missing lines or guesswork affect this verse—the surviving ancient copies agree on the wording.
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}>
                      <div
                        style={{
                          padding: '11px 13px',
                          background: 'var(--bg-parchment)',
                          border: '1px solid var(--rule-hairline)',
                          borderRadius: 'var(--radius-sm)',
                        }}
                      >
                        <div className="eyebrow" style={{ fontSize: '0.66rem', marginBottom: 4 }}>
                          Standard Critical Edition
                        </div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                          {activeBook.testament === 'OT'
                            ? 'Biblia Hebraica Stuttgartensia (BHS) / BHQ'
                            : 'Nestle-Aland NA28 & UBS5'}
                        </div>
                      </div>
                      <div className="cz-decision-box is-consensus">
                        <span style={{ fontWeight: 600, fontSize: '0.84rem', color: '#39553e' }}>
                          Book-Level Textual Profile ({activeBook.textualAssumptionsSummary.assumptionLevel} Assumptions)
                        </span>
                        <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                          {activeBook.textualAssumptionsSummary.summary}
                        </p>
                      </div>
                    </div>
                  )}
                </section>

                <section className="archival-panel" aria-label="How English Translations Evolved">
                  <h3 className="panel-heading">How English Translations Evolved</h3>
                  <p className="panel-subtitle">
                    From early Reformation Bibles to modern translations informed by rediscovered scrolls.
                  </p>

                  <div className="cz-timeline">
                    {timelineSteps.map((step, idx) => {
                      const discovery = isDiscoveryTimelineStep(step);
                      const isEsv = step.version.toUpperCase().includes('ESV');
                      return (
                        <div
                          key={`${step.version}-${step.year}-${idx}`}
                          className={`cz-timeline-step ${discovery ? 'is-discovery' : ''} ${
                            isEsv ? 'is-esv' : ''
                          }`}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                            <strong style={{ fontSize: '0.86rem' }}>{step.version}</strong>
                            <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                              {step.year}
                            </span>
                          </div>
                          {discovery && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.7rem', fontWeight: 600, color: 'var(--accent-dss)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                              <Sparkles size={11} />
                              Reshaped by manuscript discovery
                            </span>
                          )}
                          {step.rendering && (
                            <div className="font-serif" style={{ fontSize: '0.98rem', fontStyle: 'italic', color: 'var(--ink-primary)' }}>
                              “{step.rendering}”
                            </div>
                          )}
                          <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.46 }}>
                            {step.textualChoiceNote}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
