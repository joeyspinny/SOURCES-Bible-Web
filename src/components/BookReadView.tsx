import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GitBranch,
  KeyRound,
  Link2,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import type {
  BookAnalysis,
  Manuscript,
  ManuscriptTradition,
  VerseProvenance,
} from '../types/bible';
import { getTraditionColor } from '../constants/traditions';
import {
  useAvailableTranslations,
  useBookText,
  useOriginalBookText,
  type BibleTranslationInfo,
} from '../hooks/useBibleText';
import { PRIMARY_PILL_IDS } from '../data/translationCatalog';
import { getStoredEsvApiKey, requestOpenEsvModal } from '../utils/esvApi';
import { getStoredApiBibleKey } from '../utils/apiBibleApi';
import {
  EXACT_FOLIO_HIGHLIGHTS,
  getExactFolioHighlightsForVerse,
} from '../data/scrollHighlights';
import {
  buildShareableDeepLinkUrl,
  copyTextToClipboard,
} from '../utils/deepLinks';
import { VerseScrollFlowInspector } from './VerseScrollFlowInspector';
import { VerseTranslationFlowPipeline } from './VerseTranslationFlowPipeline';
import '../styles/continuousStage.css';

export interface BookReadViewProps {
  book: BookAnalysis;
  manuscripts: Manuscript[];
  manuscriptsById: Record<string, Manuscript>;
  curatedVerses: VerseProvenance[];
  chapter: number;
  activeVerse: number | null;
  initialManuscriptId?: string | null;
  translationId: string;
  onChangeTranslation: (id: string) => void;
  onSelectChapter: (chapter: number) => void;
  onSelectVerse: (verse: number | null) => void;
  onActiveManuscriptChange?: (manuscriptId: string | null) => void;
  onSwitchToOverview: () => void;
  onBackToCanon: () => void;
  onSelectManuscript: (manuscriptId: string) => void;
  onSelectTradition: (tradition: ManuscriptTradition | null) => void;
  onXRayStrongs?: (strongsCode: string, wordLabel?: string) => void;
  onOpenByokModal?: () => void;
}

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

function groupTranslationsForSelect(
  translations: BibleTranslationInfo[],
): Array<{ label: string; items: BibleTranslationInfo[] }> {
  const order = [
    'Modern Open',
    'Literal & Critical',
    'Historical & Ancient Witness',
    'BYOK (Personal Key)',
  ];
  const groups = new Map<string, BibleTranslationInfo[]>();
  for (const cat of order) groups.set(cat, []);
  for (const t of translations) {
    const cat = t.category ?? 'Modern Open';
    const list = groups.get(cat) ?? [];
    list.push(t);
    groups.set(cat, list);
  }
  return Array.from(groups.entries())
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }));
}

export const BookReadView: React.FC<BookReadViewProps> = ({
  book,
  manuscripts,
  manuscriptsById,
  curatedVerses,
  chapter,
  activeVerse,
  initialManuscriptId = null,
  translationId,
  onChangeTranslation,
  onSelectChapter,
  onSelectVerse,
  onActiveManuscriptChange,
  onSwitchToOverview,
  onBackToCanon,
  onSelectManuscript,
  onSelectTradition,
  onXRayStrongs,
  onOpenByokModal,
}) => {
  const availableTranslations = useAvailableTranslations();
  const hasAnyByokKey = Boolean(getStoredEsvApiKey() || getStoredApiBibleKey());
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    setLinkCopied(false);
  }, [book.id, chapter, activeVerse]);

  const {
    chapters: bookChapters,
    subtitle: chapterSubtitle,
    dynamicAttribution,
    otOnlyUnavailable,
    missingByokProvider,
    loading: bookTextLoading,
    error: bookTextError,
  } = useBookText(book.id, translationId, chapter);

  const { chapters: originalChapters } = useOriginalBookText(
    activeVerse !== null ? book.id : null,
    chapter
  );

  const manuscriptsMap = useMemo(() => {
    const map = new Map<string, Manuscript>();
    for (const ms of manuscripts) map.set(ms.id, ms);
    return map;
  }, [manuscripts]);

  // Escape steps cleanly from Verse -> Chapter -> Overview (unless a modal/drawer is open)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }
      e.preventDefault();
      if (activeVerse !== null) {
        onSelectVerse(null);
      } else {
        onSwitchToOverview();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeVerse, onSelectVerse, onSwitchToOverview]);

  const bookExactHighlights = useMemo(() => {
    const chapters = new Set<number>();
    const spots: HighlightedSpotRef[] = [];
    const seenSpotKeys = new Set<string>();
    const prefix = `${book.id}:`;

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
          const ms = manuscriptsById[hl.manuscriptId];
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
  }, [book.id, manuscriptsById]);

  const chapterAssumptionSet = useMemo(() => {
    const set = new Set<number>();
    for (const vp of curatedVerses) {
      if (vp.hasTextualAssumption) {
        set.add(vp.chapter);
      }
    }
    return set;
  }, [curatedVerses]);

  const chapterOldestMap = useMemo(() => {
    const map = new Map<number, BookAnalysis['chapterOldestAges'][number]>();
    for (const item of book.chapterOldestAges) {
      map.set(item.chapter, item);
    }
    return map;
  }, [book.chapterOldestAges]);

  const activeChapterVerses = useMemo(() => {
    if (!bookChapters) return [];
    const chObj = bookChapters[String(chapter)];
    if (!chObj) return [];
    return Object.entries(chObj)
      .map(([vKey, text]) => ({
        verse: Number(vKey),
        text,
      }))
      .filter((entry) => Number.isFinite(entry.verse))
      .sort((a, b) => a.verse - b.verse);
  }, [bookChapters, chapter]);

  const primaryPills = useMemo(() => {
    const primarySet = new Set<string>(PRIMARY_PILL_IDS);
    return availableTranslations.filter((t) => primarySet.has(t.id));
  }, [availableTranslations]);

  const groupedSelectOptions = useMemo(
    () => groupTranslationsForSelect(availableTranslations),
    [availableTranslations],
  );

  const activeTranslationMeta = availableTranslations.find((t) => t.id === translationId);
  const translationLabel = activeTranslationMeta?.shortName ?? translationId.toUpperCase();
  const translationFullName = activeTranslationMeta?.name ?? translationLabel;
  const translationLicense = activeTranslationMeta?.license ?? 'Live API';
  const effectiveAttribution =
    dynamicAttribution ||
    activeTranslationMeta?.attributionText ||
    `${translationFullName} (${translationLicense})`;

  const currentChapterMeta = chapterOldestMap.get(chapter) ?? null;
  const dominantTradition = getDominantTradition(book);

  const currentVerseEntry = useMemo(() => {
    if (activeVerse === null) return null;
    return activeChapterVerses.find((v) => v.verse === activeVerse) ?? null;
  }, [activeChapterVerses, activeVerse]);

  const currentVerseText = currentVerseEntry?.text ?? null;

  const currentOriginalVerse = useMemo(() => {
    if (!originalChapters || activeVerse === null) return null;
    return originalChapters[String(chapter)]?.[String(activeVerse)] ?? null;
  }, [originalChapters, chapter, activeVerse]);

  const matchingCuratedProvenance = useMemo(() => {
    if (activeVerse === null) return null;
    return (
      curatedVerses.find(
        (vp) =>
          vp.chapter === chapter &&
          activeVerse >= vp.verse &&
          activeVerse <= (vp.verseEnd ?? vp.verse)
      ) ?? null
    );
  }, [curatedVerses, chapter, activeVerse]);

  const currentVerseIndex = useMemo(() => {
    if (activeVerse === null) return -1;
    return activeChapterVerses.findIndex((v) => v.verse === activeVerse);
  }, [activeChapterVerses, activeVerse]);

  const canGoPrevVerse = currentVerseIndex > 0;
  const canGoNextVerse =
    currentVerseIndex >= 0 && currentVerseIndex < activeChapterVerses.length - 1;

  const handleOpenVerse = (verseNum: number, targetChapter?: number) => {
    if (targetChapter && targetChapter !== chapter) {
      onSelectChapter(targetChapter);
    }
    onSelectVerse(verseNum);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTriggerByok = () => {
    if (onOpenByokModal) {
      onOpenByokModal();
    } else {
      requestOpenEsvModal();
    }
  };

  const renderTranslationControls = (testIdPrefix: string) => (
    <div className="cbs-version-group">
      <div className="cbs-version-pills" role="group" aria-label="Quick Bible Translations">
        {primaryPills.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`cbs-version-btn ${translationId === t.id ? 'is-active' : ''}`}
            onClick={() => onChangeTranslation(t.id)}
            title={`${t.name} · ${t.license}`}
            data-testid={`${testIdPrefix}-translation-${t.id}`}
          >
            <span>{t.shortName}</span>
          </button>
        ))}
      </div>

      <select
        className="cbs-translation-select"
        value={translationId}
        onChange={(e) => onChangeTranslation(e.target.value)}
        aria-label="All Live Translations"
        data-testid={`${testIdPrefix}-translation-select`}
      >
        {groupedSelectOptions.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.items.map((t) => (
              <option key={t.id} value={t.id}>
                {t.shortName} — {t.name.replace(/\s*\([^)]*\)$/, '')} ({t.license})
              </option>
            ))}
          </optgroup>
        ))}
      </select>

      <button
        type="button"
        className={`cbs-esv-indicator ${hasAnyByokKey ? 'is-connected' : ''}`}
        onClick={handleTriggerByok}
        title="Connect personal Crossway ESV or API.Bible Starter keys (NKJV, NLT, NASB, CSB)"
        data-testid={`${testIdPrefix}-byok-btn`}
      >
        <KeyRound size={12} aria-hidden="true" />
        <span>{hasAnyByokKey ? 'BYOK Connected' : 'BYOK Keys'}</span>
      </button>
    </div>
  );

  const renderAttributionFooter = () => (
    <footer className="cbs-translation-footer" data-testid="translation-attribution-footer">
      <span className="cbs-translation-footer-badge font-mono">
        {translationLabel} · {translationLicense}
      </span>
      <span className="cbs-translation-footer-text">{effectiveAttribution}</span>
      {activeTranslationMeta?.licenseUrl && (
        <a
          href={activeTranslationMeta.licenseUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="cbs-translation-footer-link"
        >
          <span>Source / License</span>
          <ExternalLink size={11} aria-hidden="true" />
        </a>
      )}
    </footer>
  );

  const handleCopyDeepLink = async () => {
    const shareUrl = buildShareableDeepLinkUrl({
      kind: 'book_read',
      bookId: book.id,
      chapter,
      verse: activeVerse,
      manuscriptId: activeVerse !== null ? initialManuscriptId : null,
    });
    await copyTextToClipboard(shareUrl);
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 2000);
  };

  if (activeVerse !== null) {
    return (
      <div className="cbs-reader-shell" data-testid="book-verse-view">
        <header className="cbs-verse-topbar">
          <div className="cbs-verse-topbar-left">
            <button
              type="button"
              className="btn-archival"
              onClick={() => {
                onSelectVerse(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              data-testid="verse-back-chapter-btn"
            >
              <ArrowLeft size={14} />
              <span>Back to Ch. {chapter}</span>
            </button>
            <button
              type="button"
              className="btn-archival"
              onClick={onSwitchToOverview}
              data-testid="verse-back-overview-btn"
            >
              <GitBranch size={14} />
              <span>Book Overview</span>
            </button>
            <div className="cbs-verse-ref-title">
              <span className="eyebrow">Verse &amp; Original Scroll Inspection</span>
              <h2 className="font-serif cbs-reader-title">
                {book.name} {chapter}:{activeVerse}
              </h2>
            </div>
          </div>

          <div className="cbs-verse-topbar-right">
            {renderTranslationControls('verse')}

            <button
              type="button"
              className={`btn-archival cbs-copy-link-btn ${linkCopied ? 'is-copied' : ''}`}
              onClick={handleCopyDeepLink}
              data-testid="verse-copy-link-btn"
              title={`Copy shareable link to ${book.name} ${chapter}:${activeVerse}`}
            >
              {linkCopied ? <Check size={13} aria-hidden="true" /> : <Link2 size={13} aria-hidden="true" />}
              <span>{linkCopied ? 'Link Copied!' : 'Copy Link'}</span>
            </button>

            <div className="cbs-ch-nav">
              <button
                type="button"
                className="btn-archival"
                disabled={!canGoPrevVerse}
                onClick={() => {
                  if (!canGoPrevVerse) return;
                  onSelectVerse(activeChapterVerses[currentVerseIndex - 1].verse);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <ChevronLeft size={14} />
                <span>Prev Verse</span>
              </button>
              <button
                type="button"
                className="btn-archival"
                disabled={!canGoNextVerse}
                onClick={() => {
                  if (!canGoNextVerse) return;
                  onSelectVerse(activeChapterVerses[currentVerseIndex + 1].verse);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <span>Next Verse</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </header>

        <div className="cbs-verse-inspector-wrap">
          <VerseScrollFlowInspector
            book={book}
            chapter={chapter}
            verse={activeVerse}
            englishText={currentVerseText}
            translationLabel={translationLabel}
            originalVerse={currentOriginalVerse}
            curatedProvenance={matchingCuratedProvenance}
            manuscripts={manuscripts}
            manuscriptsById={manuscriptsMap}
            initialManuscriptId={initialManuscriptId}
            onActiveManuscriptChange={onActiveManuscriptChange}
            onSelectManuscript={onSelectManuscript}
            onSelectTradition={onSelectTradition}
            onXRayStrongs={onXRayStrongs}
          />
        </div>

        <div className="cbs-verse-inspector-wrap">
          <VerseTranslationFlowPipeline
            book={book}
            chapter={chapter}
            verse={activeVerse}
            englishText={currentVerseText}
            translationLabel={translationLabel}
            curatedVerse={matchingCuratedProvenance}
            manuscriptsById={manuscriptsById}
            onOpenManuscript={onSelectManuscript}
          />
        </div>

        {renderAttributionFooter()}
      </div>
    );
  }

  return (
    <div className="cbs-reader-shell" data-testid="book-read-view">
      {/* Chapter READ Top Bar */}
      <header className="cbs-reader-topbar">
        <div className="cbs-reader-title-block">
          <div className="cbs-reader-eyebrow-row">
            <span
              className="legend-swatch"
              style={{ backgroundColor: getTraditionColor(dominantTradition) }}
            />
            <span className="eyebrow">
              Read · Book {book.order} ·{' '}
              {book.testament === 'OT' ? 'Old Testament' : 'New Testament'} · {book.category}
            </span>
            <span className="font-mono cbs-meta-chip">
              {book.chapterCount} chapters · {book.verseCount.toLocaleString()} verses
            </span>
          </div>
          <h2 className="font-serif cbs-reader-title">{book.name}</h2>
        </div>

        <div className="cbs-reader-actions">
          {renderTranslationControls('read')}

          <button
            type="button"
            className={`btn-archival cbs-copy-link-btn ${linkCopied ? 'is-copied' : ''}`}
            onClick={handleCopyDeepLink}
            data-testid="read-copy-link-btn"
            title={`Copy shareable link to ${book.name} Chapter ${chapter}`}
          >
            {linkCopied ? <Check size={13} aria-hidden="true" /> : <Link2 size={13} aria-hidden="true" />}
            <span>{linkCopied ? 'Link Copied!' : 'Copy Link'}</span>
          </button>

          <button
            type="button"
            className="btn-archival"
            onClick={onSwitchToOverview}
            data-testid="read-back-overview-btn"
          >
            <GitBranch size={14} />
            <span>Book Overview</span>
          </button>

          <button
            type="button"
            className="btn-archival"
            onClick={onBackToCanon}
            data-testid="read-back-canon-btn"
          >
            <ArrowLeft size={14} />
            <span>Canon</span>
          </button>
        </div>
      </header>

      {/* Chapter Selector Pills */}
      <div className="cbs-chapter-bar">
        <div className="cbs-chapter-bar-head">
          <span className="eyebrow">Chapters ({book.chapterCount})</span>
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
          {Array.from({ length: book.chapterCount }, (_, idx) => idx + 1).map((ch) => {
            const chMeta = chapterOldestMap.get(ch);
            const hasHighlight = bookExactHighlights.chapters.has(ch);
            const hasAssumption = chapterAssumptionSet.has(ch);
            const isSelected = ch === chapter;
            const compact = book.chapterCount > 32;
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
                onClick={() => onSelectChapter(ch)}
                title={tooltip}
              >
                <span>{compact ? ch : `Ch. ${ch}`}</span>
                {hasHighlight && (
                  <span className="cbs-pill-dot cbs-dot-scroll" aria-hidden="true" />
                )}
                {!hasHighlight && hasAssumption && (
                  <span className="cbs-pill-dot cbs-dot-note" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        {bookExactHighlights.spots.length > 0 && (
          <div className="cbs-spotlight-jump-strip">
            <span className="cbs-jump-label">
              <Sparkles size={12} />
              <span>Highlighted Scroll Letters in {book.name}:</span>
            </span>
            <div className="cbs-jump-pills">
              {bookExactHighlights.spots.slice(0, 6).map((spot) => (
                <button
                  key={`${spot.chapter}:${spot.verse}:${spot.siglum}`}
                  type="button"
                  className="cbs-jump-pill"
                  onClick={() => handleOpenVerse(spot.verse, spot.chapter)}
                  title={`Open ${book.name} ${spot.chapter}:${spot.verse} on ${spot.folioLabel}`}
                >
                  <strong>
                    Ch. {spot.chapter}:{spot.verse}
                  </strong>
                  <span className="font-mono cbs-jump-siglum">{spot.siglum}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Single-Column Full-Width Chapter Reader */}
      <article className="cbs-scripture-panel" aria-label={`${book.name} Chapter ${chapter} Text`}>
        <div className="cbs-scripture-head">
          <div>
            <div className="eyebrow">
              {translationFullName} · {translationLicense} · Live Session Stream
            </div>
            <h3 className="font-serif cbs-chapter-heading">
              {book.name} — Chapter {chapter}
            </h3>
            {currentChapterMeta && (
              <p className="cbs-chapter-meta-line">
                Oldest surviving witness for Ch. {chapter}:{' '}
                <strong>
                  {manuscriptsById[currentChapterMeta.oldestManuscriptId]?.name ??
                    currentChapterMeta.oldestManuscriptSiglum}
                </strong>{' '}
                (<span className="font-mono">{currentChapterMeta.oldestManuscriptSiglum}</span>),{' '}
                {currentChapterMeta.dateDisplay}, ~
                {Math.round(currentChapterMeta.ageYears2026).toLocaleString()} yrs
              </p>
            )}
          </div>

          <div className="cbs-ch-nav">
            <button
              type="button"
              className="btn-archival"
              disabled={chapter <= 1}
              onClick={() => onSelectChapter(Math.max(1, chapter - 1))}
            >
              <ChevronLeft size={14} />
              <span>Prev Ch.</span>
            </button>
            <button
              type="button"
              className="btn-archival"
              disabled={chapter >= book.chapterCount}
              onClick={() => onSelectChapter(Math.min(book.chapterCount, chapter + 1))}
            >
              <span>Next Ch.</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        {book.id === 'psalms' && activeTranslationMeta?.psalmNumberingNote && (
          <div className="cbs-psalm-numbering-note">
            <AlertCircle size={14} aria-hidden="true" />
            <span>{activeTranslationMeta.psalmNumberingNote}</span>
          </div>
        )}

        <p className="cbs-verse-hint">
          Click any verse below to inspect its original Hebrew/Greek script, ancient manuscript
          photos, and 4-stage translation flow.
        </p>

        {bookTextLoading ? (
          <div className="cbs-loading-state">
            Loading {book.name} Chapter {chapter} ({translationLabel}) live…
          </div>
        ) : otOnlyUnavailable ? (
          <div className="cbs-ot-notice" data-testid="lxx-ot-only-notice">
            <AlertCircle size={16} aria-hidden="true" />
            <div className="cbs-ot-notice-body">
              <strong>Old Testament Only ({translationLabel})</strong>
              <p>{bookTextError}</p>
            </div>
            <button
              type="button"
              className="btn-archival btn-archival-primary"
              onClick={() => onChangeTranslation('bsb')}
            >
              Switch to BSB
            </button>
          </div>
        ) : bookTextError ? (
          <div className="cbs-error-state cbs-error-card">
            <AlertCircle size={15} />
            <span>Unable to load chapter text: {bookTextError}</span>
            <div className="cbs-error-actions">
              {missingByokProvider && (
                <button
                  type="button"
                  className="btn-archival"
                  onClick={handleTriggerByok}
                >
                  Open BYOK Keys
                </button>
              )}
              {translationId !== 'bsb' && (
                <button
                  type="button"
                  className="btn-archival btn-archival-primary"
                  onClick={() => onChangeTranslation('bsb')}
                >
                  Switch to BSB
                </button>
              )}
            </div>
          </div>
        ) : activeChapterVerses.length === 0 ? (
          <div className="cbs-loading-state">
            No verses available for {book.name} Chapter {chapter}.
          </div>
        ) : (
          <div className="cbs-verses-list">
            {chapterSubtitle && (
              <div className="cbs-hebrew-subtitle font-serif">{chapterSubtitle}</div>
            )}
            {activeChapterVerses.map(({ verse, text }) => {
              const hasScrollLetters =
                getExactFolioHighlightsForVerse(book.id, chapter, verse).length > 0;
              const curated = curatedVerses.find(
                (vp) =>
                  vp.chapter === chapter &&
                  verse >= vp.verse &&
                  verse <= (vp.verseEnd ?? vp.verse)
              );
              const hasAssumption = Boolean(curated?.hasTextualAssumption);

              return (
                <button
                  key={verse}
                  type="button"
                  className={`cbs-verse-row ${hasScrollLetters ? 'has-scroll-letters' : ''}`}
                  onClick={() => handleOpenVerse(verse)}
                  data-testid={`read-verse-row-${verse}`}
                >
                  <span className="cbs-verse-num font-mono">{verse}</span>
                  <span className="cbs-verse-content">
                    <span className="cbs-verse-text font-serif cbs-verse-text-preline">{text}</span>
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

        {renderAttributionFooter()}
      </article>
    </div>
  );
};
