import React, { useEffect, useMemo, useRef, useState } from 'react';
import { assetUrl } from '../utils/assetUrl';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GitBranch,
  Info,
  KeyRound,
  ScrollText,
  Sparkles,
  X,
  ZoomOut,
} from 'lucide-react';
import type {
  BookAnalysis,
  Manuscript,
  ManuscriptTradition,
  VerseProvenance,
} from '../types/bible';
import {
  TRADITION_GUIDES,
  TRADITION_META,
  getTraditionColor,
} from '../constants/traditions';
import {
  DEFAULT_ESV_LICENSING_NOTE,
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
import {
  EXACT_FOLIO_HIGHLIGHTS,
  getExactFolioHighlightsForVerse,
  type ExactFolioHighlight,
} from '../data/scrollHighlights';
import { Bible3DScene } from './Bible3DScene';
import { VerseScrollFlowInspector } from './VerseScrollFlowInspector';
import '../styles/continuousStage.css';

export interface ContinuousBibleStageProps {
  books: BookAnalysis[];
  manuscripts: Manuscript[];
  manuscriptsById: Map<string, Manuscript>;
  verseProvenances: VerseProvenance[];
  selectedBookId: string | null;
  selectedTradition: ManuscriptTradition | null;
  searchQuery: string;
  testamentFilter: 'ALL' | 'OT' | 'NT';
  translationId: string;
  onChangeTranslation: (id: string) => void;
  onOpenEsvModal?: () => void;
  onSelectBook: (bookId: string | null) => void;
  onSelectTradition: (tradition: ManuscriptTradition | null) => void;
  onSelectManuscript: (manuscriptId: string) => void;
  onOpenBookFlow: (bookId: string) => void;
}

type StageDepth = 1 | 2 | 3 | 4;

interface HighlightedSpotRef {
  chapter: number;
  verse: number;
  folioLabel: string;
  siglum: string;
}

function getDominantTradition(book: BookAnalysis): ManuscriptTradition | undefined {
  const nonAssumption = book.sourcePercentages.find(
    (s) => s.tradition !== 'editorial_assumption'
  );
  const candidate = nonAssumption?.tradition ?? book.sourcePercentages[0]?.tradition;
  if (candidate && candidate !== 'editorial_assumption') {
    return candidate;
  }
  return book.witnessCoveragePercentages[0]?.tradition;
}

function getFirstSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/^[^.!?]+[.!?]/);
  return match ? match[0] : trimmed;
}

export const ContinuousBibleStage: React.FC<ContinuousBibleStageProps> = ({
  books,
  manuscripts,
  manuscriptsById,
  verseProvenances,
  selectedBookId,
  selectedTradition,
  searchQuery,
  testamentFilter,
  translationId,
  onChangeTranslation,
  onOpenEsvModal,
  onSelectBook,
  onSelectTradition,
  onSelectManuscript,
  onOpenBookFlow,
}) => {
  const [depth, setDepth] = useState<StageDepth>(() => (selectedBookId ? 2 : 1));
  const [hoveredBookId, setHoveredBookId] = useState<string | null>(null);
  const [isDivingIntoBook, setIsDivingIntoBook] = useState(false);
  const [selectedChapter, setSelectedChapter] = useState<number>(1);
  const [selectedVerse, setSelectedVerse] = useState<number>(1);
  const [showEsvInfo, setShowEsvInfo] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const diveTimerRef = useRef<number | null>(null);
  const prevBookIdRef = useRef<string | null>(selectedBookId);
  const readerScrollRef = useRef<HTMLDivElement | null>(null);

  const booksById = useMemo(() => {
    const map = new Map<string, BookAnalysis>();
    for (const b of books) map.set(b.id, b);
    return map;
  }, [books]);

  const selectedBook = selectedBookId ? booksById.get(selectedBookId) ?? null : null;

  // Load Bible manifest & lazy-loaded book texts when inside Depth 3 or 4
  const { manifest } = useBibleManifest();
  const availableTranslations = manifest?.translations ?? DEFAULT_TRANSLATIONS;
  const openEsvModal = onOpenEsvModal ?? requestOpenEsvModal;

  const activeBookIdForText = selectedBook && depth >= 3 ? selectedBook.id : null;
  const {
    chapters: bookChapters,
    loading: bookTextLoading,
    error: bookTextError,
    isEsvLive,
    isEsvFallback,
    esvError,
    hasEsvKey,
  } = useBookText(activeBookIdForText, translationId, selectedChapter);
  const { chapters: originalChapters } = useOriginalBookText(
    selectedBook && depth >= 4 ? selectedBook.id : null,
    selectedChapter
  );

  const clearDiveTimer = () => {
    if (diveTimerRef.current !== null) {
      window.clearTimeout(diveTimerRef.current);
      diveTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearDiveTimer();
  }, []);

  // Keep stage depth synchronized with external selectedBookId changes
  useEffect(() => {
    const prevId = prevBookIdRef.current;
    prevBookIdRef.current = selectedBookId;

    if (!selectedBookId) {
      clearDiveTimer();
      setIsDivingIntoBook(false);
      setDepth(1);
      setShowEsvInfo(false);
      return;
    }

    if (selectedBookId !== prevId) {
      setSelectedChapter(1);
      setSelectedVerse(1);
      setFailedImages({});
      setShowEsvInfo(false);
      if (depth === 1) {
        setDepth(2);
      }
    }
  }, [selectedBookId, depth]);

  // Scroll reader overlay back to top when switching between Depth 3 and Depth 4 or chapters
  useEffect(() => {
    if (depth >= 3 && readerScrollRef.current) {
      readerScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [depth, selectedChapter, selectedVerse]);

  // Escape key steps smoothly out one depth (4 -> 3 -> 2) when no modal/drawer is open on top
  useEffect(() => {
    if (depth < 3) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }
      e.preventDefault();
      if (depth === 4) {
        setDepth(3);
      } else if (depth === 3) {
        clearDiveTimer();
        setIsDivingIntoBook(false);
        setDepth(2);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [depth]);

  const handleZoomIntoBook = (bookId: string, targetDepth: 3 | 4 = 3) => {
    if (selectedBookId !== bookId) {
      onSelectBook(bookId);
    }
    if (depth >= 3) {
      setDepth(targetDepth);
      return;
    }
    clearDiveTimer();
    setIsDivingIntoBook(true);
    diveTimerRef.current = window.setTimeout(() => {
      diveTimerRef.current = null;
      setIsDivingIntoBook(false);
      setDepth(targetDepth);
    }, 360);
  };

  const handleSelectDepth = (target: StageDepth) => {
    if (target === 1) {
      clearDiveTimer();
      setIsDivingIntoBook(false);
      setDepth(1);
      onSelectBook(null);
      return;
    }
    if (!selectedBook) return;
    if (target === 2) {
      clearDiveTimer();
      setIsDivingIntoBook(false);
      setDepth(2);
      return;
    }
    if (target === 3) {
      if (depth <= 2) {
        handleZoomIntoBook(selectedBook.id, 3);
      } else {
        setDepth(3);
      }
      return;
    }
    if (target === 4) {
      if (depth <= 2) {
        handleZoomIntoBook(selectedBook.id, 4);
      } else {
        setDepth(4);
      }
    }
  };

  const handleZoomOut = () => {
    if (depth === 4) {
      setDepth(3);
    } else if (depth === 3) {
      clearDiveTimer();
      setIsDivingIntoBook(false);
      setDepth(2);
    } else if (depth === 2) {
      setDepth(1);
      onSelectBook(null);
    }
  };

  // Curated verse provenances for the selected book
  const curatedVersesForBook = useMemo(() => {
    if (!selectedBook) return [];
    return verseProvenances.filter((v) => v.bookId === selectedBook.id);
  }, [selectedBook, verseProvenances]);

  // Exact-folio highlights available in the selected book
  const bookExactHighlights = useMemo(() => {
    if (!selectedBook) return { chapters: new Set<number>(), spots: [] as HighlightedSpotRef[] };
    const chapters = new Set<number>();
    const spots: HighlightedSpotRef[] = [];
    const seenSpotKeys = new Set<string>();
    const prefix = `${selectedBook.id}:`;

    for (const hl of EXACT_FOLIO_HIGHLIGHTS) {
      for (const vk of hl.verseKeys) {
        if (!vk.startsWith(prefix)) continue;
        const parts = vk.split(':');
        const ch = Number(parts[1]);
        const v = Number(parts[2]);
        if (!Number.isFinite(ch) || !Number.isFinite(v)) continue;
        chapters.add(ch);
        const dedupKey = `${ch}:${v}:${hl.manuscriptId}`;
        if (!seenSpotKeys.has(dedupKey)) {
          seenSpotKeys.add(dedupKey);
          const ms = manuscriptsById.get(hl.manuscriptId);
          spots.push({
            chapter: ch,
            verse: v,
            folioLabel: hl.folioLabel,
            siglum: ms?.siglum ?? hl.manuscriptId,
          });
        }
      }
    }
    spots.sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);
    return { chapters, spots };
  }, [selectedBook, manuscriptsById]);

  const chapterAssumptionSet = useMemo(() => {
    const set = new Set<number>();
    for (const vp of curatedVersesForBook) {
      if (vp.hasTextualAssumption) {
        set.add(vp.chapter);
      }
    }
    return set;
  }, [curatedVersesForBook]);

  const chapterOldestMap = useMemo(() => {
    const map = new Map<number, BookAnalysis['chapterOldestAges'][number]>();
    if (!selectedBook) return map;
    for (const item of selectedBook.chapterOldestAges) {
      map.set(item.chapter, item);
    }
    return map;
  }, [selectedBook]);

  // Active chapter verses sorted numerically
  const activeChapterVerses = useMemo(() => {
    if (!bookChapters) return [];
    const chObj = bookChapters[String(selectedChapter)];
    if (!chObj) return [];
    return Object.entries(chObj)
      .map(([vKey, text]) => ({
        verse: Number(vKey),
        text,
      }))
      .filter((item) => Number.isFinite(item.verse))
      .sort((a, b) => a.verse - b.verse);
  }, [bookChapters, selectedChapter]);

  // Manuscripts preserving the current chapter (sorted oldest first)
  const chapterManuscripts = useMemo(() => {
    if (!selectedBook) return [];
    return manuscripts
      .filter((ms) =>
        ms.coverage.some(
          (cov) => cov.bookId === selectedBook.id && cov.chapters.includes(selectedChapter)
        )
      )
      .sort((a, b) => a.dateMinYear - b.dateMinYear);
  }, [manuscripts, selectedBook, selectedChapter]);

  // Map manuscriptId -> first exact highlight verse in this chapter (if any)
  const chapterHighlightByManuscript = useMemo(() => {
    const map = new Map<string, { verse: number; highlight: ExactFolioHighlight }>();
    if (!selectedBook) return map;
    const prefix = `${selectedBook.id}:${selectedChapter}:`;
    for (const hl of EXACT_FOLIO_HIGHLIGHTS) {
      for (const vk of hl.verseKeys) {
        if (!vk.startsWith(prefix)) continue;
        const vNum = Number(vk.slice(prefix.length));
        if (Number.isFinite(vNum) && !map.has(hl.manuscriptId)) {
          map.set(hl.manuscriptId, { verse: vNum, highlight: hl });
        }
      }
    }
    return map;
  }, [selectedBook, selectedChapter]);

  // Current verse data for Depth 4
  const currentVerseText = useMemo(() => {
    const chObj = bookChapters?.[String(selectedChapter)];
    return chObj?.[String(selectedVerse)] ?? null;
  }, [bookChapters, selectedChapter, selectedVerse]);

  const currentOriginalVerse = useMemo(() => {
    const chObj = originalChapters?.[String(selectedChapter)];
    return chObj?.[String(selectedVerse)] ?? null;
  }, [originalChapters, selectedChapter, selectedVerse]);

  const matchingCuratedProvenance = useMemo(() => {
    return (
      curatedVersesForBook.find(
        (vp) =>
          vp.chapter === selectedChapter &&
          selectedVerse >= vp.verse &&
          selectedVerse <= (vp.verseEnd ?? vp.verse)
      ) ?? null
    );
  }, [curatedVersesForBook, selectedChapter, selectedVerse]);

  const activeTranslation = useMemo(() => {
    return (
      availableTranslations.find((t) => t.id === translationId) ??
      availableTranslations[0] ??
      null
    );
  }, [availableTranslations, translationId]);

  const translationLabel = isEsvLive
    ? 'ESV'
    : isEsvFallback
      ? 'BSB'
      : activeTranslation?.shortName ?? translationId.toUpperCase();

  // Chapter navigation helpers
  const maxVerseInChapter = useMemo(() => {
    if (activeChapterVerses.length > 0) {
      return activeChapterVerses[activeChapterVerses.length - 1].verse;
    }
    const origCh = originalChapters?.[String(selectedChapter)];
    if (origCh) {
      const nums = Object.keys(origCh).map(Number).filter(Number.isFinite);
      if (nums.length > 0) return Math.max(...nums);
    }
    return 1;
  }, [activeChapterVerses, originalChapters, selectedChapter]);

  const handleOpenVerse = (verseNum: number, chapterNum: number = selectedChapter) => {
    setSelectedChapter(chapterNum);
    setSelectedVerse(verseNum);
    setDepth(4);
  };

  const handlePrevVerse = () => {
    if (!selectedBook) return;
    if (selectedVerse > 1) {
      setSelectedVerse(selectedVerse - 1);
    } else if (selectedChapter > 1) {
      const prevCh = selectedChapter - 1;
      const prevChVerses = bookChapters?.[String(prevCh)];
      const prevMax = prevChVerses
        ? Math.max(...Object.keys(prevChVerses).map(Number).filter(Number.isFinite), 1)
        : 1;
      setSelectedChapter(prevCh);
      setSelectedVerse(prevMax);
    }
  };

  const handleNextVerse = () => {
    if (!selectedBook) return;
    if (selectedVerse < maxVerseInChapter) {
      setSelectedVerse(selectedVerse + 1);
    } else if (selectedChapter < selectedBook.chapterCount) {
      setSelectedChapter(selectedChapter + 1);
      setSelectedVerse(1);
    }
  };

  const canGoPrevVerse = selectedChapter > 1 || selectedVerse > 1;
  const canGoNextVerse = selectedBook
    ? selectedChapter < selectedBook.chapterCount || selectedVerse < maxVerseInChapter
    : false;

  const activeChapterMeta = chapterOldestMap.get(selectedChapter);
  const selectedBookDominant = selectedBook ? getDominantTradition(selectedBook) : undefined;

  return (
    <div className="cbs-root">
      {/* Persistent Live 3D Canon Backdrop */}
      <div
        className={`cbs-3d-layer ${isDivingIntoBook ? 'is-diving' : ''} ${
          depth >= 3 ? 'is-backdrop' : ''
        }`}
        aria-hidden={depth >= 3}
      >
        <Bible3DScene
          books={books}
          manuscripts={manuscripts}
          selectedBookId={selectedBookId}
          hoveredBookId={hoveredBookId}
          testamentFilter={testamentFilter}
          searchQuery={searchQuery}
          selectedTradition={selectedTradition}
          onSelectBook={onSelectBook}
          onHoverBook={setHoveredBookId}
          onEnterBook={(bookId) => handleZoomIntoBook(bookId, 3)}
          onSelectTradition={onSelectTradition}
          onZoomIntoBook={(bookId) => handleZoomIntoBook(bookId, 3)}
          isDivingIntoBook={isDivingIntoBook}
        />
      </div>

      {/* Persistent Floating Zoom Depth Rail (Top-Center) */}
      <nav className="cbs-depth-rail" aria-label="Continuous Zoom Depth">
        <button
          type="button"
          className={`cbs-depth-step ${depth === 1 ? 'is-active' : ''}`}
          onClick={() => handleSelectDepth(1)}
        >
          <span className="cbs-depth-num">1</span>
          <span>Whole 3D Bible</span>
        </button>

        <span className="cbs-depth-sep" aria-hidden="true">
          ·
        </span>

        <button
          type="button"
          className={`cbs-depth-step ${depth === 2 ? 'is-active' : ''}`}
          disabled={!selectedBook}
          onClick={() => handleSelectDepth(2)}
          title={
            selectedBook
              ? `Frame ${selectedBook.name} in 3D`
              : 'Select a book in the 3D gallery first'
          }
        >
          <span className="cbs-depth-num">2</span>
          <span>{selectedBook ? selectedBook.name : 'Book Close-up'}</span>
        </button>

        <span className="cbs-depth-sep" aria-hidden="true">
          ·
        </span>

        <button
          type="button"
          className={`cbs-depth-step ${depth === 3 ? 'is-active' : ''}`}
          disabled={!selectedBook}
          onClick={() => handleSelectDepth(3)}
          title={
            selectedBook
              ? `Read ${selectedBook.name} text & ancient scrolls`
              : 'Select a book in the 3D gallery first'
          }
        >
          <span className="cbs-depth-num">3</span>
          <span>Read Text &amp; Scrolls</span>
        </button>

        <span className="cbs-depth-sep" aria-hidden="true">
          ·
        </span>

        <button
          type="button"
          className={`cbs-depth-step ${depth === 4 ? 'is-active' : ''}`}
          disabled={!selectedBook}
          onClick={() => handleSelectDepth(4)}
          title={
            selectedBook
              ? `Inspect ${selectedBook.name} ${selectedChapter}:${selectedVerse} original letters`
              : 'Select a book in the 3D gallery first'
          }
        >
          <span className="cbs-depth-num">4</span>
          <span>Verse &amp; Scroll Letters</span>
        </button>

        {depth >= 3 && (
          <button
            type="button"
            className="cbs-zoom-out-btn"
            onClick={handleZoomOut}
            title="Zoom out one level (Esc)"
          >
            <ZoomOut size={13} />
            <span>← Zoom Out</span>
          </button>
        )}
      </nav>

      {/* DEPTH 2 — Light Floating Archival Book Card */}
      {depth === 2 && selectedBook && !isDivingIntoBook && (
        <aside className="cbs-book-card" aria-label={`${selectedBook.name} Quick Inspector`}>
          <div className="cbs-book-card-header">
            <div>
              <div className="eyebrow">
                #{selectedBook.order} · {selectedBook.testament} · {selectedBook.category}
              </div>
              <h2 className="font-serif cbs-book-card-title">{selectedBook.name}</h2>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onSelectBook(null)}
              aria-label="Deselect book"
            >
              <X size={16} />
            </button>
          </div>

          <div className="cbs-book-card-body">
            <div className="cbs-mini-stats">
              <div className="stat-card" style={{ padding: '10px 12px' }}>
                <div className="eyebrow" style={{ fontSize: '0.65rem' }}>
                  Oldest Witness
                </div>
                <div className="font-serif" style={{ fontSize: '1.28rem', fontWeight: 600, marginTop: 2 }}>
                  {Math.round(selectedBook.oldestSourceAgeYears).toLocaleString()} yrs
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>
                  {selectedBook.oldestSourceDateDisplay}
                </div>
              </div>
              <div className="stat-card" style={{ padding: '10px 12px' }}>
                <div className="eyebrow" style={{ fontSize: '0.65rem' }}>
                  Median / Mean Age
                </div>
                <div className="font-serif" style={{ fontSize: '1.28rem', fontWeight: 600, marginTop: 2 }}>
                  {Math.round(selectedBook.medianOldestSourceAgeYears).toLocaleString()} /{' '}
                  {Math.round(selectedBook.averageOldestSourceAgeYears).toLocaleString()}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>
                  yrs · {selectedBook.chapterCount} ch.
                </div>
              </div>
            </div>

            <div>
              <div className="eyebrow" style={{ marginBottom: 7 }}>
                ESV Source Basis
              </div>
              <div className="breakdown-bar">
                {selectedBook.sourcePercentages.map((item) => (
                  <div
                    key={item.key}
                    className="breakdown-segment"
                    style={{
                      width: `${item.percentage}%`,
                      backgroundColor: getTraditionColor(item.tradition),
                    }}
                  />
                ))}
              </div>
              <div className="breakdown-list">
                {selectedBook.sourcePercentages.map((item) => {
                  const isTradition = item.tradition !== 'editorial_assumption';
                  return (
                    <div key={item.key} className="breakdown-row" style={{ fontSize: '0.81rem' }}>
                      {isTradition ? (
                        <button
                          type="button"
                          className="breakdown-label-btn"
                          onClick={() => onSelectTradition(item.tradition as ManuscriptTradition)}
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

            <div>
              <div className="eyebrow" style={{ marginBottom: 6 }}>
                Key Witnesses ({selectedBook.manuscriptIds.length})
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {selectedBook.manuscriptIds.slice(0, 6).map((msId) => {
                  const ms = manuscriptsById.get(msId);
                  if (!ms) return null;
                  return (
                    <button
                      key={ms.id}
                      type="button"
                      className="btn-archival"
                      style={{ padding: '4px 9px', fontSize: '0.76rem' }}
                      onClick={() => onSelectManuscript(ms.id)}
                    >
                      <span className="font-mono">{ms.siglum}</span>
                      <span style={{ color: 'var(--ink-secondary)' }}>{ms.dateDisplay}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
              {selectedBook.textualAssumptionsSummary.summary}
            </p>
          </div>

          <div className="cbs-book-card-footer">
            <button
              type="button"
              className="btn-archival btn-archival-primary cbs-book-cta"
              onClick={() => handleZoomIntoBook(selectedBook.id, 3)}
            >
              <BookOpen size={15} />
              <span>Zoom Inside to Read Text ↓</span>
            </button>
            <button
              type="button"
              className="btn-archival cbs-book-cta-secondary"
              onClick={() => onOpenBookFlow(selectedBook.id)}
            >
              <GitBranch size={14} />
              <span>Full Flow Diagram</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </aside>
      )}

      {/* DEPTH 3 & DEPTH 4 — Seamless Archival Reader & Verse Inspector Over Frosted 3D Backdrop */}
      {depth >= 3 && selectedBook && (
        <section
          ref={readerScrollRef}
          className={`cbs-reader-overlay depth-${depth}`}
          aria-label={
            depth === 3
              ? `${selectedBook.name} Chapter ${selectedChapter} Reader`
              : `${selectedBook.name} ${selectedChapter}:${selectedVerse} Scroll Inspector`
          }
        >
          <div className="cbs-reader-shell" key={`depth-${depth}`}>
            {depth === 3 ? (
              <>
                {/* Depth 3 Top Bar */}
                <header className="cbs-reader-topbar">
                  <div className="cbs-reader-title-block">
                    <div className="cbs-reader-eyebrow-row">
                      <span
                        className="legend-swatch"
                        style={{ backgroundColor: getTraditionColor(selectedBookDominant) }}
                      />
                      <span className="eyebrow">
                        Book {selectedBook.order} ·{' '}
                        {selectedBook.testament === 'OT' ? 'Old Testament' : 'New Testament'} ·{' '}
                        {selectedBook.category}
                      </span>
                      <span className="font-mono cbs-meta-chip">
                        {selectedBook.chapterCount} chapters ·{' '}
                        {selectedBook.verseCount.toLocaleString()} verses
                      </span>
                    </div>
                    <h2 className="font-serif cbs-reader-title">{selectedBook.name}</h2>
                  </div>

                  <div className="cbs-reader-actions">
                    {/* Bible Version Switcher */}
                    <div className="cbs-version-group">
                      <div className="cbs-version-pills" role="group" aria-label="Bible Translation">
                        {availableTranslations.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            className={`cbs-version-btn ${
                              translationId === t.id ? 'is-active' : ''
                            }`}
                            onClick={() => onChangeTranslation(t.id)}
                            title={t.name}
                          >
                            <span>{t.shortName}</span>
                            {t.id === 'esv' && hasEsvKey && (
                              <span className="esv-live-dot" aria-label="ESV API connected" />
                            )}
                          </button>
                        ))}
                      </div>

                      <div className="cbs-esv-pill-wrap">
                        <button
                          type="button"
                          className="cbs-esv-indicator"
                          onClick={() => setShowEsvInfo((v) => !v)}
                          aria-expanded={showEsvInfo}
                          title="About Crossway ESV API & public-domain fallback"
                        >
                          <Sparkles size={12} />
                          <span>{isEsvLive ? 'Live ESV API' : 'ESV Primary'}</span>
                          <Info size={12} />
                        </button>
                        {showEsvInfo && (
                          <div className="cbs-esv-popover" role="note">
                            <p style={{ margin: '0 0 8px' }}>
                              {manifest?.esvLicensingNote ?? DEFAULT_ESV_LICENSING_NOTE}
                            </p>
                            <button
                              type="button"
                              className="btn-archival btn-archival-primary"
                              style={{ width: '100%', justifyContent: 'center', padding: '5px 10px', fontSize: '0.76rem' }}
                              onClick={() => {
                                setShowEsvInfo(false);
                                openEsvModal();
                              }}
                            >
                              <KeyRound size={12} />
                              <span>{hasEsvKey ? 'Manage ESV API Key' : 'Connect ESV Key'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-archival"
                      onClick={() => handleSelectDepth(2)}
                    >
                      <ArrowLeft size={14} />
                      <span>Pull Back to 3D Bible</span>
                    </button>
                  </div>
                </header>

                {/* Chapter Selector Pills */}
                <div className="cbs-chapter-bar">
                  <div className="cbs-chapter-bar-head">
                    <span className="eyebrow">Chapters ({selectedBook.chapterCount})</span>
                    <span className="cbs-chapter-legend">
                      <span className="cbs-dot-key">
                        <span className="cbs-dot cbs-dot-scroll" /> Scroll Letters Match
                      </span>
                      <span className="cbs-dot-key">
                        <span className="cbs-dot cbs-dot-note" /> Textual Note
                      </span>
                    </span>
                  </div>
                  <div className="cbs-chapter-pills" role="tablist" aria-label="Select Chapter">
                    {Array.from({ length: selectedBook.chapterCount }, (_, idx) => idx + 1).map(
                      (ch) => {
                        const chMeta = chapterOldestMap.get(ch);
                        const hasHighlight = bookExactHighlights.chapters.has(ch);
                        const hasAssumption = chapterAssumptionSet.has(ch);
                        const isSelected = ch === selectedChapter;
                        const compact = selectedBook.chapterCount > 32;
                        const tooltip = chMeta
                          ? `Ch. ${ch} · Oldest: ${chMeta.oldestManuscriptSiglum} (${chMeta.dateDisplay}, ~${Math.round(chMeta.ageYears2026).toLocaleString()} yrs)`
                          : `Chapter ${ch}`;
                        return (
                          <button
                            key={ch}
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            className={`cbs-chapter-pill ${isSelected ? 'is-active' : ''} ${
                              hasHighlight ? 'has-scroll' : ''
                            }`}
                            onClick={() => {
                              setSelectedChapter(ch);
                              setSelectedVerse(1);
                            }}
                            title={tooltip}
                          >
                            <span>{compact ? ch : `Ch. ${ch}`}</span>
                            {hasHighlight && (
                              <span
                                className="cbs-pill-dot cbs-dot-scroll"
                                aria-label="Exact scroll letters available"
                              />
                            )}
                            {!hasHighlight && hasAssumption && (
                              <span
                                className="cbs-pill-dot cbs-dot-note"
                                aria-label="Curated textual note available"
                              />
                            )}
                          </button>
                        );
                      }
                    )}
                  </div>

                  {bookExactHighlights.spots.length > 0 && (
                    <div className="cbs-spotlight-jump-strip">
                      <span className="cbs-jump-label">
                        <Sparkles size={12} />
                        <span>Highlighted Scroll Letters in {selectedBook.name}:</span>
                      </span>
                      <div className="cbs-jump-pills">
                        {bookExactHighlights.spots.map((spot) => (
                          <button
                            key={`${spot.chapter}:${spot.verse}:${spot.siglum}`}
                            type="button"
                            className="cbs-jump-pill"
                            onClick={() => handleOpenVerse(spot.verse, spot.chapter)}
                            title={spot.folioLabel}
                          >
                            <span>
                              Ch. {spot.chapter}:{spot.verse}
                            </span>
                            <span className="font-mono cbs-jump-siglum">{spot.siglum}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2-Column Archival Reader */}
                <div className="cbs-reader-grid">
                  {/* Left / Main Column — Full Readable Bible Text */}
                  <article className="cbs-scripture-panel">
                    <div className="cbs-scripture-head">
                      <div>
                        <div className="eyebrow">
                          {isEsvLive
                            ? 'English Standard Version (ESV) · Official Crossway ESV API'
                            : isEsvFallback
                              ? 'Berean Standard Bible (BSB) · Public Domain (CC0) · ESV Fallback'
                              : `${activeTranslation?.name ?? translationLabel} · ${
                                  activeTranslation?.license ?? 'Public Domain'
                                }`}
                        </div>
                        <h3 className="font-serif cbs-chapter-heading">
                          {selectedBook.name} — Chapter {selectedChapter}
                        </h3>
                        {activeChapterMeta && (
                          <div className="cbs-chapter-witness-line">
                            Oldest surviving witness for Ch. {selectedChapter}:{' '}
                            <strong>{activeChapterMeta.oldestManuscriptName}</strong> (
                            <span className="font-mono">
                              {activeChapterMeta.oldestManuscriptSiglum}
                            </span>
                            , {activeChapterMeta.dateDisplay}, ~
                            {Math.round(activeChapterMeta.ageYears2026).toLocaleString()} yrs)
                          </div>
                        )}
                      </div>

                      <div className="cbs-ch-nav">
                        <button
                          type="button"
                          className="btn-archival"
                          disabled={selectedChapter <= 1}
                          onClick={() => {
                            setSelectedChapter((c) => Math.max(1, c - 1));
                            setSelectedVerse(1);
                          }}
                        >
                          <ChevronLeft size={14} />
                          <span>Prev Ch.</span>
                        </button>
                        <button
                          type="button"
                          className="btn-archival"
                          disabled={selectedChapter >= selectedBook.chapterCount}
                          onClick={() => {
                            setSelectedChapter((c) =>
                              Math.min(selectedBook.chapterCount, c + 1)
                            );
                            setSelectedVerse(1);
                          }}
                        >
                          <span>Next Ch.</span>
                          <ChevronRight size={14} />
                        </button>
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

                    <div className="cbs-verse-hint">
                      Click any verse below to zoom into its original Hebrew/Greek script, key
                      words, and highlighted ancient manuscript photograph.
                    </div>

                    {bookTextLoading ? (
                      <div className="cbs-loading-state">
                        Loading {selectedBook.name} ({translationLabel})...
                      </div>
                    ) : bookTextError ? (
                      <div className="cbs-error-state">
                        <AlertCircle size={16} />
                        <span>{bookTextError}</span>
                      </div>
                    ) : activeChapterVerses.length === 0 ? (
                      <div className="cbs-loading-state">
                        No verses available for {selectedBook.name} Chapter {selectedChapter}.
                      </div>
                    ) : (
                      <div className="cbs-verses-list">
                        {activeChapterVerses.map(({ verse, text }) => {
                          const exactMatches = getExactFolioHighlightsForVerse(
                            selectedBook.id,
                            selectedChapter,
                            verse
                          );
                          const hasScrollLetters = exactMatches.length > 0;
                          const prov = curatedVersesForBook.find(
                            (vp) =>
                              vp.chapter === selectedChapter &&
                              verse >= vp.verse &&
                              verse <= (vp.verseEnd ?? vp.verse)
                          );
                          const hasAssumption = Boolean(prov?.hasTextualAssumption);

                          return (
                            <button
                              key={verse}
                              type="button"
                              className={`cbs-verse-row ${
                                hasScrollLetters ? 'has-scroll-letters' : ''
                              } ${hasAssumption ? 'has-textual-note' : ''}`}
                              onClick={() => handleOpenVerse(verse, selectedChapter)}
                            >
                              <span className="cbs-verse-num font-mono">{verse}</span>
                              <span className="cbs-verse-content">
                                <span className="cbs-verse-text font-serif">{text}</span>
                                {(hasScrollLetters || hasAssumption) && (
                                  <span className="cbs-verse-badges">
                                    {hasScrollLetters && (
                                      <span className="cbs-badge cbs-badge-scroll">
                                        <ScrollText size={11} />
                                        <span>Scroll Letters</span>
                                      </span>
                                    )}
                                    {hasAssumption && (
                                      <span className="cbs-badge cbs-badge-note">
                                        <Sparkles size={11} />
                                        <span>Textual Note</span>
                                      </span>
                                    )}
                                  </span>
                                )}
                              </span>
                              <span className="cbs-verse-zoom-cue" aria-hidden="true">
                                <ArrowRight size={14} />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </article>

                  {/* Right Column — Underlying Ancient Source Images for This Chapter */}
                  <aside
                    className="cbs-sources-column"
                    aria-label={`Ancient Manuscripts Preserving ${selectedBook.name} Chapter ${selectedChapter}`}
                  >
                    <div className="cbs-sources-header">
                      <div className="eyebrow">
                        Underlying Ancient Witnesses · Ch. {selectedChapter}
                      </div>
                      <h3 className="font-serif cbs-sources-heading">
                        {chapterManuscripts.length}{' '}
                        {chapterManuscripts.length === 1 ? 'Manuscript' : 'Manuscripts'} Preserving
                        This Chapter
                      </h3>
                      <p className="cbs-sources-sub">
                        Sorted oldest first. Click any photograph to inspect full archival provenance
                        or jump to highlighted scroll letters.
                      </p>
                    </div>

                    <div className="cbs-sources-list">
                      {chapterManuscripts.length === 0 ? (
                        <div className="cbs-sources-empty">
                          No cataloged manuscript records list chapter {selectedChapter} directly;
                          see book-level witnesses in the Close-up panel.
                        </div>
                      ) : (
                        chapterManuscripts.map((ms) => {
                          const tradColor = getTraditionColor(ms.tradition);
                          const hasPhoto = Boolean(ms.imagePath) && !failedImages[ms.id];
                          const hlMatch = chapterHighlightByManuscript.get(ms.id);
                          const cov = ms.coverage.find((c) => c.bookId === selectedBook.id);
                          const survivalSnippet =
                            getFirstSentence(ms.summary) ||
                            getFirstSentence(TRADITION_GUIDES[ms.tradition]?.howPreserved ?? '');

                          return (
                            <div key={ms.id} className="cbs-ms-card">
                              <button
                                type="button"
                                className="cbs-ms-media-btn"
                                onClick={() => onSelectManuscript(ms.id)}
                                title={`Inspect full archival record for ${ms.name}`}
                              >
                                {hasPhoto ? (
                                  <img
                                    src={assetUrl(ms.imagePath!)}
                                    alt={`${ms.name} (${ms.siglum})`}
                                    className="cbs-ms-photo"
                                    onError={() =>
                                      setFailedImages((prev) => ({ ...prev, [ms.id]: true }))
                                    }
                                  />
                                ) : (
                                  <div className="cbs-ms-placeholder">
                                    <span className="siglum">{ms.siglum}</span>
                                    <span className="cbs-ms-placeholder-meta">{ms.script}</span>
                                  </div>
                                )}
                              </button>

                              <div className="cbs-ms-body">
                                <div className="cbs-ms-meta-row">
                                  <span className="eyebrow" style={{ color: tradColor, fontSize: '0.66rem' }}>
                                    {TRADITION_META[ms.tradition]?.shortLabel ?? ms.tradition}
                                  </span>
                                  <span className="font-mono cbs-ms-age">
                                    {ms.dateDisplay} · ~{ms.ageYears2026.toLocaleString()} yrs
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  className="cbs-ms-title-btn font-serif"
                                  onClick={() => onSelectManuscript(ms.id)}
                                >
                                  {ms.name} <span className="siglum">{ms.siglum}</span>
                                </button>

                                <div className="cbs-ms-script-line">
                                  <span>{ms.script}</span>
                                  {cov && (
                                    <span className="cbs-ms-completeness">
                                      · {cov.completeness}
                                    </span>
                                  )}
                                </div>

                                {survivalSnippet && (
                                  <p className="cbs-ms-survival">
                                    <strong>How it survived:</strong> {survivalSnippet}
                                  </p>
                                )}

                                <div className="cbs-ms-footer-actions">
                                  <button
                                    type="button"
                                    className="cbs-ms-link-btn"
                                    onClick={() => onSelectManuscript(ms.id)}
                                  >
                                    <span>Inspect Photograph</span>
                                    <ArrowRight size={12} />
                                  </button>
                                  {hlMatch && (
                                    <button
                                      type="button"
                                      className="cbs-ms-spot-btn"
                                      onClick={() =>
                                        handleOpenVerse(hlMatch.verse, selectedChapter)
                                      }
                                    >
                                      <ScrollText size={12} />
                                      <span>Spot v.{hlMatch.verse} Letters →</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </aside>
                </div>
              </>
            ) : (
              /* DEPTH 4 — Zoomed Into Specific Verse: Intermediate Flow, Key Words & Highlighted Scroll Letters */
              <>
                <header className="cbs-verse-topbar">
                  <div className="cbs-verse-topbar-left">
                    <button
                      type="button"
                      className="btn-archival"
                      onClick={() => setDepth(3)}
                    >
                      <ArrowLeft size={14} />
                      <span>Back to Chapter Text</span>
                    </button>
                    <button
                      type="button"
                      className="btn-archival"
                      onClick={() => handleSelectDepth(2)}
                    >
                      <span>Back to 3D Bible</span>
                    </button>
                    <div className="cbs-verse-ref-title">
                      <span className="eyebrow">
                        Depth 4 · Verse &amp; Original Scroll Inspection
                      </span>
                      <h2 className="font-serif cbs-reader-title">
                        {selectedBook.name} {selectedChapter}:{selectedVerse}
                      </h2>
                    </div>
                  </div>

                  <div className="cbs-verse-topbar-right">
                    <div className="cbs-version-pills" role="group" aria-label="Bible Translation">
                      {availableTranslations.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          className={`cbs-version-btn ${
                            translationId === t.id ? 'is-active' : ''
                          }`}
                          onClick={() => onChangeTranslation(t.id)}
                          title={t.name}
                        >
                          <span>{t.shortName}</span>
                          {t.id === 'esv' && hasEsvKey && (
                            <span className="esv-live-dot" aria-label="ESV API connected" />
                          )}
                        </button>
                      ))}
                    </div>

                    <div className="cbs-ch-nav">
                      <button
                        type="button"
                        className="btn-archival"
                        disabled={!canGoPrevVerse}
                        onClick={handlePrevVerse}
                      >
                        <ChevronLeft size={14} />
                        <span>Prev Verse</span>
                      </button>
                      <button
                        type="button"
                        className="btn-archival"
                        disabled={!canGoNextVerse}
                        onClick={handleNextVerse}
                      >
                        <span>Next Verse</span>
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                </header>

                <div className="cbs-verse-inspector-wrap">
                  <VerseScrollFlowInspector
                    book={selectedBook}
                    chapter={selectedChapter}
                    verse={selectedVerse}
                    englishText={currentVerseText}
                    translationLabel={translationLabel}
                    isEsvLive={isEsvLive}
                    isEsvFallback={isEsvFallback}
                    esvError={esvError}
                    onOpenEsvModal={openEsvModal}
                    originalVerse={currentOriginalVerse}
                    curatedProvenance={matchingCuratedProvenance}
                    manuscripts={manuscripts}
                    manuscriptsById={manuscriptsById}
                    onSelectManuscript={onSelectManuscript}
                    onSelectTradition={onSelectTradition}
                  />
                </div>
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
