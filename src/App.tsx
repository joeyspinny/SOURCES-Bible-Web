import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  HelpCircle,
  Home,
  Info,
  ScrollText,
  Search,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import { useBibleData } from './hooks/useBibleData';
import { ContinuousBibleStage } from './components/ContinuousBibleStage';
import { BookFlowDiagram } from './components/BookFlowDiagram';
import { BookReadView } from './components/BookReadView';
import { BookOpeningTransition } from './components/BookOpeningTransition';
import { ManuscriptModal } from './components/ManuscriptModal';
import { TraditionGuideDrawer } from './components/TraditionGuideDrawer';
import { NarrativeHistoryView } from './components/NarrativeHistoryView';
import { WebOrientationOverlay } from './components/WebOrientationOverlay';
import { FeedbackComposer } from './components/FeedbackComposer';
import { ConcordanceDrawer } from './components/ConcordanceDrawer';
import { EsvKeyModal } from './components/EsvKeyModal';
import { ManuscriptDetectiveView } from './components/ManuscriptDetectiveView';
import { getTrailStopsForBook, type TrailId } from './data/manuscriptTrails';
import { ESV_OPEN_MODAL_EVENT } from './utils/esvApi';
import {
  useConcordanceSearch,
  type ConcordanceMode,
} from './hooks/useConcordanceSearch';
import {
  getCollectionById,
  getCollectionForManuscript,
  getCollectionsForTradition,
  getTraditionColor,
  getTraditionLabel,
} from './constants/traditions';
import { getBookBindingPalette } from './constants/bookBindings';
import { buildGoldFoilSvgString, getBookHologram } from './data/holograms';
import { assetUrl } from './utils/assetUrl';
import {
  buildAppDeepLinkPath,
  normalizeHashDeepLinkInPlace,
  parseAppDeepLink,
  type DeepLinkTarget,
} from './utils/deepLinks';
import { telemetry } from './utils/telemetry';
import type { BookAnalysis, ManuscriptTradition } from './types/bible';

type TopSection = 'explore' | 'sources' | 'trails' | 'story';
type ExploreMode = 'visual' | 'table';
type BookMode = 'overview' | 'read';
type OrientationPhase = 'intro' | 'how-to';

type SortField =
  | 'order'
  | 'name'
  | 'oldestSourceAgeYears'
  | 'averageOldestSourceAgeYears'
  | 'medianOldestSourceAgeYears'
  | 'chapterCount';

const ORIENTATION_SEEN_KEY = 'sources-web-orientation-seen-v1';

function getInitialOrientationState(
  hasDeepLink: boolean,
): { isOpen: boolean; phase: OrientationPhase } {
  if (typeof window === 'undefined') {
    return { isOpen: false, phase: 'intro' };
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get('howto') === '1') {
    return { isOpen: true, phase: 'how-to' };
  }
  if (params.get('orient') === '1') {
    return { isOpen: true, phase: 'intro' };
  }
  if (hasDeepLink || params.get('skipIntro') === '1') {
    return { isOpen: false, phase: 'intro' };
  }
  try {
    if (window.localStorage.getItem(ORIENTATION_SEEN_KEY) !== '1') {
      return { isOpen: true, phase: 'intro' };
    }
  } catch {
    // Ignore storage access errors
  }
  return { isOpen: false, phase: 'intro' };
}

export function App(): React.ReactElement {
  const { dataset, isUsingCompiledDataset, booksById, manuscriptsById, versesByBookId } =
    useBibleData();

  const initialDeepLink = useMemo(() => {
    if (typeof window === 'undefined') return { kind: 'home' } as const;
    normalizeHashDeepLinkInPlace();
    return parseAppDeepLink(
      window.location.pathname,
      window.location.search,
      booksById,
      manuscriptsById,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initialOrientation = useMemo(
    () => getInitialOrientationState(initialDeepLink.kind !== 'home'),
    [initialDeepLink.kind],
  );
  const [isOrientationOpen, setIsOrientationOpen] = useState<boolean>(initialOrientation.isOpen);
  const [orientationPhase, setOrientationPhase] = useState<OrientationPhase>(
    initialOrientation.phase
  );
  const [orientationSessionKey, setOrientationSessionKey] = useState<number>(0);

  const [topSection, setTopSection] = useState<TopSection>(() =>
    initialDeepLink.kind === 'trail'
      ? 'trails'
      : initialDeepLink.kind === 'manuscript'
        ? 'sources'
        : 'explore',
  );
  const [exploreMode, setExploreMode] = useState<ExploreMode>('visual');
  const [translationId, setTranslationId] = useState<string>('bsb');
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [traditionFilter, setTraditionFilter] = useState<ManuscriptTradition | 'ALL'>('ALL');

  const [selectedBookId, setSelectedBookId] = useState<string | null>(() =>
    initialDeepLink.kind === 'book_overview' || initialDeepLink.kind === 'book_read'
      ? initialDeepLink.bookId
      : null,
  );
  const [zoomedBookId, setZoomedBookId] = useState<string | null>(() =>
    initialDeepLink.kind === 'book_overview' || initialDeepLink.kind === 'book_read'
      ? initialDeepLink.bookId
      : null,
  );
  const [openingBookId, setOpeningBookId] = useState<string | null>(null);
  const [bookMode, setBookMode] = useState<BookMode>(() =>
    initialDeepLink.kind === 'book_read' ? 'read' : 'overview',
  );
  const [selectedChapter, setSelectedChapter] = useState<number>(() =>
    initialDeepLink.kind === 'book_read' ? initialDeepLink.chapter : 1,
  );
  const [readVerse, setReadVerse] = useState<number | null>(() =>
    initialDeepLink.kind === 'book_read' ? initialDeepLink.verse : null,
  );
  const [activeVerseManuscriptId, setActiveVerseManuscriptId] = useState<string | null>(() =>
    initialDeepLink.kind === 'book_read' ? initialDeepLink.manuscriptId : null,
  );

  const [selectedTradition, setSelectedTradition] = useState<ManuscriptTradition | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);

  const [activeManuscriptId, setActiveManuscriptId] = useState<string | null>(() =>
    initialDeepLink.kind === 'manuscript' ? initialDeepLink.manuscriptId : null,
  );
  const [showMethodologyModal, setShowMethodologyModal] = useState(false);
  const [showByokModal, setShowByokModal] = useState(false);
  const [activeTrailState, setActiveTrailState] = useState<{
    trailId: TrailId;
    stopIndex: number;
    returnBookId: string | null;
  }>(() =>
    initialDeepLink.kind === 'trail'
      ? { trailId: initialDeepLink.trailId, stopIndex: initialDeepLink.stopIndex, returnBookId: null }
      : { trailId: 'dss', stopIndex: 0, returnBookId: null },
  );

  const isApplyingPopstateRef = useRef(false);
  const hasMountedUrlSyncRef = useRef(false);
  const lastPathNoQueryRef = useRef<string>('');

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseAppDeepLink(
        window.location.pathname,
        window.location.search,
        booksById,
        manuscriptsById,
      );
      isApplyingPopstateRef.current = true;
      setOpeningBookId(null);
      setSelectedTradition(null);
      setSelectedCollectionId(null);
      setShowMethodologyModal(false);

      if (parsed.kind === 'home') {
        setTopSection('explore');
        setZoomedBookId(null);
        setSelectedBookId(null);
        setBookMode('overview');
        setReadVerse(null);
        setActiveVerseManuscriptId(null);
        setActiveManuscriptId(null);
      } else if (parsed.kind === 'book_overview') {
        setTopSection('explore');
        setSelectedBookId(parsed.bookId);
        setZoomedBookId(parsed.bookId);
        setBookMode('overview');
        setSelectedChapter(1);
        setReadVerse(null);
        setActiveVerseManuscriptId(null);
        setActiveManuscriptId(null);
      } else if (parsed.kind === 'book_read') {
        setTopSection('explore');
        setSelectedBookId(parsed.bookId);
        setZoomedBookId(parsed.bookId);
        setBookMode('read');
        setSelectedChapter(parsed.chapter);
        setReadVerse(parsed.verse);
        setActiveVerseManuscriptId(parsed.manuscriptId);
        setActiveManuscriptId(null);
      } else if (parsed.kind === 'trail') {
        setZoomedBookId(null);
        setBookMode('overview');
        setReadVerse(null);
        setActiveVerseManuscriptId(null);
        setActiveManuscriptId(null);
        setActiveTrailState((prev) => ({
          ...prev,
          trailId: parsed.trailId,
          stopIndex: parsed.stopIndex,
        }));
        setTopSection('trails');
      } else if (parsed.kind === 'manuscript') {
        setZoomedBookId(null);
        setBookMode('overview');
        setReadVerse(null);
        setActiveVerseManuscriptId(null);
        setTopSection('sources');
        setActiveManuscriptId(parsed.manuscriptId);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [booksById, manuscriptsById]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let target: DeepLinkTarget;
    if (zoomedBookId) {
      if (bookMode === 'read') {
        target = {
          kind: 'book_read',
          bookId: zoomedBookId,
          chapter: selectedChapter,
          verse: readVerse,
          manuscriptId: readVerse !== null ? activeVerseManuscriptId : null,
        };
      } else {
        target = { kind: 'book_overview', bookId: zoomedBookId };
      }
    } else if (topSection === 'trails') {
      target = {
        kind: 'trail',
        trailId: activeTrailState.trailId,
        stopIndex: activeTrailState.stopIndex,
      };
    } else if (topSection === 'sources' && activeManuscriptId) {
      target = { kind: 'manuscript', manuscriptId: activeManuscriptId };
    } else {
      target = { kind: 'home' };
    }

    const nextUrl = buildAppDeepLinkPath(target, window.location.search);
    const nextPathOnly = nextUrl.split('?')[0];
    const currentFull = `${window.location.pathname}${window.location.search}`;

    if (!hasMountedUrlSyncRef.current) {
      hasMountedUrlSyncRef.current = true;
      lastPathNoQueryRef.current = nextPathOnly;
      // Preserve initial special orientation/debug query params without overwriting URL on mount
      const initParams = new URLSearchParams(window.location.search);
      if (
        initParams.has('howto') ||
        initParams.has('orient') ||
        initParams.has('skipIntro')
      ) {
        return;
      }
      if (nextUrl !== currentFull) {
        window.history.replaceState(null, '', nextUrl);
      }
      return;
    }

    if (isApplyingPopstateRef.current) {
      isApplyingPopstateRef.current = false;
      lastPathNoQueryRef.current = nextPathOnly;
      return;
    }

    if (nextUrl === currentFull) {
      lastPathNoQueryRef.current = nextPathOnly;
      return;
    }

    // If only ?ms= changed on the same verse path, use replaceState so Back exits cleanly
    if (nextPathOnly === lastPathNoQueryRef.current) {
      window.history.replaceState(null, '', nextUrl);
    } else {
      window.history.pushState(null, '', nextUrl);
    }
    lastPathNoQueryRef.current = nextPathOnly;
  }, [
    zoomedBookId,
    bookMode,
    selectedChapter,
    readVerse,
    activeVerseManuscriptId,
    topSection,
    activeTrailState.trailId,
    activeTrailState.stopIndex,
    activeManuscriptId,
  ]);

  useEffect(() => {
    const onOpenByok = () => setShowByokModal(true);
    window.addEventListener(ESV_OPEN_MODAL_EVENT, onOpenByok);
    return () => window.removeEventListener(ESV_OPEN_MODAL_EVENT, onOpenByok);
  }, []);

  const [concordanceOpen, setConcordanceOpen] = useState(false);
  const [concordanceQuery, setConcordanceQuery] = useState('');
  const [debouncedConcordanceQuery, setDebouncedConcordanceQuery] = useState('');
  const [concordanceMode, setConcordanceMode] = useState<ConcordanceMode>('all');
  const [concordanceStrongsOverride, setConcordanceStrongsOverride] = useState<string | null>(null);
  const [concordanceBookFilter, setConcordanceBookFilter] = useState<string | null>(null);
  const [concordanceTestamentFilter, setConcordanceTestamentFilter] = useState<'all' | 'OT' | 'NT'>('all');

  const [sortField, setSortField] = useState<SortField>('order');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const selectedBook: BookAnalysis | null = selectedBookId ? booksById[selectedBookId] ?? null : null;
  const zoomedBook: BookAnalysis | null = zoomedBookId ? booksById[zoomedBookId] ?? null : null;
  const openingBook: BookAnalysis | null = openingBookId ? booksById[openingBookId] ?? null : null;
  const activeManuscript = activeManuscriptId ? manuscriptsById[activeManuscriptId] ?? null : null;

  useEffect(() => {
    const trimmed = concordanceQuery.trim();
    if (!trimmed) {
      setDebouncedConcordanceQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedConcordanceQuery(trimmed);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [concordanceQuery]);

  const concordanceActiveInput =
    concordanceOpen || Boolean(debouncedConcordanceQuery) || Boolean(concordanceStrongsOverride)
      ? debouncedConcordanceQuery
      : '';

  const concordanceState = useConcordanceSearch(concordanceActiveInput, {
    mode: concordanceMode,
    translationId,
    bookFilter: concordanceBookFilter,
    testamentFilter: concordanceTestamentFilter,
    selectedStrongsOverride: concordanceStrongsOverride,
    pageSize: 30,
  });

  const activeHeatmapCounts =
    debouncedConcordanceQuery || concordanceStrongsOverride
      ? concordanceState.countsByBook
      : null;

  const handleClearXRay = useCallback(() => {
    setConcordanceQuery('');
    setDebouncedConcordanceQuery('');
    setConcordanceStrongsOverride(null);
    setConcordanceBookFilter(null);
    setConcordanceTestamentFilter('all');
  }, []);

  const handleOpenXRayForStrongs = useCallback((strongsCode: string, wordLabel?: string) => {
    setConcordanceMode('strongs');
    setConcordanceQuery(strongsCode);
    setDebouncedConcordanceQuery(strongsCode);
    setConcordanceStrongsOverride(strongsCode);
    setConcordanceBookFilter(null);
    setConcordanceTestamentFilter('all');
    setConcordanceOpen(true);
    if (wordLabel) {
      telemetry.trackSearch(`${strongsCode}:${wordLabel}`);
    }
  }, []);

  const handleJumpToConcordanceVerse = useCallback(
    (bookId: string, chapter: number, verse: number) => {
      if (!booksById[bookId]) return;
      setOpeningBookId(null);
      setSelectedTradition(null);
      setSelectedCollectionId(null);
      setActiveManuscriptId(null);
      setTopSection('explore');
      setSelectedBookId(bookId);
      setZoomedBookId(bookId);
      setBookMode('read');
      setSelectedChapter(chapter);
      setReadVerse(verse);
      setActiveVerseManuscriptId(null);
      setConcordanceOpen(false);
      telemetry.trackScrollOpen(bookId);
      telemetry.trackVerseOpen(bookId, chapter, verse);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [booksById]
  );

  // Global keyboard shortcuts: "/" or Cmd/Ctrl+K opens Concordance; Escape closes Concordance
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        Boolean(target?.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setConcordanceOpen((prev) => !prev);
        return;
      }

      if (e.key === '/' && !isInputFocused && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setConcordanceOpen(true);
        return;
      }

      if (e.key === 'Escape' && concordanceOpen) {
        if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
        e.preventDefault();
        setConcordanceOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [concordanceOpen]);

  const zoomedBookFolioStyle = useMemo(() => {
    if (!zoomedBook) return undefined;
    const pal = getBookBindingPalette(zoomedBook);
    return {
      '--folio-leather': pal.leather,
      '--folio-leather-dark': pal.leatherDark,
      '--folio-leather-hi': pal.leatherHighlight,
      '--folio-gold': pal.gold,
    } as React.CSSProperties;
  }, [zoomedBook]);

  const zoomedBookGoldEmblemSvg = useMemo(() => {
    if (!zoomedBook) return null;
    const holo = getBookHologram(zoomedBook.id);
    return holo ? buildGoldFoilSvgString(holo, 'folio-emblem') : null;
  }, [zoomedBook]);

  const activeTelemetryScreen = useMemo(() => {
    if (activeManuscriptId) return 'codex';
    if (zoomedBookId && bookMode === 'read' && readVerse !== null) return 'provenance';
    if (zoomedBookId) return 'scroll';
    if (topSection === 'story') return 'journey';
    if (topSection === 'sources') return 'codices_list';
    if (topSection === 'explore' && exploreMode === 'table') return 'search';
    return 'landing';
  }, [activeManuscriptId, bookMode, exploreMode, readVerse, topSection, zoomedBookId]);

  useEffect(() => {
    telemetry.init();
    return () => telemetry.destroy();
  }, []);

  useEffect(() => {
    telemetry.setContext({
      screen: activeTelemetryScreen,
      bookId: zoomedBookId ?? selectedBookId,
      chapter: zoomedBookId && bookMode === 'read' ? selectedChapter : null,
      verse: zoomedBookId && bookMode === 'read' ? readVerse : null,
      sourceId: activeManuscriptId,
    });
  }, [
    activeManuscriptId,
    activeTelemetryScreen,
    bookMode,
    readVerse,
    selectedBookId,
    selectedChapter,
    zoomedBookId,
  ]);

  useEffect(() => {
    if (!activeManuscriptId) return;
    telemetry.trackCodexOpen(activeManuscriptId);
  }, [activeManuscriptId]);

  useEffect(() => {
    if (!zoomedBookId || bookMode !== 'read' || readVerse === null) return;
    telemetry.trackVerseOpen(zoomedBookId, selectedChapter, readVerse);
  }, [bookMode, readVerse, selectedChapter, zoomedBookId]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) return;
    const timer = window.setTimeout(() => {
      telemetry.trackSearch(q);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (!showMethodologyModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMethodologyModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showMethodologyModal]);

  const handleSelectTradition = (tradition: ManuscriptTradition | null) => {
    setSelectedTradition((prev) => {
      if (prev !== tradition) {
        setSelectedCollectionId(null);
      }
      return tradition;
    });
  };

  const handleChangeTraditionFilter = (tradition: ManuscriptTradition | 'ALL') => {
    setTraditionFilter(tradition);
    setSelectedCollectionId(null);
  };

  const markOrientationSeen = () => {
    try {
      window.localStorage.setItem(ORIENTATION_SEEN_KEY, '1');
    } catch {
      // Ignore storage access errors
    }
  };

  const handleOpenOrientation = (phase: OrientationPhase) => {
    setOrientationPhase(phase);
    setOrientationSessionKey((k) => k + 1);
    setIsOrientationOpen(true);
  };

  const handleCloseOrientation = () => {
    markOrientationSeen();
    setIsOrientationOpen(false);
  };

  const handleFinishToHero = () => {
    markOrientationSeen();
    setIsOrientationOpen(false);
    setTopSection('explore');
    setExploreMode('visual');
    setSelectedTradition(null);
    setSelectedCollectionId(null);
    setActiveManuscriptId(null);
    setSelectedBookId('isaiah');
    setZoomedBookId('isaiah');
    setBookMode('read');
    setSelectedChapter(53);
    setReadVerse(11);
    setActiveVerseManuscriptId(null);
    telemetry.trackScrollOpen('isaiah');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTrailStateChange = useCallback((trailId: TrailId, stopIndex: number) => {
    setActiveTrailState((prev) =>
      prev.trailId === trailId && prev.stopIndex === stopIndex
        ? prev
        : { ...prev, trailId, stopIndex },
    );
  }, []);

  const handleOpenVariantTrails = useCallback(
    (trailId: TrailId = 'dss', stopIndex = 0, returnBookId: string | null = null) => {
      markOrientationSeen();
      setIsOrientationOpen(false);
      setOpeningBookId(null);
      setZoomedBookId(null);
      setBookMode('overview');
      setReadVerse(null);
      setActiveVerseManuscriptId(null);
      setSelectedTradition(null);
      setSelectedCollectionId(null);
      setActiveManuscriptId(null);
      setActiveTrailState({ trailId, stopIndex, returnBookId });
      setTopSection('trails');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  // Commit book Overview state immediately (used by Prev/Next within Overview & animation reveal midpoint)
  const commitBookOverview = useCallback(
    (bookId: string) => {
      const book = booksById[bookId];
      if (!book) return;
      telemetry.trackScrollOpen(bookId);
      setTopSection('explore');
      setSelectedTradition(null);
      setSelectedCollectionId(null);
      setActiveManuscriptId(null);
      setSelectedBookId(bookId);
      setZoomedBookId(bookId);
      setBookMode('overview');
      setSelectedChapter(1);
      setReadVerse(null);
      setActiveVerseManuscriptId(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [booksById]
  );

  // Opening any book from Canon / Table / Story rotates & opens the collector's volume into its OVERVIEW page
  const handleEnterBook = useCallback(
    (bookId: string, skipAnimation = false) => {
      const book = booksById[bookId];
      if (!book) return;
      if (skipAnimation) {
        setOpeningBookId(null);
        commitBookOverview(bookId);
        return;
      }
      setSelectedTradition(null);
      setSelectedCollectionId(null);
      setActiveManuscriptId(null);
      setSelectedBookId(bookId);
      setOpeningBookId(bookId);
    },
    [booksById, commitBookOverview]
  );

  const handleRevealOpeningBook = useCallback(() => {
    if (!openingBookId) return;
    commitBookOverview(openingBookId);
  }, [openingBookId, commitBookOverview]);

  const handleCompleteOpeningBook = useCallback(() => {
    setOpeningBookId(null);
  }, []);

  const handleSwitchSection = (section: TopSection) => {
    setOpeningBookId(null);
    setZoomedBookId(null);
    setBookMode('overview');
    setReadVerse(null);
    setActiveVerseManuscriptId(null);
    setActiveManuscriptId(null);
    setTopSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Home icon in top-left chrome ALWAYS returns straight back to the Canon view
  const handleReturnHome = () => {
    setOpeningBookId(null);
    setZoomedBookId(null);
    setBookMode('overview');
    setReadVerse(null);
    setActiveVerseManuscriptId(null);
    setSelectedBookId(null);
    setSelectedTradition(null);
    setSelectedCollectionId(null);
    setActiveManuscriptId(null);
    setShowMethodologyModal(false);
    setIsOrientationOpen(false);
    setTopSection('explore');
    setExploreMode('visual');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (value.trim() && (topSection === 'story' || zoomedBookId)) {
      setOpeningBookId(null);
      setZoomedBookId(null);
      setBookMode('overview');
      setReadVerse(null);
      if (topSection === 'story') {
        setTopSection('explore');
      }
    }
  };

  const normalizeSearchText = (value: string): string =>
    value
      .replace(/ᵠ/g, 'q')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const activeTraditionCollections = useMemo(
    () => (traditionFilter !== 'ALL' ? getCollectionsForTradition(traditionFilter) : []),
    [traditionFilter]
  );

  const activeFilterCollection = useMemo(() => {
    if (traditionFilter === 'ALL' || !selectedCollectionId) return null;
    const col = getCollectionById(selectedCollectionId);
    return col && col.tradition === traditionFilter ? col : null;
  }, [selectedCollectionId, traditionFilter]);

  const filteredBooks = useMemo(() => {
    const q = normalizeSearchText(searchQuery.trim());
    const qCompact = q.replace(/[-\s]+/g, '');
    const collectionMsSet = activeFilterCollection
      ? new Set(activeFilterCollection.manuscriptIds)
      : null;
    return dataset.books.filter((book) => {
      if (testamentFilter !== 'ALL' && book.testament !== testamentFilter) return false;
      if (traditionFilter !== 'ALL') {
        const matchesTradition =
          book.sourcePercentages.some(
            (s) => s.tradition === traditionFilter && s.percentage > 0
          ) ||
          book.witnessCoveragePercentages.some(
            (w) => w.tradition === traditionFilter && w.percentage > 0
          ) ||
          book.manuscriptIds.some((id) => manuscriptsById[id]?.tradition === traditionFilter);
        if (!matchesTradition) return false;
        if (collectionMsSet && !book.manuscriptIds.some((id) => collectionMsSet.has(id))) {
          return false;
        }
      }
      if (!q) return true;
      const matchesBook =
        normalizeSearchText(book.name).includes(q) ||
        normalizeSearchText(book.abbreviation).includes(q) ||
        normalizeSearchText(book.category).includes(q) ||
        normalizeSearchText(book.id).includes(q);
      if (matchesBook) return true;
      return book.manuscriptIds.some((msId) => {
        const ms = manuscriptsById[msId];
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
  }, [activeFilterCollection, dataset.books, manuscriptsById, searchQuery, testamentFilter, traditionFilter]);

  const sortedTableBooks = useMemo(() => {
    const list = [...filteredBooks];
    list.sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];
      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      const numA = Number(valA);
      const numB = Number(valB);
      return sortAsc ? numA - numB : numB - numA;
    });
    return list;
  }, [filteredBooks, sortAsc, sortField]);

  const filteredManuscripts = useMemo(() => {
    const q = normalizeSearchText(searchQuery.trim());
    const qCompact = q.replace(/[-\s]+/g, '');
    const collectionMsSet = activeFilterCollection
      ? new Set(activeFilterCollection.manuscriptIds)
      : null;
    return dataset.manuscripts.filter((ms) => {
      if (traditionFilter !== 'ALL' && ms.tradition !== traditionFilter) return false;
      if (collectionMsSet && !collectionMsSet.has(ms.id)) return false;
      if (testamentFilter !== 'ALL') {
        const coversTestament = ms.coverage.some(
          (cov) => booksById[cov.bookId]?.testament === testamentFilter
        );
        if (!coversTestament) return false;
      }
      if (!q) return true;
      return (
        normalizeSearchText(ms.id).includes(q) ||
        normalizeSearchText(ms.id).replace(/[-\s]+/g, '').includes(qCompact) ||
        normalizeSearchText(ms.name).includes(q) ||
        normalizeSearchText(ms.siglum).includes(q) ||
        normalizeSearchText(ms.siglum).replace(/[-\s]+/g, '').includes(qCompact) ||
        normalizeSearchText(ms.language).includes(q) ||
        normalizeSearchText(ms.discoveryLocation).includes(q)
      );
    });
  }, [activeFilterCollection, booksById, dataset.manuscripts, searchQuery, testamentFilter, traditionFilter]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'order' || field === 'name');
    }
  };

  const zoomedBookIndex = zoomedBook
    ? dataset.books.findIndex((b) => b.id === zoomedBook.id)
    : -1;
  const prevBook = zoomedBookIndex > 0 ? dataset.books[zoomedBookIndex - 1] : null;
  const nextBook =
    zoomedBookIndex >= 0 && zoomedBookIndex < dataset.books.length - 1
      ? dataset.books[zoomedBookIndex + 1]
      : null;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-group">
          <button
            type="button"
            className="header-home-btn"
            onClick={handleReturnHome}
            title="Home — Back to Canon"
            aria-label="Home — Back to Canon"
            data-testid="home-canon-btn"
          >
            <Home size={16} />
          </button>
          <button
            type="button"
            className="brand-button"
            onClick={handleReturnHome}
            title="SOURCES Bible — Back to Canon"
          >
            <h1
              className="brand-title sources-wordmark"
              data-testid="sources-niqqud-title"
              aria-label="SOURCES Bible"
              title="SOURCES Bible"
            >
              <span className="sources-sr-only">SOURCES Bible</span>
              <span className="sources-wordmark-visual" aria-hidden="true">
                <span className="sources-consonants">
                  <span className="sources-cons">S</span>
                  <span className="sources-gap sources-gap--ou">
                    <span className="sources-vowel sources-vowel--o">o</span>
                    <span className="sources-vowel sources-vowel--u">u</span>
                  </span>
                  <span className="sources-cons">R</span>
                  <span className="sources-gap sources-gap--rc" />
                  <span className="sources-cons">C</span>
                  <span className="sources-gap sources-gap--e">
                    <span className="sources-vowel sources-vowel--e">e</span>
                  </span>
                  <span className="sources-cons">S</span>
                </span>
                <span className="sources-bible">Bible</span>
              </span>
            </h1>
          </button>
        </div>

        <nav className="view-switcher" aria-label="Primary Navigation">
          <button
            type="button"
            className={`view-tab ${topSection === 'explore' ? 'is-active' : ''}`}
            onClick={() => handleSwitchSection('explore')}
            data-testid="nav-explore"
          >
            <Compass size={14} />
            <span>Explore</span>
          </button>
          <button
            type="button"
            className={`view-tab ${topSection === 'sources' && !zoomedBook ? 'is-active' : ''}`}
            onClick={() => handleSwitchSection('sources')}
            data-testid="nav-sources"
          >
            <ScrollText size={14} />
            <span>Sources</span>
          </button>
          <button
            type="button"
            className={`view-tab ${topSection === 'trails' && !zoomedBook ? 'is-active' : ''}`}
            onClick={() => handleOpenVariantTrails('dss', 0, null)}
            data-testid="nav-trails"
          >
            <Sparkles size={14} />
            <span>Trails</span>
          </button>
          <button
            type="button"
            className={`view-tab ${topSection === 'story' && !zoomedBook ? 'is-active' : ''}`}
            onClick={() => handleSwitchSection('story')}
            data-testid="nav-story"
          >
            <BookOpen size={14} />
            <span>Story</span>
          </button>
        </nav>

        <div className="header-controls">
          <button
            type="button"
            className={`header-xray-btn ${concordanceOpen || activeHeatmapCounts ? 'is-active' : ''}`}
            onClick={() => setConcordanceOpen((prev) => !prev)}
            data-testid="header-concordance-btn"
            title="Open Root-to-Scroll X-Ray Concordance (/ or ⌘K)"
          >
            <Search size={14} />
            <span>Concordance</span>
            {activeHeatmapCounts ? (
              <span className="b3d-xray-dot" aria-hidden="true" />
            ) : (
              <kbd className="header-xray-kbd">/</kbd>
            )}
          </button>

          <div className="search-field">
            <Search size={14} className="search-icon" />
            <input
              type="search"
              className="search-input"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search book or siglum..."
              aria-label="Search books or manuscripts"
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="header-orient-group">
            <button
              type="button"
              className="header-pill-btn"
              onClick={() => handleOpenOrientation('intro')}
              data-testid="header-intro-btn"
              title="Read the narrative introduction"
            >
              <Sparkles size={13} />
              <span>Intro</span>
            </button>
            <button
              type="button"
              className="header-pill-btn"
              onClick={() => handleOpenOrientation('how-to')}
              data-testid="header-howto-btn"
              title="Open visual guide"
            >
              <HelpCircle size={13} />
              <span>How to Use</span>
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        {zoomedBook ? (
          <section
            className="book-detail-page"
            aria-label={
              bookMode === 'overview'
                ? `${zoomedBook.name} Overview`
                : `${zoomedBook.name} Reader`
            }
          >
            {bookMode === 'read' ? (
              <BookReadView
                book={zoomedBook}
                manuscripts={dataset.manuscripts}
                manuscriptsById={manuscriptsById}
                curatedVerses={versesByBookId[zoomedBook.id] ?? []}
                chapter={selectedChapter}
                activeVerse={readVerse}
                initialManuscriptId={activeVerseManuscriptId}
                translationId={translationId}
                onChangeTranslation={setTranslationId}
                onSelectChapter={(ch) => {
                  setSelectedChapter(ch);
                  setReadVerse(null);
                  setActiveVerseManuscriptId(null);
                }}
                onSelectVerse={(v) => {
                  setReadVerse(v);
                  if (v === null || v !== readVerse) {
                    setActiveVerseManuscriptId(null);
                  }
                }}
                onActiveManuscriptChange={setActiveVerseManuscriptId}
                onSwitchToOverview={() => {
                  setBookMode('overview');
                  setReadVerse(null);
                  setActiveVerseManuscriptId(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onBackToCanon={handleReturnHome}
                onSelectManuscript={(id) => setActiveManuscriptId(id)}
                onSelectTradition={(tradition) => handleSelectTradition(tradition)}
                onXRayStrongs={handleOpenXRayForStrongs}
                onOpenByokModal={() => setShowByokModal(true)}
              />
            ) : (
              <div className="book-overview-folio" style={zoomedBookFolioStyle} data-testid="book-overview-folio">
                <div className="book-detail-topbar">
                  <button
                    type="button"
                    className="btn-archival"
                    onClick={handleReturnHome}
                    data-testid="overview-back-canon-btn"
                  >
                    <ArrowLeft size={15} />
                    <span>Back to Canon</span>
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-archival btn-archival-primary"
                      onClick={() => {
                        setBookMode('read');
                        setReadVerse(null);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      data-testid="overview-read-book-btn"
                    >
                      <BookOpen size={15} />
                      <span>Read {zoomedBook.name} →</span>
                    </button>
                    {prevBook && (
                      <button
                        type="button"
                        className="btn-archival"
                        onClick={() => handleEnterBook(prevBook.id, true)}
                      >
                        <ArrowLeft size={14} />
                        <span>{prevBook.name}</span>
                      </button>
                    )}
                    {nextBook && (
                      <button
                        type="button"
                        className="btn-archival"
                        onClick={() => handleEnterBook(nextBook.id, true)}
                      >
                        <span>{nextBook.name}</span>
                        <ArrowRight size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="book-hero">
                  <div>
                    <div className="book-folio-title-row">
                      {zoomedBookGoldEmblemSvg && (
                        <div
                          className="book-folio-emblem"
                          aria-hidden="true"
                          dangerouslySetInnerHTML={{ __html: zoomedBookGoldEmblemSvg }}
                        />
                      )}
                      <div>
                        <div className="eyebrow">
                          Overview · Book {zoomedBook.order} of 66 ·{' '}
                          {zoomedBook.testament === 'OT' ? 'Old Testament' : 'New Testament'} ·{' '}
                          {zoomedBook.category}
                        </div>
                        <h2 className="book-title-display" style={{ marginBottom: 0 }}>
                          {zoomedBook.name}
                        </h2>
                      </div>
                    </div>
                    <p style={{ margin: '0 0 14px', color: 'var(--ink-secondary)', maxWidth: 640 }}>
                      {zoomedBook.textualAssumptionsSummary.summary}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: '0.86rem' }}>
                      <span>
                        <strong>{zoomedBook.chapterCount}</strong> chapters
                      </span>
                      <span>
                        <strong>{zoomedBook.verseCount.toLocaleString()}</strong> verses
                      </span>
                      <span>
                        <strong>{zoomedBook.manuscriptIds.length}</strong> cataloged witnesses
                      </span>
                      <span>
                        Textual assumptions:{' '}
                        <strong>{zoomedBook.textualAssumptionsSummary.assumptionLevel}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="stat-strip">
                    <div className="stat-card">
                      <div className="eyebrow">Oldest Extant Witness</div>
                      <div className="stat-value">
                        {Math.round(zoomedBook.oldestSourceAgeYears).toLocaleString()} yrs
                      </div>
                      <div className="stat-sub">
                        {zoomedBook.oldestSourceDateDisplay} ·{' '}
                        {manuscriptsById[zoomedBook.oldestSourceManuscriptId]?.siglum ??
                          zoomedBook.oldestSourceManuscriptId}
                      </div>
                    </div>

                    <div className="stat-card">
                      <div className="eyebrow">Mean Oldest Age</div>
                      <div className="stat-value">
                        {Math.round(zoomedBook.averageOldestSourceAgeYears).toLocaleString()} yrs
                      </div>
                      <div className="stat-sub">Across {zoomedBook.chapterCount} chapters</div>
                    </div>

                    <div className="stat-card">
                      <div className="eyebrow">Median Oldest Age</div>
                      <div className="stat-value">
                        {Math.round(zoomedBook.medianOldestSourceAgeYears).toLocaleString()} yrs
                      </div>
                      <div className="stat-sub">Chapter-level median (2026 CE)</div>
                    </div>
                  </div>
                </div>

                {(() => {
                  const bookTrailMatches = getTrailStopsForBook(zoomedBook.id);
                  if (bookTrailMatches.length === 0) return null;
                  return (
                    <div
                      className="archival-panel book-trail-panel"
                      data-testid="book-overview-variant-trail"
                    >
                      <div>
                        <div className="eyebrow">Manuscript Detective · Guided Variant Trail</div>
                        <h3 className="panel-heading" style={{ marginTop: 4 }}>
                          Inspect Surviving Manuscript Variants in {zoomedBook.name}
                        </h3>
                        <p className="panel-subtitle">
                          Walk through a calm, side-by-side ink comparison featuring passages from{' '}
                          {zoomedBook.name}.
                        </p>
                      </div>
                      <div className="book-trail-list">
                        {bookTrailMatches.map(({ trail, stop, stopIndex }) => (
                          <button
                            key={stop.id}
                            type="button"
                            className="book-trail-card"
                            onClick={() =>
                              handleOpenVariantTrails(trail.id, stopIndex, zoomedBook.id)
                            }
                            data-testid={`book-overview-trail-${stop.id}`}
                          >
                            <div className="book-trail-card-top">
                              <span style={{ color: trail.accent }}>
                                {trail.eyebrow} · Stop {stopIndex + 1}
                              </span>
                              <span style={{ color: 'var(--ink-muted)' }}>{stop.reference}</span>
                            </div>
                            <div className="book-trail-card-title">{stop.title}</div>
                            <div className="book-trail-card-witnesses">
                              {stop.witnessA.label} vs. {stop.witnessB.label}
                            </div>
                            <span className="book-trail-card-cta">
                              <span>Open Variant Trail at {stop.reference}</span>
                              <ArrowRight size={13} aria-hidden="true" />
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* 4-Stage Flow Diagram */}
                <div className="archival-panel book-flow-panel" id="book-flow-diagram">
                  <div style={{ marginBottom: 14 }}>
                    <h3 className="panel-heading">Transmission &amp; Translation Flow</h3>
                    <p className="panel-subtitle">
                      From extant ancient scrolls and codices through critical editions and textual notes to modern English.
                    </p>
                  </div>
                  <BookFlowDiagram
                    book={zoomedBook}
                    manuscriptsById={manuscriptsById}
                    onSelectManuscript={(id) => setActiveManuscriptId(id)}
                  />
                </div>

                {/* Common Sources — Textual Source Basis & Witness Coverage */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                    gap: 20,
                  }}
                >
                  <div className="archival-panel">
                    <h3 className="panel-heading">Textual Source Basis</h3>
                    <p className="panel-subtitle">
                      Estimated share of ancient textual witnesses underlying modern critical editions.
                    </p>
                    <div className="breakdown-bar" style={{ marginTop: 14 }}>
                      {zoomedBook.sourcePercentages.map((item) => (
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
                    <div className="breakdown-list">
                      {zoomedBook.sourcePercentages.map((item) => {
                        const isTradition = item.tradition !== 'editorial_assumption';
                        return (
                          <div key={item.key} className="breakdown-row">
                            {isTradition ? (
                              <button
                                type="button"
                                className="breakdown-label-btn"
                                onClick={() => handleSelectTradition(item.tradition as ManuscriptTradition)}
                                title={`Learn about ${item.label}`}
                              >
                                <span
                                  className="legend-swatch"
                                  style={{ backgroundColor: getTraditionColor(item.tradition) }}
                                />
                                <span>{item.label}</span>
                              </button>
                            ) : (
                              <span className="breakdown-label">
                                <span
                                  className="legend-swatch"
                                  style={{ backgroundColor: getTraditionColor(item.tradition) }}
                                />
                                <span>{item.label}</span>
                              </span>
                            )}
                            <span className="font-mono">{item.percentage}%</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="archival-panel">
                    <h3 className="panel-heading">Source Languages &amp; Witness Coverage</h3>
                    <p className="panel-subtitle">
                      Original compositional languages and extant manuscript preservation.
                    </p>
                    <div className="breakdown-list" style={{ marginTop: 14 }}>
                      {zoomedBook.languages.map((lang) => (
                        <div key={lang.language} className="breakdown-row">
                          <span>{lang.language}</span>
                          <span className="font-mono">{lang.percentage}%</span>
                        </div>
                      ))}
                    </div>

                    {zoomedBook.witnessCoveragePercentages.length > 0 && (
                      <div
                        style={{
                          marginTop: 16,
                          paddingTop: 14,
                          borderTop: '1px solid var(--rule-hairline)',
                        }}
                      >
                        <div className="eyebrow" style={{ marginBottom: 8 }}>
                          Extant Chapter Corroboration
                        </div>
                        <div className="breakdown-list" style={{ marginTop: 0 }}>
                          {zoomedBook.witnessCoveragePercentages.map((cov) => (
                            <div key={cov.key} className="breakdown-row">
                              <button
                                type="button"
                                className="breakdown-label-btn"
                                onClick={() => handleSelectTradition(cov.tradition)}
                                title={`Learn about ${cov.label}`}
                              >
                                <span
                                  className="legend-swatch"
                                  style={{ backgroundColor: getTraditionColor(cov.tradition) }}
                                />
                                <span>{cov.label}</span>
                              </button>
                              <span className="font-mono">{cov.percentage}%</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        ) : topSection === 'trails' ? (
          <ManuscriptDetectiveView
            initialTrailId={activeTrailState.trailId}
            initialStopIndex={activeTrailState.stopIndex}
            backLabel={
              activeTrailState.returnBookId && booksById[activeTrailState.returnBookId]
                ? `Back to ${booksById[activeTrailState.returnBookId].name}`
                : 'Back to Atlas'
            }
            onTrailStateChange={handleTrailStateChange}
            onBack={() => {
              if (
                activeTrailState.returnBookId &&
                booksById[activeTrailState.returnBookId]
              ) {
                commitBookOverview(activeTrailState.returnBookId);
              } else {
                handleSwitchSection('explore');
              }
            }}
            onInspectPassage={handleJumpToConcordanceVerse}
          />
        ) : topSection === 'story' ? (
          <NarrativeHistoryView
            onStartExploring={() => handleSwitchSection('explore')}
            onOpenHowTo={() => handleOpenOrientation('how-to')}
            onSelectBook={(bookId) => handleEnterBook(bookId)}
            onOpenVariantTrails={() => handleOpenVariantTrails('dss', 0, null)}
          />
        ) : topSection === 'sources' ? (
          <section className="table-page" aria-label="Ancient Manuscript Catalog">
            <div className="sources-page-header">
              <div>
                <div className="eyebrow">
                  Archival Plate Repository · {filteredManuscripts.length} Witnesses
                </div>
                <h2 className="font-serif" style={{ margin: '4px 0 4px', fontSize: '2rem', fontWeight: 600 }}>
                  Ancient Manuscript Sources
                </h2>
                <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
                  Primary scrolls, papyri, uncials, and Masoretic codices behind the Old and New Testaments.{' '}
                  <button
                    type="button"
                    className="inline-methodology-link"
                    onClick={() => setShowMethodologyModal(true)}
                  >
                    <Info size={12} />
                    <span>Methodology &amp; attribution</span>
                  </button>
                </p>
              </div>

              <div className="sources-filter-row">
                <div className="inline-testament-strip" role="group" aria-label="Filter by Testament">
                  <button
                    type="button"
                    className={`inline-strip-btn ${testamentFilter === 'ALL' ? 'is-active' : ''}`}
                    onClick={() => setTestamentFilter('ALL')}
                  >
                    All
                  </button>
                  <span className="inline-strip-sep" aria-hidden="true">·</span>
                  <button
                    type="button"
                    className={`inline-strip-btn ${testamentFilter === 'OT' ? 'is-active' : ''}`}
                    onClick={() => setTestamentFilter('OT')}
                  >
                    Old Testament
                  </button>
                  <span className="inline-strip-sep" aria-hidden="true">·</span>
                  <button
                    type="button"
                    className={`inline-strip-btn ${testamentFilter === 'NT' ? 'is-active' : ''}`}
                    onClick={() => setTestamentFilter('NT')}
                  >
                    New Testament
                  </button>
                </div>

                <select
                  className="select-archival"
                  value={traditionFilter}
                  onChange={(e) =>
                    handleChangeTraditionFilter(e.target.value as ManuscriptTradition | 'ALL')
                  }
                  aria-label="Filter by Manuscript Tradition"
                >
                  <option value="ALL">All Traditions</option>
                  <option value="pre_dss_hebrew">Pre-Qumran Hebrew</option>
                  <option value="dead_sea_scrolls">Dead Sea Scrolls</option>
                  <option value="masoretic">Masoretic Text</option>
                  <option value="septuagint">Septuagint (LXX)</option>
                  <option value="samaritan_pentateuch">Samaritan Pentateuch</option>
                  <option value="syriac_peshitta">Syriac Peshitta</option>
                  <option value="latin_vulgate">Latin Vulgate</option>
                  <option value="nt_papyri">Early NT Papyri</option>
                  <option value="alexandrian_uncials">Great Uncials / Alexandrian</option>
                  <option value="byzantine_western">Byzantine &amp; Western</option>
                </select>
              </div>
            </div>

            {activeTraditionCollections.length > 0 && traditionFilter !== 'ALL' && (
              <div className="collection-chip-bar" role="group" aria-label="Filter by Manuscript Collection">
                <div className="collection-chips-row">
                  <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
                    Collections:
                  </span>
                  <button
                    type="button"
                    className={`collection-chip-btn ${selectedCollectionId === null ? 'is-active' : ''}`}
                    onClick={() => setSelectedCollectionId(null)}
                  >
                    All {getTraditionLabel(traditionFilter)}
                  </button>
                  {activeTraditionCollections.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      className={`collection-chip-btn ${
                        selectedCollectionId === col.id ? 'is-active' : ''
                      }`}
                      onClick={() =>
                        setSelectedCollectionId((prev) => (prev === col.id ? null : col.id))
                      }
                      title={`${col.era} — ${col.summary}`}
                    >
                      <span>{col.shortLabel}</span>
                    </button>
                  ))}
                </div>
                {activeFilterCollection && (
                  <p className="collection-chip-summary">
                    <strong>{activeFilterCollection.label}</strong> ({activeFilterCollection.era}):{' '}
                    {activeFilterCollection.summary}
                  </p>
                )}
              </div>
            )}

            {filteredManuscripts.length === 0 ? (
              <div className="archival-panel empty-state">
                No manuscripts match the current search and filter criteria.
              </div>
            ) : (
              <div className="manuscript-strip">
                {filteredManuscripts.map((ms) => {
                  const collection = getCollectionForManuscript(ms.id);
                  return (
                    <button
                      key={ms.id}
                      type="button"
                      className="manuscript-card"
                      onClick={() => setActiveManuscriptId(ms.id)}
                    >
                      {ms.imagePath ? (
                        <img src={assetUrl(ms.imagePath)} alt={ms.name} className="manuscript-thumb" />
                      ) : (
                        <div className="manuscript-thumb-placeholder">
                          <span className="siglum" style={{ marginBottom: 6 }}>
                            {ms.siglum}
                          </span>
                          <span style={{ fontSize: '0.78rem' }}>{ms.dateDisplay}</span>
                        </div>
                      )}
                      <div className="manuscript-card-body">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <span
                            className="eyebrow"
                            style={{ fontSize: '0.67rem', color: getTraditionColor(ms.tradition) }}
                          >
                            {getTraditionLabel(ms.tradition)}
                          </span>
                          <span className="siglum" style={{ fontSize: '0.72rem' }}>
                            {ms.siglum}
                          </span>
                        </div>
                        <div className="font-serif" style={{ fontSize: '1.14rem', fontWeight: 600 }}>
                          {ms.name}
                        </div>
                        <div style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)' }}>
                          {ms.dateDisplay} · ~{ms.ageYears2026.toLocaleString()} yrs · {ms.language}
                        </div>
                        {collection && (
                          <div style={{ marginTop: 2 }}>
                            <span className="flow-witness-collection-pill">{collection.shortLabel}</span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <div className="explore-workspace">
            {exploreMode === 'visual' ? (
              <section className="atlas-stage" aria-label="Canon Visual Atlas">
                <ContinuousBibleStage
                  books={dataset.books}
                  manuscripts={dataset.manuscripts}
                  selectedBookId={selectedBookId}
                  selectedTradition={selectedTradition}
                  selectedCollectionId={selectedCollectionId}
                  searchQuery={searchQuery}
                  testamentFilter="ALL"
                  onSelectBook={(id) => {
                    setSelectedBookId(id);
                    if (activeHeatmapCounts) {
                      if (id && (activeHeatmapCounts[id] ?? 0) > 0) {
                        setConcordanceBookFilter(id);
                        setConcordanceOpen(true);
                      } else if (!id) {
                        setConcordanceBookFilter(null);
                      }
                    }
                  }}
                  onSelectTradition={handleSelectTradition}
                  onSelectCollection={setSelectedCollectionId}
                  onOpenBook={handleEnterBook}
                  exploreMode={exploreMode}
                  onChangeExploreMode={setExploreMode}
                  heatmapCounts={activeHeatmapCounts}
                  heatmapLabel={concordanceState.activeLabel}
                  heatmapMode={
                    concordanceState.resolvedKind === 'strongs'
                      ? concordanceState.lemmaMeta?.strongs || 'Root'
                      : concordanceMode === 'all'
                        ? null
                        : concordanceMode
                  }
                  onClearHeatmap={handleClearXRay}
                />
              </section>
            ) : (
              <section className="table-page" aria-label="66-Book Source Analysis Table">
                <div className="sources-page-header">
                  <div>
                    <div className="eyebrow">
                      Canonical Survey · {sortedTableBooks.length} of {dataset.books.length} Books
                    </div>
                    <h2 className="font-serif" style={{ margin: '4px 0 4px', fontSize: '2rem', fontWeight: 600 }}>
                      66-Book Source Analysis
                    </h2>
                    <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
                      Compare oldest extant witnesses, chapter-level mean and median source ages, and textual basis.{' '}
                      <button
                        type="button"
                        className="inline-methodology-link"
                        onClick={() => setShowMethodologyModal(true)}
                      >
                        <Info size={12} />
                        <span>Methodology &amp; attribution</span>
                      </button>
                    </p>
                  </div>

                  <div className="sources-filter-row">
                    <div className="explore-mode-toggle" role="group" aria-label="Explore Display Mode">
                      <button
                        type="button"
                        className="explore-mode-btn"
                        onClick={() => setExploreMode('visual')}
                        data-testid="explore-mode-visual"
                      >
                        <Compass size={13} />
                        <span>Visual</span>
                      </button>
                      <button
                        type="button"
                        className="explore-mode-btn is-active"
                        onClick={() => setExploreMode('table')}
                        data-testid="explore-mode-table"
                      >
                        <Table2 size={13} />
                        <span>Table</span>
                      </button>
                    </div>
                    {!isUsingCompiledDataset && (
                      <span className="siglum">Preview Seed ({dataset.books.length} books)</span>
                    )}
                    <select
                      className="select-archival"
                      value={traditionFilter}
                      onChange={(e) =>
                        handleChangeTraditionFilter(e.target.value as ManuscriptTradition | 'ALL')
                      }
                      aria-label="Filter books by Manuscript Tradition"
                    >
                      <option value="ALL">All Traditions</option>
                      <option value="pre_dss_hebrew">Pre-Qumran Hebrew</option>
                      <option value="dead_sea_scrolls">Dead Sea Scrolls</option>
                      <option value="masoretic">Masoretic Text</option>
                      <option value="septuagint">Septuagint (LXX)</option>
                      <option value="samaritan_pentateuch">Samaritan Pentateuch</option>
                      <option value="syriac_peshitta">Syriac Peshitta</option>
                      <option value="latin_vulgate">Latin Vulgate</option>
                      <option value="nt_papyri">Early NT Papyri</option>
                      <option value="alexandrian_uncials">Great Uncials / Alexandrian</option>
                      <option value="byzantine_western">Byzantine &amp; Western</option>
                    </select>
                  </div>
                </div>

                {activeTraditionCollections.length > 0 && traditionFilter !== 'ALL' && (
                  <div className="collection-chip-bar" role="group" aria-label="Filter books by Manuscript Collection">
                    <div className="collection-chips-row">
                      <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
                        Collections:
                      </span>
                      <button
                        type="button"
                        className={`collection-chip-btn ${selectedCollectionId === null ? 'is-active' : ''}`}
                        onClick={() => setSelectedCollectionId(null)}
                      >
                        All {getTraditionLabel(traditionFilter)}
                      </button>
                      {activeTraditionCollections.map((col) => (
                        <button
                          key={col.id}
                          type="button"
                          className={`collection-chip-btn ${
                            selectedCollectionId === col.id ? 'is-active' : ''
                          }`}
                          onClick={() =>
                            setSelectedCollectionId((prev) => (prev === col.id ? null : col.id))
                          }
                          title={`${col.era} — ${col.summary}`}
                        >
                          <span>{col.shortLabel}</span>
                        </button>
                      ))}
                    </div>
                    {activeFilterCollection && (
                      <p className="collection-chip-summary">
                        <strong>{activeFilterCollection.label}</strong> ({activeFilterCollection.era}):{' '}
                        {activeFilterCollection.summary}
                      </p>
                    )}
                  </div>
                )}

                <div className="table-scroll">
                  <table className="analysis-table">
                    <thead>
                      <tr>
                        <th>
                          <button type="button" onClick={() => toggleSort('order')}>
                            # {sortField === 'order' ? (sortAsc ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th>
                          <button type="button" onClick={() => toggleSort('name')}>
                            Book {sortField === 'name' ? (sortAsc ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th>Testament / Category</th>
                        <th>
                          <button type="button" onClick={() => toggleSort('chapterCount')}>
                            Ch. {sortField === 'chapterCount' ? (sortAsc ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th>
                          <button type="button" onClick={() => toggleSort('oldestSourceAgeYears')}>
                            Oldest Witness {sortField === 'oldestSourceAgeYears' ? (sortAsc ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th>
                          <button type="button" onClick={() => toggleSort('averageOldestSourceAgeYears')}>
                            Mean Age {sortField === 'averageOldestSourceAgeYears' ? (sortAsc ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th>
                          <button type="button" onClick={() => toggleSort('medianOldestSourceAgeYears')}>
                            Median Age {sortField === 'medianOldestSourceAgeYears' ? (sortAsc ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th>Languages</th>
                        <th style={{ minWidth: 165 }}>Source Basis</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedTableBooks.map((book) => (
                        <tr key={book.id} onClick={() => handleEnterBook(book.id)}>
                          <td className="font-mono" style={{ color: 'var(--ink-muted)' }}>
                            {book.order}
                          </td>
                          <td>
                            <div className="font-serif" style={{ fontSize: '1.1rem', fontWeight: 600 }}>
                              {book.name}
                            </div>
                          </td>
                          <td style={{ color: 'var(--ink-secondary)' }}>
                            {book.testament} · {book.category}
                          </td>
                          <td className="font-mono">{book.chapterCount}</td>
                          <td>
                            <div className="font-mono">
                              {Math.round(book.oldestSourceAgeYears).toLocaleString()} yrs
                            </div>
                            <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                              {book.oldestSourceDateDisplay}
                            </div>
                          </td>
                          <td className="font-mono">
                            {Math.round(book.averageOldestSourceAgeYears).toLocaleString()} yrs
                          </td>
                          <td className="font-mono">
                            {Math.round(book.medianOldestSourceAgeYears).toLocaleString()} yrs
                          </td>
                          <td style={{ fontSize: '0.82rem' }}>
                            {book.languages.map((l) => `${l.language} (${l.percentage}%)`).join(', ')}
                          </td>
                          <td>
                            <div className="breakdown-bar" style={{ height: 8 }}>
                              {book.sourcePercentages.map((item) => (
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
                            <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                              {book.sourcePercentages[0]?.label} {book.sourcePercentages[0]?.percentage}%
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <TraditionGuideDrawer
        tradition={selectedTradition}
        manuscripts={dataset.manuscripts}
        books={dataset.books}
        selectedCollectionId={selectedCollectionId}
        onSelectCollection={setSelectedCollectionId}
        onClose={() => handleSelectTradition(null)}
        onSelectManuscript={(id) => setActiveManuscriptId(id)}
        onSelectBook={(bookId) => handleEnterBook(bookId)}
      />

      <ManuscriptModal
        manuscript={activeManuscript}
        booksById={booksById}
        onClose={() => setActiveManuscriptId(null)}
        onSelectBook={(bookId) => handleEnterBook(bookId)}
      />

      {showMethodologyModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowMethodologyModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Existing Scholarly Efforts and Methodology"
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
              <div>
                <div className="eyebrow">Scholarly Attribution &amp; Methodology</div>
                <h2 className="font-serif" style={{ margin: '6px 0 0', fontSize: '1.9rem', fontWeight: 600 }}>
                  Existing Efforts &amp; Statistical Definitions
                </h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowMethodologyModal(false)}
                aria-label="Close methodology dialog"
              >
                <X size={17} />
              </button>
            </div>

            <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div
                style={{
                  padding: '14px 16px',
                  background: 'var(--bg-parchment)',
                  border: '1px solid var(--rule-hairline)',
                  borderRadius: 'var(--radius-md)',
                }}
              >
                <div className="eyebrow" style={{ marginBottom: 6 }}>
                  How Source Ages &amp; Percentages Are Computed ({dataset.metadata.referenceYear} CE)
                </div>
                <p style={{ margin: '0 0 8px', fontSize: '0.9rem' }}>
                  {dataset.metadata.ageFormulaDescription}
                </p>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                  {dataset.metadata.methodologyNotes.map((note, idx) => (
                    <li key={idx} style={{ marginBottom: 4 }}>
                      {note}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="eyebrow" style={{ marginBottom: 10 }}>
                  Foundational Digital &amp; Academic Projects ({dataset.existingEfforts.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {dataset.existingEfforts.map((effort) => (
                    <div
                      key={effort.id}
                      style={{
                        padding: '13px 15px',
                        border: '1px solid var(--rule-hairline)',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--bg-paper)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
                        <strong style={{ fontSize: '0.95rem' }}>{effort.name}</strong>
                        <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                          {effort.organization} · {effort.licenseOrAccess}
                        </span>
                      </div>
                      <p style={{ margin: '5px 0 4px', fontSize: '0.86rem' }}>{effort.focus}</p>
                      <p style={{ margin: '0 0 6px', fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
                        <strong>Role in SOURCES Bible:</strong> {effort.howWeBuildOnIt}
                      </p>
                      <a href={effort.url} target="_blank" rel="noreferrer" style={{ fontSize: '0.82rem' }}>
                        {effort.url}
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {openingBook && (
        <BookOpeningTransition
          key={openingBook.id}
          book={openingBook}
          onRevealOverview={handleRevealOpeningBook}
          onComplete={handleCompleteOpeningBook}
        />
      )}

      <WebOrientationOverlay
        key={`orient-${orientationSessionKey}`}
        isOpen={isOrientationOpen}
        initialPhase={orientationPhase}
        onClose={handleCloseOrientation}
        onFinishToHero={handleFinishToHero}
        onOpenVariantTrails={() => handleOpenVariantTrails('dss', 0, null)}
      />

      <EsvKeyModal
        isOpen={showByokModal}
        onClose={() => setShowByokModal(false)}
        onConnected={(nextId) => {
          if (nextId) {
            setTranslationId(nextId);
          }
        }}
      />

      <ConcordanceDrawer
        isOpen={concordanceOpen}
        query={concordanceQuery}
        mode={concordanceMode}
        selectedStrongsOverride={concordanceStrongsOverride}
        bookFilter={concordanceBookFilter}
        testamentFilter={concordanceTestamentFilter}
        searchState={concordanceState}
        isReaderActive={Boolean(zoomedBookId || topSection !== 'explore' || exploreMode !== 'visual')}
        onChangeQuery={(nextQ) => {
          setConcordanceQuery(nextQ);
          setConcordanceBookFilter(null);
          setConcordanceTestamentFilter('all');
        }}
        onChangeMode={(nextM) => {
          setConcordanceMode(nextM);
          setConcordanceStrongsOverride(null);
          setConcordanceBookFilter(null);
          setConcordanceTestamentFilter('all');
        }}
        onSelectStrongs={(code, displayQuery) => {
          setConcordanceStrongsOverride(code);
          if (displayQuery !== undefined) {
            setConcordanceQuery(displayQuery);
            setDebouncedConcordanceQuery(displayQuery);
          } else if (code) {
            setConcordanceQuery(code);
            setDebouncedConcordanceQuery(code);
          }
          setConcordanceBookFilter(null);
          setConcordanceTestamentFilter('all');
        }}
        onChangeBookFilter={(bId) => setConcordanceBookFilter(bId)}
        onChangeTestamentFilter={(t) => setConcordanceTestamentFilter(t)}
        onClearXRay={handleClearXRay}
        onJumpToVerse={handleJumpToConcordanceVerse}
        onShowShelfHeatmap={() => {
          setOpeningBookId(null);
          setZoomedBookId(null);
          setBookMode('overview');
          setReadVerse(null);
          setSelectedTradition(null);
          setSelectedCollectionId(null);
          setActiveManuscriptId(null);
          setTopSection('explore');
          setExploreMode('visual');
        }}
        onClose={() => setConcordanceOpen(false)}
      />

      <FeedbackComposer
        app="web"
        triggerPosition="web-default"
        context={{
          stage: zoomedBook ? `book_${bookMode}` : `${topSection}:${exploreMode}`,
          screen: activeTelemetryScreen,
          bookId: zoomedBookId ?? selectedBookId,
          bookName: (zoomedBook ?? selectedBook)?.name ?? null,
          chapter: zoomedBookId && bookMode === 'read' ? selectedChapter : null,
          verse: zoomedBookId && bookMode === 'read' ? readVerse : null,
          sourceId: activeManuscriptId,
          sourceName: activeManuscript?.name ?? null,
        }}
      />
    </div>
  );
}

export default App;
