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
import { getTraditionColor } from '../constants/traditions';
import {
  DEFAULT_TRANSLATIONS,
  useBibleManifest,
  useBookText,
  useOriginalBookText,
} from '../hooks/useBibleText';
import { getExactFolioHighlightsForVerse } from '../data/scrollHighlights';
import { VerseScrollFlowInspector } from './VerseScrollFlowInspector';
import { useLanguage } from '../i18n';
import { localizeBookName, localizeCategory, localizeTradition } from '../i18n/bibleBooks';
import '../styles/canonZoom.css';

export interface CanonZoomExplorerProps {
  books: BookAnalysis[];
  manuscripts: Manuscript[];
  manuscriptsById: Map<string, Manuscript>;
  verseProvenances: VerseProvenance[];
  initialBookId?: string | null;
  translationId?: string;
  onChangeTranslation?: (id: string) => void;
  onSelectManuscript: (manuscriptId: string) => void;
  onSelectTradition: (tradition: ManuscriptTradition) => void;
  onOpenBookFlow: (bookId: string) => void;
}

type ZoomDepth = 1 | 2 | 3 | 4;
type PreservationBadgeKind = 'intact' | 'fragmentary' | 'damaged' | 'variant';
type TFn = (key: string, vars?: Record<string, string | number>) => string;

interface ShelfDefinition {
  id: string;
  labelKey: string;
  categories: BookCategory[];
  wide?: boolean;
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
  { id: 'law', labelKey: 'canonzoom.shelf.law', categories: ['Pentateuch'] },
  { id: 'history', labelKey: 'canonzoom.shelf.history', categories: ['Historical'] },
  {
    id: 'poetry',
    labelKey: 'canonzoom.shelf.poetry',
    categories: ['Wisdom & Poetry'],
  },
  {
    id: 'prophets',
    labelKey: 'canonzoom.shelf.prophets',
    categories: ['Major Prophets', 'Minor Prophets'],
    wide: true,
  },
];

const NT_SHELVES: ShelfDefinition[] = [
  { id: 'gospels', labelKey: 'canonzoom.shelf.gospels', categories: ['Gospels'] },
  { id: 'acts', labelKey: 'canonzoom.shelf.acts', categories: ['Acts'] },
  {
    id: 'paul',
    labelKey: 'canonzoom.shelf.paul',
    categories: ['Pauline Epistles'],
    wide: true,
  },
  {
    id: 'general',
    labelKey: 'canonzoom.shelf.general',
    categories: ['General Epistles'],
  },
  { id: 'revelation', labelKey: 'canonzoom.shelf.revelation', categories: ['Apocalyptic'] },
];

const ICONIC_BOOKS: Array<{ id: string; hookKey: string }> = [
  { id: 'isaiah', hookKey: 'canonzoom.iconic.isaiah' },
  { id: 'psalms', hookKey: 'canonzoom.iconic.psalms' },
  { id: '1-samuel', hookKey: 'canonzoom.iconic.1-samuel' },
  { id: 'john', hookKey: 'canonzoom.iconic.john' },
  { id: 'romans', hookKey: 'canonzoom.iconic.romans' },
  { id: 'revelation', hookKey: 'canonzoom.iconic.revelation' },
];

const PLAIN_ENGLISH_TERM_INDICES = [0, 1, 2, 3, 4, 5, 6];

const PRESERVATION_BADGE_KEYS: Record<PreservationBadgeKind, string> = {
  intact: 'canonzoom.badge.intact',
  fragmentary: 'canonzoom.badge.fragmentary',
  damaged: 'canonzoom.badge.damaged',
  variant: 'canonzoom.badge.variant',
};

const CONFIDENCE_PLAIN_KEYS: Record<VerseProvenance['confidenceLevel'], string> = {
  high: 'canonzoom.conf.high',
  moderate: 'canonzoom.conf.moderate',
  disputed: 'canonzoom.conf.disputed',
  conjectural: 'canonzoom.conf.conjectural',
};

const DEPTH_LABEL_KEYS: Record<ZoomDepth, string> = {
  1: 'canonzoom.depth.1',
  2: 'canonzoom.depth.2',
  3: 'canonzoom.depth.3',
  4: 'canonzoom.depth.4',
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

function buildLaySurvivalSummary(
  book: BookAnalysis,
  oldestMs: Manuscript | undefined,
  t: TFn
): string {
  const langs = book.languages.map((l) => l.language).join(t('canonzoom.summary.and'));
  const oldestPiece = oldestMs
    ? `${oldestMs.name} (${oldestMs.siglum}, ${oldestMs.dateDisplay})`
    : t('canonzoom.summary.survivingFrom', { date: book.oldestSourceDateDisplay });
  const ageStr = Math.round(book.oldestSourceAgeYears).toLocaleString();
  const baseSummary = book.textualAssumptionsSummary.summary;
  const firstSentence = t('canonzoom.summary.first', {
    langs,
    book: book.name,
    count: book.manuscriptIds.length,
    age: ageStr,
    piece: oldestPiece,
  });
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

function getSpotlightTag(
  v: VerseProvenance,
  t: TFn
): { label: string; tone: 'assumption' | 'dss' | 'papyri' | 'consensus' } {
  if (v.hasTextualAssumption) {
    return { label: t('canonzoom.tag.assumption'), tone: 'assumption' };
  }
  if (v.originalScrolls.some((w) => w.tradition === 'dead_sea_scrolls')) {
    return { label: t('canonzoom.tag.dss'), tone: 'dss' };
  }
  if (v.originalScrolls.some((w) => w.tradition === 'nt_papyri')) {
    return { label: t('canonzoom.tag.papyri'), tone: 'papyri' };
  }
  return { label: t('canonzoom.tag.consensus'), tone: 'consensus' };
}

function isDiscoveryTimelineStep(step: VerseTranslationStep): boolean {
  const text = `${step.version} ${step.textualChoiceNote}`.toLowerCase();
  return DISCOVERY_KEYWORDS.some((kw) => text.includes(kw));
}

function buildBookTranslationTimeline(book: BookAnalysis, t: TFn): VerseTranslationStep[] {
  if (book.testament === 'OT') {
    return [
      {
        version: 'William Tyndale & Coverdale',
        year: 1535,
        rendering: '',
        textualChoiceNote: t('canonzoom.tl.ot.0'),
      },
      {
        version: 'King James Version (KJV)',
        year: 1611,
        rendering: '',
        textualChoiceNote: t('canonzoom.tl.ot.1'),
      },
      {
        version: 'American Standard Version (ASV)',
        year: 1901,
        rendering: '',
        textualChoiceNote: t('canonzoom.tl.ot.2'),
      },
      {
        version: 'Revised Standard Version (RSV)',
        year: 1952,
        rendering: '',
        textualChoiceNote: t('canonzoom.tl.ot.3'),
      },
      {
        version: 'English Standard Version (ESV)',
        year: 2016,
        rendering: '',
        textualChoiceNote: t('canonzoom.tl.ot.4'),
      },
    ];
  }

  return [
    {
      version: 'William Tyndale New Testament',
      year: 1526,
      rendering: '',
      textualChoiceNote: t('canonzoom.tl.nt.0'),
    },
    {
      version: 'King James Version (KJV)',
      year: 1611,
      rendering: '',
      textualChoiceNote: t('canonzoom.tl.nt.1'),
    },
    {
      version: 'Revised Version / ASV',
      year: 1901,
      rendering: '',
      textualChoiceNote: t('canonzoom.tl.nt.2'),
    },
    {
      version: 'Revised Standard Version (RSV)',
      year: 1946,
      rendering: '',
      textualChoiceNote: t('canonzoom.tl.nt.3'),
    },
    {
      version: 'English Standard Version (ESV)',
      year: 2016,
      rendering: '',
      textualChoiceNote: t('canonzoom.tl.nt.4'),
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
  onSelectManuscript,
  onSelectTradition,
  onOpenBookFlow,
}) => {
  const { t, lang } = useLanguage();
  const booksMap = useMemo(() => {
    const map = new Map<string, BookAnalysis>();
    for (const b of books) map.set(b.id, b);
    return map;
  }, [books]);

  const [localTranslationId, setLocalTranslationId] = useState<string>('bsb');
  const activeTranslationId = translationId ?? localTranslationId;
  const handleTranslationChange = onChangeTranslation ?? setLocalTranslationId;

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

  const translationShortLabel =
    activeTranslationMeta?.shortName ?? (activeTranslationId || 'bsb').toUpperCase();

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
        normalizeSearchText(localizeBookName(book.id, 'en')).includes(q) ||
        normalizeSearchText(localizeBookName(book.id, 'es')).includes(q) ||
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
          alignmentNote = t('canonzoom.align.variant');
        } else if (w.status === 'lacuna' || w.status === 'absent') {
          badgeKind = 'damaged';
          alignmentNote =
            w.status === 'absent'
              ? t('canonzoom.align.absent')
              : t('canonzoom.align.lacuna');
        } else {
          badgeKind = cov?.completeness === 'fragmentary' ? 'fragmentary' : 'intact';
          alignmentNote = t('canonzoom.align.match');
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
          badgeLabel: t(PRESERVATION_BADGE_KEYS[badgeKind]),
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
        cov && cov.verseRanges.length > 0
          ? cov.verseRanges.join(', ')
          : t('canonzoom.align.chapter', { n: selectedChapter });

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
        badgeLabel: t(PRESERVATION_BADGE_KEYS[badgeKind]),
        alignmentNote:
          cov?.completeness === 'complete'
            ? t('canonzoom.align.entireBook', { ranges })
            : t('canonzoom.align.preserves', { ranges }),
        readingOriginal: null,
        readingEnglish: null,
        notes: ms.summary,
      };
    });
  }, [activeBook, activeCuratedVerse, chapterManuscripts, manuscriptsById, selectedChapter, t]);

  const timelineSteps = useMemo(() => {
    if (!activeBook) return [];
    if (activeCuratedVerse) {
      return [...activeCuratedVerse.translationEfforts].sort((a, b) => a.year - b.year);
    }
    return buildBookTranslationTimeline(activeBook, t);
  }, [activeBook, activeCuratedVerse, t]);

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
      <div className="cz-sticky-bar" role="navigation" aria-label={t('canonzoom.breadcrumbAria')}>
        <div className="cz-sticky-inner">
          <div className="cz-breadcrumb">
            <button
              type="button"
              className={`cz-crumb-btn ${depth === 1 ? 'is-current' : ''}`}
              onClick={zoomToWholeBible}
              aria-current={depth === 1 ? 'location' : undefined}
            >
              <BookOpen size={14} />
              <span>{t('canonzoom.all66')}</span>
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
                  <span>{t('canonzoom.chapterN', { n: selectedChapter })}</span>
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
                    {t('canonzoom.verseN', {
                      n: activeCuratedVerse ? activeCuratedVerse.verse : selectedVerseNumber,
                    })}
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
                <span>{t('canonzoom.zoomOut')}</span>
              </button>
            )}

            <div className="cz-depth-pill" aria-label={t(DEPTH_LABEL_KEYS[depth])}>
              <span className="cz-depth-dots" aria-hidden="true">
                {([1, 2, 3, 4] as ZoomDepth[]).map((lvl) => (
                  <span
                    key={lvl}
                    className={`cz-depth-dot ${lvl <= depth ? 'is-filled' : ''}`}
                  />
                ))}
              </span>
              <span>{t(DEPTH_LABEL_KEYS[depth])}</span>
            </div>

            <button
              type="button"
              className={`cz-terms-btn ${showTerms ? 'is-open' : ''}`}
              aria-expanded={showTerms}
              onClick={() => setShowTerms((prev) => !prev)}
            >
              <HelpCircle size={14} />
              <span>{t('canonzoom.terms')}</span>
            </button>
          </div>
        </div>

        {showTerms && (
          <div className="cz-terms-drawer" role="region" aria-label={t('canonzoom.termsAria')}>
            <div className="cz-terms-inner">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span className="eyebrow">
                  {t('canonzoom.termsGuide')}
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 26, height: 26 }}
                  onClick={() => setShowTerms(false)}
                  aria-label={t('canonzoom.termsClose')}
                >
                  <X size={14} />
                </button>
              </div>
              <div className="cz-terms-grid">
                {PLAIN_ENGLISH_TERM_INDICES.map((idx) => (
                  <div key={idx} className="cz-term-card">
                    <div className="cz-term-title">{t(`canonzoom.term.${idx}.term`)}</div>
                    <div className="cz-term-desc">{t(`canonzoom.term.${idx}.def`)}</div>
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
                  <div className="eyebrow">{t('canonzoom.l1.eyebrow')}</div>
                  <h2 className="cz-l1-title">{t('canonzoom.l1.title')}</h2>
                  <p className="cz-l1-lead">{t('canonzoom.l1.lead')}</p>
                </div>

                <div className="cz-l1-controls">
                  <div className="cz-search-box">
                    <Search size={15} className="search-icon" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t('canonzoom.l1.searchPlaceholder')}
                      aria-label={t('canonzoom.l1.searchAria')}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="search-clear"
                        onClick={() => setSearchQuery('')}
                        aria-label={t('canonzoom.l1.clearAria')}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  <select
                    className="select-archival"
                    value={testamentFilter}
                    onChange={(e) => setTestamentFilter(e.target.value as 'ALL' | 'OT' | 'NT')}
                    aria-label={t('canonzoom.l1.filterAria')}
                  >
                    <option value="ALL">{t('canonzoom.all66')}</option>
                    <option value="OT">{t('canonzoom.l1.otOption')}</option>
                    <option value="NT">{t('canonzoom.l1.ntOption')}</option>
                  </select>
                </div>
              </div>

              {/* Iconic Starter Suggestion Row */}
              <div className="cz-iconic-strip">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span className="eyebrow">{t('canonzoom.l1.iconicEyebrow')}</span>
                  <span style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    {t('canonzoom.l1.iconicSub')}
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
                        <span className="cz-iconic-hook">· {t(item.hookKey)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Old Testament & New Testament Shelves */}
              {filteredBooks.length === 0 ? (
                <div className="archival-panel empty-state">
                  {t('canonzoom.l1.emptyBefore', { q: searchQuery })}
                  <strong>{localizeBookName('isaiah', lang)}</strong>
                  {t('canonzoom.l1.emptyMid')}
                  <strong>P52</strong>
                  {t('canonzoom.l1.emptyAfter')}
                </div>
              ) : (
                <>
                  {(testamentFilter === 'ALL' || testamentFilter === 'OT') &&
                    filteredBooks.some((b) => b.testament === 'OT') && (
                      <section className="cz-testament-block" aria-label={t('canonzoom.ot')}>
                        <div className="cz-testament-header">
                          <h3 className="cz-testament-title">{t('canonzoom.otTitle')}</h3>
                          <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                            {t('canonzoom.otSub')}
                          </span>
                        </div>

                        <div className="cz-shelves-grid">
                          {OT_SHELVES.map((shelf) => {
                            const shelfBooks = filteredBooks.filter(
                              (b) =>
                                b.testament === 'OT' &&
                                shelf.categories.includes(localizeCategory(b.category, 'en') as BookCategory)
                            );
                            if (shelfBooks.length === 0) return null;
                            return (
                              <div
                                key={shelf.id}
                                className={`cz-shelf-card ${shelf.wide ? 'is-wide' : ''}`}
                              >
                                <div className="cz-shelf-head">
                                  <h4 className="cz-shelf-title">{t(shelf.labelKey)}</h4>
                                  <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                                    {t(shelfBooks.length === 1 ? 'canonzoom.book1' : 'canonzoom.bookN', {
                                      n: shelfBooks.length,
                                    })}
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
                                              title={localizeTradition(primaryTrad, lang)}
                                              aria-hidden="true"
                                            />
                                            <span className="cz-book-name">{localizeBookName(book.id, lang)}</span>
                                          </span>
                                          {spotlightCount > 0 && (
                                            <span
                                              className="cz-spotlight-badge"
                                              title={t(
                                                spotlightCount === 1
                                                  ? 'canonzoom.spotlightTitle1'
                                                  : 'canonzoom.spotlightTitleN',
                                                { n: spotlightCount }
                                              )}
                                            >
                                              <Sparkles size={10} />
                                              {spotlightCount}
                                            </span>
                                          )}
                                        </div>
                                        <div className="cz-book-meta">
                                          <span className="font-mono">
                                            {t('canonzoom.yrsMedian', {
                                              n: Math.round(book.medianOldestSourceAgeYears).toLocaleString(),
                                            })}
                                          </span>
                                          <span>{t('canonzoom.chShort', { n: book.chapterCount })}</span>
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
                      <section className="cz-testament-block" aria-label={t('canonzoom.nt')}>
                        <div className="cz-testament-header">
                          <h3 className="cz-testament-title">{t('canonzoom.ntTitle')}</h3>
                          <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                            {t('canonzoom.ntSub')}
                          </span>
                        </div>

                        <div className="cz-shelves-grid">
                          {NT_SHELVES.map((shelf) => {
                            const shelfBooks = filteredBooks.filter(
                              (b) =>
                                b.testament === 'NT' &&
                                shelf.categories.includes(localizeCategory(b.category, 'en') as BookCategory)
                            );
                            if (shelfBooks.length === 0) return null;
                            return (
                              <div
                                key={shelf.id}
                                className={`cz-shelf-card ${shelf.wide ? 'is-wide' : ''}`}
                              >
                                <div className="cz-shelf-head">
                                  <h4 className="cz-shelf-title">{t(shelf.labelKey)}</h4>
                                  <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                                    {t(shelfBooks.length === 1 ? 'canonzoom.book1' : 'canonzoom.bookN', {
                                      n: shelfBooks.length,
                                    })}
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
                                              title={localizeTradition(primaryTrad, lang)}
                                              aria-hidden="true"
                                            />
                                            <span className="cz-book-name">{localizeBookName(book.id, lang)}</span>
                                          </span>
                                          {spotlightCount > 0 && (
                                            <span
                                              className="cz-spotlight-badge"
                                              title={t(
                                                spotlightCount === 1
                                                  ? 'canonzoom.spotlightTitle1'
                                                  : 'canonzoom.spotlightTitleN',
                                                { n: spotlightCount }
                                              )}
                                            >
                                              <Sparkles size={10} />
                                              {spotlightCount}
                                            </span>
                                          )}
                                        </div>
                                        <div className="cz-book-meta">
                                          <span className="font-mono">
                                            {t('canonzoom.yrsMedian', {
                                              n: Math.round(book.medianOldestSourceAgeYears).toLocaleString(),
                                            })}
                                          </span>
                                          <span>{t('canonzoom.chShort', { n: book.chapterCount })}</span>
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
                      {t('canonzoom.l2.eyebrow', {
                        order: activeBook.order,
                        testament: activeBook.testament === 'OT' ? t('canonzoom.ot') : t('canonzoom.nt'),
                        category: localizeCategory(activeBook.category, lang),
                      })}
                    </div>
                    <h2 className="cz-book-display-title">{localizeBookName(activeBook.id, lang)}</h2>
                    <p className="cz-survival-summary">
                      {buildLaySurvivalSummary(
                        activeBook,
                        manuscriptsById.get(activeBook.oldestSourceManuscriptId),
                        t
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="btn-archival"
                    onClick={() => onOpenBookFlow(activeBook.id)}
                  >
                    <span>{t('canonzoom.l2.openFlow')}</span>
                    <ArrowRight size={14} />
                  </button>
                </div>

                {/* Key Age Metrics */}
                <div className="cz-metrics-grid">
                  <div className="cz-metric-card">
                    <div className="eyebrow" style={{ fontSize: '0.68rem' }}>
                      {t('canonzoom.l2.oldest')}
                    </div>
                    <div className="cz-metric-value">
                      {t('canonzoom.approxYrs', {
                        n: Math.round(activeBook.oldestSourceAgeYears).toLocaleString(),
                      })}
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
                      {t('canonzoom.l2.avg')}
                    </div>
                    <div className="cz-metric-value">
                      {t('canonzoom.approxYrs', {
                        n: Math.round(activeBook.averageOldestSourceAgeYears).toLocaleString(),
                      })}
                    </div>
                    <div className="cz-metric-sub">
                      {t(
                        activeBook.chapterCount === 1
                          ? 'canonzoom.l2.mean1'
                          : 'canonzoom.l2.meanN',
                        { n: activeBook.chapterCount }
                      )}
                    </div>
                  </div>

                  <div className="cz-metric-card">
                    <div className="eyebrow" style={{ fontSize: '0.68rem' }}>
                      {t('canonzoom.l2.median')}
                    </div>
                    <div className="cz-metric-value">
                      {t('canonzoom.approxYrs', {
                        n: Math.round(activeBook.medianOldestSourceAgeYears).toLocaleString(),
                      })}
                    </div>
                    <div className="cz-metric-sub">
                      {t('canonzoom.l2.typical', { n: activeBook.verseCount.toLocaleString() })}
                    </div>
                  </div>
                </div>

                {/* Compact Horizontal Source-% Bar + Clickable Tradition Pills */}
                <div className="cz-source-bar-wrap">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <span className="eyebrow" style={{ fontSize: '0.68rem' }}>
                      {t('canonzoom.l2.tradHeading', { book: activeBook.name })}
                    </span>
                    <span style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                      {t('canonzoom.l2.tradHint')}
                    </span>
                  </div>

                  <div className="breakdown-bar" role="img" aria-label={t('canonzoom.l2.breakdownAria')}>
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
                          title={item.notes ?? t('canonzoom.l2.learnAbout', { label: item.label })}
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
                <section className="archival-panel" aria-label={t('canonzoom.l2.chaptersAria')}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <h3 className="panel-heading">
                        {t('canonzoom.l2.chooseChapter', { n: activeBook.chapterCount })}
                      </h3>
                      <p className="panel-subtitle">
                        {t('canonzoom.l2.chooseSub')}
                      </p>
                    </div>
                    {bookVerses.length > 0 && (
                      <span className="cz-spotlight-badge">
                        <Sparkles size={11} />
                        {t(
                          bookVerses.length === 1
                            ? 'canonzoom.l2.spotlightVerses1'
                            : 'canonzoom.l2.spotlightVersesN',
                          { n: bookVerses.length }
                        )}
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
                            <div className="cz-chapter-num">{t('canonzoom.l2.chShort', { n: ch })}</div>
                            {meta ? (
                              <>
                                <div className="cz-chapter-age">
                                  {t('canonzoom.approxYrs', {
                                    n: Math.round(meta.ageYears2026).toLocaleString(),
                                  })}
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
                                    ? t('canonzoom.l2.spotlightDiscovery', { n: chSpotlights.length })
                                    : t('canonzoom.l2.variantNote')
                                }
                              >
                                <Sparkles size={9} />
                                {chSpotlights.length > 0 ? chSpotlights.length : t('canonzoom.l2.note')}
                              </span>
                            )}
                          </button>
                        );
                      }
                    )}
                  </div>
                </section>

                <aside className="archival-panel" aria-label={t('canonzoom.l2.sourcesAria', { book: activeBook.name })}>
                  <h3 className="panel-heading">
                    {t('canonzoom.l2.sourcesHeading', { n: bookManuscripts.length })}
                  </h3>
                  <p className="panel-subtitle">
                    {t('canonzoom.l2.sourcesSub', { book: activeBook.name })}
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
                              {t('canonzoom.yrsOld', { n: Math.round(ms.ageYears2026).toLocaleString() })}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: tradColor, fontWeight: 600 }}>
                              {localizeTradition(ms.tradition, lang)}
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
                    {t('canonzoom.l3.eyebrow', {
                      testament: activeBook.testament === 'OT' ? t('canonzoom.ot') : t('canonzoom.nt'),
                      ch: selectedChapter,
                      total: activeBook.chapterCount,
                    })}
                  </div>
                  <h2 className="cz-chapter-title">
                    {t('canonzoom.l3.title', { book: activeBook.name, ch: selectedChapter })}
                  </h2>
                  {(() => {
                    const chMeta = chapterMetaMap.get(selectedChapter);
                    if (!chMeta) {
                      return (
                        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                          {t(
                            chapterManuscripts.length === 1
                              ? 'canonzoom.l3.preserved1'
                              : 'canonzoom.l3.preservedN',
                            { n: chapterManuscripts.length }
                          )}
                        </p>
                      );
                    }
                    return (
                      <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                        {t('canonzoom.l3.oldestWitness')}<strong>{chMeta.oldestManuscriptName}</strong>{' '}
                        <span className="siglum" style={{ fontSize: '0.74rem' }}>
                          {chMeta.oldestManuscriptSiglum}
                        </span>{' '}
                        ({chMeta.dateDisplay}, ~{t('canonzoom.yrsOld', { n: Math.round(chMeta.ageYears2026).toLocaleString() })})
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
                    <span>{t('canonzoom.l3.prevChapter')}</span>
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
                    <span>{t('canonzoom.l3.nextChapter')}</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>

              {/* Top Spotlight Strip when Chapter has Curated Verses */}
              {currentChapterSpotlights.length > 0 && (
                <section aria-label={t('canonzoom.l3.spotlightAria')}>
                  <div style={{ marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <span className="eyebrow">
                      {t('canonzoom.l3.spotlightEyebrow', {
                        book: activeBook.name,
                        ch: selectedChapter,
                      })}
                    </span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                      {t('canonzoom.l3.spotlightHint')}
                    </span>
                  </div>
                  <div className="cz-spotlight-strip">
                    {currentChapterSpotlights.map((v) => {
                      const tag = getSpotlightTag(v, t);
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
                            {t(
                              v.originalScrolls.length === 1
                                ? 'canonzoom.l3.inspect1'
                                : 'canonzoom.l3.inspectN',
                              { n: v.originalScrolls.length }
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Split: All Verses in Chapter (Readable Full Text) + Always-Visible Chapter Original Sources */}
              <div className="cz-l3-split">
                <section className="archival-panel" aria-label={t('canonzoom.l3.allVersesAria', { ch: selectedChapter })}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <h3 className="panel-heading">
                        {t('canonzoom.l3.read', { book: activeBook.name, ch: selectedChapter })}
                      </h3>
                      <p className="panel-subtitle">
                        {t('canonzoom.l3.readSub')}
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
                        {t('canonzoom.l3.goTo')}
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
                        {t('canonzoom.l3.zoom')}
                      </button>
                    </form>
                  </div>

                  <div className="cz-chapter-reader-bar">
                    <span style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                      <strong style={{ color: 'var(--ink-primary)' }}>
                        {activeTranslationMeta?.name ?? translationShortLabel}
                      </strong>{' '}
                      · {activeTranslationMeta?.license ?? t('canonzoom.l3.publicDomain')}
                    </span>

                    <div className="translation-pill-group" role="group" aria-label={t('canonzoom.l3.translationAria')}>
                      {availableTranslations.map((tr) => (
                        <button
                          key={tr.id}
                          type="button"
                          className={`translation-pill-btn ${
                            activeTranslationId === tr.id ? 'is-active' : ''
                          }`}
                          onClick={() => handleTranslationChange(tr.id)}
                          title={tr.name}
                        >
                          <span>{tr.shortName}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {bookTextLoading ? (
                    <div style={{ padding: '22px 12px', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                      {t('canonzoom.l3.loading', {
                        book: activeBook.name,
                        ch: selectedChapter,
                        tr: translationShortLabel,
                      })}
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
                                ? t('canonzoom.l3.spotlightSuffix', { ref: curatedMatch.reference })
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
                                      <span>{t('canonzoom.l3.scrollLetters')}</span>
                                    </span>
                                  )}
                                  {hasAssumption && (
                                    <span className="cz-verse-badge-assumption">
                                      <Sparkles size={11} />
                                      <span>{t('canonzoom.l3.esvNote')}</span>
                                    </span>
                                  )}
                                  {curatedMatch && !hasAssumption && (
                                    <span className="cz-verse-badge-spotlight">
                                      <Sparkles size={11} />
                                      <span>{t('canonzoom.l3.spotlightWitness')}</span>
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
                                  ? t('canonzoom.l3.spotlightSuffix', { ref: curatedMatch.reference })
                                  : `${activeBook.name} ${selectedChapter}:${num}`
                              }
                            >
                              <span>{t('canonzoom.l3.vShort', { n: num })}</span>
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
                  aria-label={t('canonzoom.l3.origAria', { ch: selectedChapter })}
                >
                  <h3 className="panel-heading">
                    {t('canonzoom.l3.origHeading', {
                      ch: selectedChapter,
                      n: chapterManuscripts.length,
                    })}
                  </h3>
                  <p className="panel-subtitle">
                    {t('canonzoom.l3.origSub', { book: activeBook.name, ch: selectedChapter })}
                  </p>

                  <div className="cz-ms-gallery">
                    {chapterManuscripts.length === 0 ? (
                      <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', padding: '8px 0' }}>
                        {t('canonzoom.l3.noEntries')}
                      </div>
                    ) : (
                      chapterManuscripts.map((ms) => {
                        const cov = ms.coverage.find((c) => c.bookId === activeBook.id);
                        const imgKey = `l3-${ms.id}`;
                        const showImg = Boolean(ms.imagePath) && !failedImages[imgKey];
                        const tradColor = getTraditionColor(ms.tradition);
                        const completenessLabel =
                          cov?.completeness === 'complete'
                            ? t('canonzoom.l3.complete')
                            : cov?.completeness === 'substantial'
                              ? t('canonzoom.l3.substantial')
                              : t('canonzoom.l3.fragmentary');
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
                                {t('canonzoom.yrsOld', { n: Math.round(ms.ageYears2026).toLocaleString() })}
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
                      {t('canonzoom.l4.eyebrow')}
                      {activeCuratedVerse ? t('canonzoom.l4.curated') : t('canonzoom.l4.chapterTrace')}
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
                            <span>{t('canonzoom.l4.prevVerse')}</span>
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
                            <span>{t('canonzoom.l4.nextVerse')}</span>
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
                      {t('canonzoom.l4.spotlightIn', { book: activeBook.name })}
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
                originalVerse={currentLevel4OriginalVerse}
                curatedProvenance={activeCuratedVerse}
                manuscripts={manuscripts}
                manuscriptsById={manuscriptsById}
                onSelectManuscript={onSelectManuscript}
                onSelectTradition={onSelectTradition}
              />

              {/* Heart of the View: Serene Cormorant Garamond ESV Verse Card */}
              {activeCuratedVerse ? (
                <section className="cz-esv-heart-card" aria-label={t('canonzoom.l4.esvAria')}>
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
                            ? t('canonzoom.l4.showClean')
                            : t('canonzoom.l4.compare')}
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
                            {t('canonzoom.l4.footnotes')}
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
                            <strong>{t('canonzoom.l4.footnoteNote')}</strong>{' '}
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
                          {t('canonzoom.l4.esvMain')}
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
                              {src.dateDisplay} ·{' '}
                              {t('canonzoom.approxYrs', {
                                n: Math.round(src.ageYears2026).toLocaleString(),
                              })}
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
                <section className="cz-esv-heart-card" aria-label={t('canonzoom.l4.traceAria')}>
                  <span className="eyebrow">
                    {t('canonzoom.l4.traceEyebrow')}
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
                    {t('canonzoom.l4.preservedAcross', {
                      ref: `${activeBook.name} ${selectedChapter}:${selectedVerseNumber}`,
                    })}
                    <strong>
                      {t(
                        chapterManuscripts.length === 1
                          ? 'canonzoom.l4.surviving1'
                          : 'canonzoom.l4.survivingN',
                        { n: chapterManuscripts.length }
                      )}
                    </strong>
                    {chapterManuscripts[0]
                      ? t('canonzoom.l4.beginning', {
                          name: chapterManuscripts[0].name,
                          date: chapterManuscripts[0].dateDisplay,
                          age: Math.round(chapterManuscripts[0].ageYears2026).toLocaleString(),
                        })
                      : ''}
                    {t('canonzoom.l4.translatedFrom')}
                    <strong>
                      {activeBook.testament === 'OT'
                        ? t('canonzoom.l4.otBasis')
                        : t('canonzoom.l4.ntBasis')}
                    </strong>
                    .
                  </p>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                    {t('canonzoom.l4.fullText', { tr: translationShortLabel })}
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
                          {t('canonzoom.l4.explore', {
                            ref: (currentChapterSpotlights[0] ?? bookVerses[0]).reference,
                          })}
                        </span>
                      </button>
                    </div>
                  )}
                </section>
              )}

              {/* Connected Original Sources (Visual Cards, Oldest First) */}
              <section className="archival-panel" aria-label={t('canonzoom.l4.connectedAria')}>
                <h3 className="panel-heading">
                  {t('canonzoom.l4.connectedHeading', { n: level4Sources.length })}
                </h3>
                <p className="panel-subtitle">
                  {t('canonzoom.l4.connectedSub')}
                </p>

                {level4Sources.length === 0 ? (
                  <p style={{ margin: '14px 0 0', fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                    {t('canonzoom.l4.noRecords', {
                      ref: `${activeBook.name} ${selectedChapter}:${selectedVerseNumber}`,
                    })}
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
                                aria-label={t('canonzoom.l4.inspectPhoto', { label: src.label })}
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
                                  {t('canonzoom.l4.inspectMs')}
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
                                  {t('canonzoom.yrsOld', { n: Math.round(src.ageYears2026).toLocaleString() })}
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
                                  <span>{t('canonzoom.l4.viewRecord')}</span>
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
                <section className="archival-panel" aria-label={t('canonzoom.l4.decide')}>
                  <h3 className="panel-heading">{t('canonzoom.l4.decide')}</h3>
                  <p className="panel-subtitle">
                    {t('canonzoom.l4.decideSub')}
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
                          {t('canonzoom.l4.refText')}
                        </div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                          {activeCuratedVerse.consolidatedSolution.edition}
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4, lineHeight: 1.48 }}>
                          {activeCuratedVerse.consolidatedSolution.textualBasis}
                        </div>
                      </div>

                      <div style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                        <strong style={{ color: 'var(--ink-primary)' }}>{t('canonzoom.l4.howCompare')}</strong>{' '}
                        {activeCuratedVerse.consolidatedSolution.scholarlyRationale}
                      </div>

                      {activeCuratedVerse.hasTextualAssumption ? (
                        <div className="cz-decision-box is-assumption" role="note">
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.84rem', color: '#963829' }}>
                              <AlertTriangle size={14} />
                              {t('canonzoom.l4.editorial')}
                            </span>
                            <span className="cz-discovery-pill">
                              {t(CONFIDENCE_PLAIN_KEYS[activeCuratedVerse.confidenceLevel])}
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
                              {t('canonzoom.l4.agreement')}
                            </span>
                            <span className="cz-discovery-pill is-consensus">
                              {t(CONFIDENCE_PLAIN_KEYS[activeCuratedVerse.confidenceLevel])}
                            </span>
                          </div>
                          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.48 }}>
                            {t('canonzoom.l4.noMissing')}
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
                          {t('canonzoom.l4.criticalEd')}
                        </div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                          {activeBook.testament === 'OT'
                            ? 'Biblia Hebraica Stuttgartensia (BHS) / BHQ'
                            : 'Nestle-Aland NA28 & UBS5'}
                        </div>
                      </div>
                      <div className="cz-decision-box is-consensus">
                        <span style={{ fontWeight: 600, fontSize: '0.84rem', color: '#39553e' }}>
                          {t('canonzoom.l4.profile', {
                            level: activeBook.textualAssumptionsSummary.assumptionLevel,
                          })}
                        </span>
                        <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                          {activeBook.textualAssumptionsSummary.summary}
                        </p>
                      </div>
                    </div>
                  )}
                </section>

                <section className="archival-panel" aria-label={t('canonzoom.l4.evolved')}>
                  <h3 className="panel-heading">{t('canonzoom.l4.evolved')}</h3>
                  <p className="panel-subtitle">
                    {t('canonzoom.l4.evolvedSub')}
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
                              {t('canonzoom.l4.reshaped')}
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
