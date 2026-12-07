import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Info,
  ScrollText,
  Search,
  Sparkles,
  Table2,
  X,
  ZoomIn,
} from 'lucide-react';
import { useBibleData } from './hooks/useBibleData';
import { DEFAULT_TRANSLATIONS, useBibleManifest } from './hooks/useBibleText';
import { ContinuousBibleStage } from './components/ContinuousBibleStage';
import { BookFlowDiagram } from './components/BookFlowDiagram';
import { VerseProvenanceView } from './components/VerseProvenanceView';
import { ManuscriptModal } from './components/ManuscriptModal';
import { TraditionGuideDrawer } from './components/TraditionGuideDrawer';
import { CanonZoomExplorer } from './components/CanonZoomExplorer';
import { NarrativeHistoryView } from './components/NarrativeHistoryView';
import { FeedbackComposer } from './components/FeedbackComposer';
import { TRADITION_META, getTraditionColor, getTraditionLabel } from './constants/traditions';
import { assetUrl } from './utils/assetUrl';
import { telemetry } from './utils/telemetry';
import type { BookAnalysis, Manuscript, ManuscriptTradition } from './types/bible';

type ViewMode = 'narrative' | '3d' | 'zoom' | 'table' | 'manuscripts';

type SortField =
  | 'order'
  | 'name'
  | 'oldestSourceAgeYears'
  | 'averageOldestSourceAgeYears'
  | 'medianOldestSourceAgeYears'
  | 'chapterCount';

const LEGEND_TRADITIONS: ManuscriptTradition[] = [
  'dead_sea_scrolls',
  'masoretic',
  'septuagint',
  'nt_papyri',
  'alexandrian_uncials',
  'ancient_versions',
];

const VIEW_LABELS: Record<ViewMode, string> = {
  narrative: 'How We Got the Bible',
  '3d': '3D Canon Atlas',
  zoom: 'Zoom Explorer',
  table: '66-Book Analysis',
  manuscripts: 'Manuscripts',
};

export function App(): React.ReactElement {
  const { dataset, isUsingCompiledDataset, booksById, manuscriptsById, versesByBookId } =
    useBibleData();
  const { manifest } = useBibleManifest();

  const manuscriptsMap = useMemo(
    () => new Map<string, Manuscript>(Object.entries(manuscriptsById)),
    [manuscriptsById]
  );

  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [translationId, setTranslationId] = useState<string>('bsb');
  const [showTranslationInfo, setShowTranslationInfo] = useState<boolean>(false);
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [traditionFilter, setTraditionFilter] = useState<ManuscriptTradition | 'ALL'>('ALL');

  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [zoomedBookId, setZoomedBookId] = useState<string | null>(null);

  const [zoomInitialBookId, setZoomInitialBookId] = useState<string | null>(null);
  const [zoomSessionKey, setZoomSessionKey] = useState<number>(0);

  const [selectedTradition, setSelectedTradition] = useState<ManuscriptTradition | null>(null);
  const [showOrientationBanner, setShowOrientationBanner] = useState<boolean>(true);

  const [selectedChapter, setSelectedChapter] = useState<number>(1);
  const [selectedVerseId, setSelectedVerseId] = useState<string | null>(null);

  const [activeManuscriptId, setActiveManuscriptId] = useState<string | null>(null);
  const [showMethodologyModal, setShowMethodologyModal] = useState(false);

  const [sortField, setSortField] = useState<SortField>('order');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const flowSectionRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollToFlowRef = useRef<boolean>(false);
  const translationInfoRef = useRef<HTMLDivElement | null>(null);

  const availableTranslations = manifest?.translations ?? DEFAULT_TRANSLATIONS;

  const selectedBook: BookAnalysis | null = selectedBookId ? booksById[selectedBookId] ?? null : null;
  const zoomedBook: BookAnalysis | null = zoomedBookId ? booksById[zoomedBookId] ?? null : null;
  const activeManuscript = activeManuscriptId ? manuscriptsById[activeManuscriptId] ?? null : null;

  const activeTelemetryScreen = useMemo(() => {
    if (activeManuscriptId) return 'codex';
    if (zoomedBookId && selectedVerseId) return 'provenance';
    if (zoomedBookId) return 'scroll';
    if (viewMode === 'narrative') return 'journey';
    if (viewMode === 'zoom') return 'exploded';
    if (viewMode === 'manuscripts') return 'codices_list';
    if (viewMode === 'table') return 'search';
    return 'landing';
  }, [activeManuscriptId, selectedVerseId, viewMode, zoomedBookId]);

  const parsedSelectedVerseNum = useMemo(() => {
    if (!selectedVerseId) return null;
    const match = selectedVerseId.match(/:(\d+)$/) ?? selectedVerseId.match(/(\d+)$/);
    if (!match) return null;
    const num = Number.parseInt(match[1], 10);
    return Number.isFinite(num) ? num : null;
  }, [selectedVerseId]);

  useEffect(() => {
    telemetry.init();
    return () => telemetry.destroy();
  }, []);

  useEffect(() => {
    telemetry.setContext({
      screen: activeTelemetryScreen,
      bookId: zoomedBookId ?? selectedBookId,
      chapter: zoomedBookId ? selectedChapter : null,
      verse: zoomedBookId ? parsedSelectedVerseNum : null,
      sourceId: activeManuscriptId,
    });
  }, [
    activeManuscriptId,
    activeTelemetryScreen,
    parsedSelectedVerseNum,
    selectedBookId,
    selectedChapter,
    zoomedBookId,
  ]);

  useEffect(() => {
    if (!activeManuscriptId) return;
    telemetry.trackCodexOpen(activeManuscriptId);
  }, [activeManuscriptId]);

  useEffect(() => {
    const activeBook = zoomedBookId ?? selectedBookId;
    if (!activeBook || !parsedSelectedVerseNum) return;
    telemetry.trackVerseOpen(activeBook, selectedChapter, parsedSelectedVerseNum);
  }, [parsedSelectedVerseNum, selectedBookId, selectedChapter, zoomedBookId]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) return;
    const timer = window.setTimeout(() => {
      telemetry.trackSearch(q);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (!showTranslationInfo) return;
    const onPointerDown = (e: MouseEvent) => {
      if (translationInfoRef.current && !translationInfoRef.current.contains(e.target as Node)) {
        setShowTranslationInfo(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowTranslationInfo(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showTranslationInfo]);

  useEffect(() => {
    if (!showMethodologyModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMethodologyModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showMethodologyModal]);

  useEffect(() => {
    if (!zoomedBookId || !pendingScrollToFlowRef.current) return;
    pendingScrollToFlowRef.current = false;
    const rafId = window.requestAnimationFrame(() => {
      flowSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [zoomedBookId]);

  const handleEnterBook = (bookId: string) => {
    const book = booksById[bookId];
    if (!book) return;
    telemetry.trackScrollOpen(bookId);
    setSelectedTradition(null);
    setActiveManuscriptId(null);
    setSelectedBookId(bookId);
    setZoomedBookId(bookId);
    const verses = versesByBookId[bookId] ?? [];
    if (verses.length > 0) {
      setSelectedChapter(verses[0].chapter);
      setSelectedVerseId(verses[0].id);
    } else {
      setSelectedChapter(1);
      setSelectedVerseId(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenBookFlow = (bookId: string) => {
    const book = booksById[bookId];
    if (!book) return;
    telemetry.trackScrollOpen(bookId);
    pendingScrollToFlowRef.current = true;
    setSelectedTradition(null);
    setActiveManuscriptId(null);
    setSelectedBookId(bookId);
    setZoomedBookId(bookId);
    const verses = versesByBookId[bookId] ?? [];
    if (verses.length > 0) {
      setSelectedChapter(verses[0].chapter);
      setSelectedVerseId(verses[0].id);
    } else {
      setSelectedChapter(1);
      setSelectedVerseId(null);
    }
  };

  const handleOpenBookInZoom = (bookId: string) => {
    const book = booksById[bookId];
    if (!book) return;
    telemetry.trackScrollOpen(bookId);
    setSelectedTradition(null);
    setActiveManuscriptId(null);
    setZoomedBookId(null);
    setSelectedBookId(bookId);
    setZoomInitialBookId(bookId);
    setZoomSessionKey((k) => k + 1);
    setViewMode('zoom');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSwitchView = (mode: ViewMode) => {
    setZoomedBookId(null);
    if (mode === 'zoom') {
      setZoomInitialBookId(null);
      setZoomSessionKey((k) => k + 1);
    }
    setViewMode(mode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const normalizeSearchText = (value: string): string =>
    value
      .replace(/ᵠ/g, 'q')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const filteredBooks = useMemo(() => {
    const q = normalizeSearchText(searchQuery.trim());
    const qCompact = q.replace(/[-\s]+/g, '');
    return dataset.books.filter((book) => {
      if (testamentFilter !== 'ALL' && book.testament !== testamentFilter) return false;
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
  }, [dataset.books, manuscriptsById, searchQuery, testamentFilter]);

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
    return dataset.manuscripts.filter((ms) => {
      if (traditionFilter !== 'ALL' && ms.tradition !== traditionFilter) return false;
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
  }, [booksById, dataset.manuscripts, searchQuery, testamentFilter, traditionFilter]);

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

  const showHeaderFilters = !zoomedBook && (viewMode === '3d' || viewMode === 'table' || viewMode === 'manuscripts');

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-group">
          <button
            type="button"
            className="brand-button"
            onClick={() => handleSwitchView('3d')}
            title="SOURCES Bible — Return to 3D Canon Atlas"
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
            <span className="brand-subtitle">Sources of the ESV Bible</span>
          </button>
        </div>

        <nav className="view-switcher" aria-label="Primary Views">
          <button
            type="button"
            className={`view-tab ${viewMode === 'narrative' && !zoomedBook ? 'is-active' : ''}`}
            onClick={() => handleSwitchView('narrative')}
          >
            <Sparkles size={14} />
            <span>How We Got the Bible</span>
          </button>
          <button
            type="button"
            className={`view-tab ${viewMode === '3d' && !zoomedBook ? 'is-active' : ''}`}
            onClick={() => handleSwitchView('3d')}
          >
            <Compass size={14} />
            <span>3D Canon Atlas</span>
          </button>
          <button
            type="button"
            className={`view-tab ${viewMode === 'zoom' && !zoomedBook ? 'is-active' : ''}`}
            onClick={() => handleSwitchView('zoom')}
          >
            <ZoomIn size={14} />
            <span>Zoom Explorer</span>
          </button>
          <button
            type="button"
            className={`view-tab ${viewMode === 'table' && !zoomedBook ? 'is-active' : ''}`}
            onClick={() => handleSwitchView('table')}
          >
            <Table2 size={14} />
            <span>66-Book Analysis</span>
          </button>
          <button
            type="button"
            className={`view-tab ${viewMode === 'manuscripts' && !zoomedBook ? 'is-active' : ''}`}
            onClick={() => handleSwitchView('manuscripts')}
          >
            <ScrollText size={14} />
            <span>Manuscripts</span>
          </button>
        </nav>

        <div className="header-controls">
          {showHeaderFilters && (
            <>
              <div className="search-field">
                <Search size={14} className="search-icon" />
                <input
                  type="search"
                  className="search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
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
            </>
          )}

          <div className="translation-selector-wrap" ref={translationInfoRef}>
            <div className="translation-pill-group" role="group" aria-label="Bible Translation">
              {availableTranslations.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`translation-pill-btn ${translationId === t.id ? 'is-active' : ''}`}
                  onClick={() => setTranslationId(t.id)}
                  title={`${t.name} — ${t.license}`}
                  aria-pressed={translationId === t.id}
                  data-testid={`translation-pill-${t.id}`}
                >
                  <span>{t.shortName}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className={`translation-info-btn ${showTranslationInfo ? 'is-open' : ''}`}
              onClick={() => setShowTranslationInfo((prev) => !prev)}
              aria-label="Bible translation info"
              aria-expanded={showTranslationInfo}
              title="Public-domain English Bible translations (BSB & WEB)"
            >
              <Info size={13} />
            </button>

            {showTranslationInfo && (
              <div className="translation-info-popover" role="note">
                <div className="translation-info-title">Public-Domain English Texts</div>
                <div>
                  Full chapter reading uses open public-domain translations (BSB &amp; WEB) paired
                  with ancient manuscript photographs and scholarly source analysis.
                </div>
                <div className="translation-info-list">
                  {availableTranslations.map((t) => (
                    <div key={t.id} className="translation-info-item">
                      <strong>{t.shortName}</strong>
                      <span className="translation-info-license">{t.license}</span>
                      <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>
                        {t.description}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            className="btn-archival btn-methodology"
            onClick={() => setShowMethodologyModal(true)}
          >
            <Info size={14} />
            <span>Sources &amp; Methodology</span>
          </button>
        </div>
      </header>

      <main className="app-main">
        {zoomedBook ? (
          <section className="book-detail-page" aria-label={`${zoomedBook.name} Source Analysis`}>
            <div className="book-detail-topbar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-archival"
                  onClick={() => setZoomedBookId(null)}
                >
                  <ArrowLeft size={15} />
                  <span>Back to {VIEW_LABELS[viewMode]}</span>
                </button>
                <button
                  type="button"
                  className="btn-archival"
                  onClick={() => handleOpenBookInZoom(zoomedBook.id)}
                >
                  <ZoomIn size={14} />
                  <span>Open in Zoom Explorer</span>
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {prevBook && (
                  <button
                    type="button"
                    className="btn-archival"
                    onClick={() => handleEnterBook(prevBook.id)}
                  >
                    <ArrowLeft size={14} />
                    <span>{prevBook.name}</span>
                  </button>
                )}
                {nextBook && (
                  <button
                    type="button"
                    className="btn-archival"
                    onClick={() => handleEnterBook(nextBook.id)}
                  >
                    <span>{nextBook.name}</span>
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </div>

            <div className="book-hero">
              <div>
                <div className="eyebrow">
                  Book {zoomedBook.order} of 66 ·{' '}
                  {zoomedBook.testament === 'OT' ? 'Old Testament' : 'New Testament'} ·{' '}
                  {zoomedBook.category}
                </div>
                <h2 className="book-title-display">{zoomedBook.name}</h2>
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

            {/* Breakdown & Languages Row */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                gap: 20,
              }}
            >
              <div className="archival-panel">
                <h3 className="panel-heading">ESV Translation Source Basis</h3>
                <p className="panel-subtitle">
                  Estimated share of textual witnesses underlying the ESV translation.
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
                            onClick={() => setSelectedTradition(item.tradition as ManuscriptTradition)}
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
                            onClick={() => setSelectedTradition(cov.tradition)}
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

            {/* Chapter Age Distribution Strip */}
            {zoomedBook.chapterOldestAges.length > 0 && (
              <div className="archival-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <h3 className="panel-heading">Oldest Witness Age by Chapter</h3>
                    <p className="panel-subtitle">
                      Click any chapter column to inspect its oldest extant manuscript and verses below.
                    </p>
                  </div>
                  <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    Selected: Ch. {selectedChapter}
                  </span>
                </div>
                <div className="chapter-strip">
                  {zoomedBook.chapterOldestAges.map((ch) => {
                    const maxAge = Math.max(zoomedBook.oldestSourceAgeYears, 2200);
                    const heightPct = Math.max(18, Math.round((ch.ageYears2026 / maxAge) * 100));
                    const isSelected = ch.chapter === selectedChapter;
                    return (
                      <button
                        key={ch.chapter}
                        type="button"
                        className="chapter-bar-btn"
                        onClick={() => setSelectedChapter(ch.chapter)}
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: getTraditionColor(ch.tradition),
                          outline: isSelected ? '2px solid var(--ink-primary)' : 'none',
                          outlineOffset: 1,
                        }}
                        title={`Ch. ${ch.chapter}: ${ch.oldestManuscriptSiglum} (${ch.dateDisplay}, ~${ch.ageYears2026} yrs)`}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4-Stage Flow Diagram */}
            <div className="archival-panel" id="book-flow-diagram" ref={flowSectionRef}>
              <div style={{ marginBottom: 16 }}>
                <h3 className="panel-heading">Transmission &amp; Translation Flow</h3>
                <p className="panel-subtitle">
                  From extant ancient scrolls and codices through critical editions and textual assumptions to the ESV.
                </p>
              </div>
              <BookFlowDiagram
                book={zoomedBook}
                manuscriptsById={manuscriptsById}
                onSelectManuscript={(id) => setActiveManuscriptId(id)}
              />
            </div>

            {/* Example Manuscript Plates */}
            <div className="archival-panel">
              <div style={{ marginBottom: 16 }}>
                <h3 className="panel-heading">Key Ancient Witnesses for {zoomedBook.name}</h3>
                <p className="panel-subtitle">
                  Click any manuscript card to inspect full provenance, script details, and digital archive links.
                </p>
              </div>
              <div className="manuscript-strip">
                {zoomedBook.manuscriptIds
                  .map((id) => manuscriptsById[id])
                  .filter(Boolean)
                  .map((ms) => (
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
                            {TRADITION_META[ms.tradition]?.shortLabel ?? ms.tradition}
                          </span>
                          <span className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>
                            {ms.dateDisplay}
                          </span>
                        </div>
                        <div className="font-serif" style={{ fontSize: '1.1rem', fontWeight: 600 }}>
                          {ms.name}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                          {ms.language}
                        </div>
                      </div>
                    </button>
                  ))}
              </div>
            </div>

            {/* Zoomed-in Verse Provenance Explorer */}
            <div className="archival-panel">
              <div style={{ marginBottom: 16 }}>
                <h3 className="panel-heading">Chapter &amp; Verse Provenance Explorer</h3>
                <p className="panel-subtitle">
                  Zoom into specific verses to trace original readings, textual assumptions, and translation choices.
                </p>
              </div>
              <VerseProvenanceView
                book={zoomedBook}
                verses={versesByBookId[zoomedBook.id] ?? []}
                manuscriptsById={manuscriptsById}
                selectedChapter={selectedChapter}
                onSelectChapter={(ch) => setSelectedChapter(ch)}
                selectedVerseId={selectedVerseId}
                onSelectVerse={(id) => setSelectedVerseId(id)}
                onOpenManuscript={(id) => setActiveManuscriptId(id)}
                onSelectTradition={(tradition) => setSelectedTradition(tradition)}
                translationId={translationId}
              />
            </div>
          </section>
        ) : viewMode === 'narrative' ? (
          <NarrativeHistoryView
            books={dataset.books}
            manuscripts={dataset.manuscripts}
            manuscriptsById={manuscriptsMap}
            onSelectManuscript={(id) => setActiveManuscriptId(id)}
            onSelectTradition={(tradition) => setSelectedTradition(tradition)}
            onExploreBook={handleOpenBookInZoom}
            onNavigateView={(view) => handleSwitchView(view)}
          />
        ) : viewMode === 'zoom' ? (
          <CanonZoomExplorer
            key={`zoom-${zoomSessionKey}`}
            books={dataset.books}
            manuscripts={dataset.manuscripts}
            manuscriptsById={manuscriptsMap}
            verseProvenances={dataset.verseProvenances}
            initialBookId={zoomInitialBookId}
            translationId={translationId}
            onChangeTranslation={setTranslationId}
            onSelectManuscript={(id) => setActiveManuscriptId(id)}
            onSelectTradition={(tradition) => setSelectedTradition(tradition)}
            onOpenBookFlow={handleOpenBookFlow}
          />
        ) : viewMode === '3d' ? (
          <section className="atlas-stage" aria-label="3D Canon Atlas">
            {showOrientationBanner && !selectedBook && (
              <div className="atlas-orientation-pill" role="region" aria-label="Newcomer Orientation">
                <button
                  type="button"
                  className="atlas-orientation-link"
                  onClick={() => handleSwitchView('narrative')}
                >
                  <Sparkles size={14} className="atlas-orientation-icon" />
                  <span>New to biblical history? Read How We Got the Bible →</span>
                </button>
                <button
                  type="button"
                  className="atlas-orientation-dismiss"
                  onClick={() => setShowOrientationBanner(false)}
                  aria-label="Dismiss orientation banner"
                  title="Dismiss"
                >
                  <X size={13} />
                </button>
              </div>
            )}

            <ContinuousBibleStage
              books={dataset.books}
              manuscripts={dataset.manuscripts}
              manuscriptsById={manuscriptsMap}
              verseProvenances={dataset.verseProvenances}
              selectedBookId={selectedBookId}
              selectedTradition={selectedTradition}
              searchQuery={searchQuery}
              testamentFilter={testamentFilter}
              translationId={translationId}
              onChangeTranslation={setTranslationId}
              onSelectBook={(id) => setSelectedBookId(id)}
              onSelectTradition={(tradition) => setSelectedTradition(tradition)}
              onSelectManuscript={(id) => setActiveManuscriptId(id)}
              onOpenBookFlow={handleOpenBookFlow}
            />

            <aside className="atlas-legend" aria-label="Manuscript Tradition Key">
              <div className="eyebrow">Manuscript Traditions</div>
              <div className="atlas-legend-grid">
                {LEGEND_TRADITIONS.map((tradition) => (
                  <button
                    key={tradition}
                    type="button"
                    className={`legend-item legend-item-btn ${selectedTradition === tradition ? 'is-active' : ''}`}
                    onClick={() => setSelectedTradition(tradition)}
                    title={`Open guide for ${TRADITION_META[tradition].label}`}
                  >
                    <span
                      className="legend-swatch"
                      style={{ backgroundColor: getTraditionColor(tradition) }}
                    />
                    <span>{TRADITION_META[tradition].shortLabel}</span>
                  </button>
                ))}
              </div>
            </aside>
          </section>
        ) : viewMode === 'table' ? (
          <section className="table-page" aria-label="66-Book Source Analysis Table">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div className="eyebrow">
                  Canonical Survey · {sortedTableBooks.length} of {dataset.books.length} Books
                </div>
                <h2 className="font-serif" style={{ margin: '4px 0 4px', fontSize: '2rem', fontWeight: 600 }}>
                  ESV Source Analysis by Book
                </h2>
                <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
                  Compare oldest extant witnesses, chapter-level mean and median source ages, original languages, and textual basis percentages.
                </p>
              </div>
              {!isUsingCompiledDataset && (
                <span className="siglum">Preview Seed ({dataset.books.length} books loaded)</span>
              )}
            </div>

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
                    <th style={{ minWidth: 165 }}>ESV Source Basis</th>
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
        ) : (
          <section className="table-page" aria-label="Ancient Manuscript Catalog">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
              <div>
                <div className="eyebrow">
                  Archival Plate Repository · {filteredManuscripts.length} Witnesses
                </div>
                <h2 className="font-serif" style={{ margin: '4px 0 4px', fontSize: '2rem', fontWeight: 600 }}>
                  Ancient Manuscript Catalog
                </h2>
                <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
                  Primary scrolls, papyri, uncials, and Masoretic codices behind the Old and New Testaments.
                </p>
              </div>

              <select
                className="select-archival"
                value={traditionFilter}
                onChange={(e) =>
                  setTraditionFilter(e.target.value as ManuscriptTradition | 'ALL')
                }
                aria-label="Filter by Manuscript Tradition"
              >
                <option value="ALL">All Traditions</option>
                <option value="pre_dss_hebrew">Pre-Qumran Hebrew</option>
                <option value="dead_sea_scrolls">Dead Sea Scrolls</option>
                <option value="masoretic">Masoretic Text</option>
                <option value="septuagint">Septuagint (LXX)</option>
                <option value="samaritan_pentateuch">Samaritan Pentateuch</option>
                <option value="ancient_versions">Ancient Versions</option>
                <option value="nt_papyri">NT Early Papyri</option>
                <option value="alexandrian_uncials">Great Uncials / Alexandrian</option>
                <option value="byzantine_western">Byzantine &amp; Western</option>
              </select>
            </div>

            {filteredManuscripts.length === 0 ? (
              <div className="archival-panel empty-state">
                No manuscripts match the current search and filter criteria.
              </div>
            ) : (
              <div className="manuscript-strip">
                {filteredManuscripts.map((ms) => (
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
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <TraditionGuideDrawer
        tradition={selectedTradition}
        manuscripts={dataset.manuscripts}
        books={dataset.books}
        onClose={() => setSelectedTradition(null)}
        onSelectManuscript={(id) => setActiveManuscriptId(id)}
        onSelectBook={(bookId) => handleOpenBookInZoom(bookId)}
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
                        <strong>Role in Codex &amp; Scroll:</strong> {effort.howWeBuildOnIt}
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

      <FeedbackComposer
        app="web"
        triggerPosition={viewMode === '3d' && !zoomedBook ? 'web-3d' : 'web-default'}
        context={{
          stage: zoomedBook ? 'book_detail' : viewMode,
          screen: activeTelemetryScreen,
          bookId: zoomedBookId ?? selectedBookId,
          bookName: (zoomedBook ?? selectedBook)?.name ?? null,
          chapter: zoomedBookId ? selectedChapter : null,
          verse: zoomedBookId ? parsedSelectedVerseNum : null,
          sourceId: activeManuscriptId,
          sourceName: activeManuscript?.name ?? null,
        }}
      />
    </div>
  );
}

export default App;
