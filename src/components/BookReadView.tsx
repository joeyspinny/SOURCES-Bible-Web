import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GitBranch,
  Layers,
  Link2,
  ScrollText,
  Search,
  Share2,
  Sparkles,
} from 'lucide-react';
import type {
  BookAnalysis,
  Manuscript,
  ManuscriptTradition,
  VerseProvenance,
} from '../types/bible';
import type { SpixDatasetDescriptor } from '../types/spix';
import { SPIX_DATASETS, findSpixDatasetsForBook } from '../utils/spixStore';
import { getTraditionColor } from '../constants/traditions';
import {
  DEFAULT_TRANSLATIONS,
  useBibleManifest,
  useBookText,
  useOriginalBookText,
  type BibleTranslationInfo,
} from '../hooks/useBibleText';
import {
  primaryPillIdsForLang,
  normalizeTranslationId,
} from '../data/translationCatalog';
import { ESV_ORG_URL } from '../utils/esvApi';
import {
  EXACT_FOLIO_HIGHLIGHTS,
  getExactFolioHighlightsForVerse,
} from '../data/scrollHighlights';
import {
  VerseScrollFlowInspector,
  type VerseInspectSnapshot,
} from './VerseScrollFlowInspector';
import type { CrossRefOrigin } from './CloudOfWitnessesPanel';
import type { ParsedScriptureRef } from '../utils/commentaryRefs';
import { VerseTranslationFlowPipeline } from './VerseTranslationFlowPipeline';
import {
  buildDeepLinkUrl,
  copyTextToClipboard,
  type VerseInspectorTab,
} from '../utils/deepLink';
import type { PixelWordQuery } from '../hooks/usePixelLookup';
import type { VerseShareCardPayload } from '../utils/shareCardGenerator';
import '../styles/continuousStage.css';
import { useLanguage } from '../i18n';
import { useLocalizedTranslationCatalog } from '../i18n/localizedData';

export interface XRayMatchContext {
  label: string;
  currentIndex: number;
  totalCount: number;
  wordMatchStatus?: 'resolving' | 'matched' | 'not_in_original';
  onPrev: () => void;
  onNext: () => void;
  onBackToShelf: () => void;
}

export interface BookReadViewProps {
  book: BookAnalysis;
  manuscripts: Manuscript[];
  manuscriptsById: Record<string, Manuscript>;
  curatedVerses: VerseProvenance[];
  chapter: number;
  activeVerse: number | null;
  activeInspectorTab?: VerseInspectorTab;
  translationId: string;
  initialWordParam?: string | null;
  initialWordIndex?: number | null;
  initialWordQuery?: PixelWordQuery | null;
  wordTargetNonce?: number;
  isResolvingWordTarget?: boolean;
  initialWitnessId?: string | null;
  initialManuscript?: string | null;
  autoHighlightReview?: boolean;
  targetCommentatorId?: string | null;
  crossRefOrigin?: CrossRefOrigin | null;
  crossRefDepth?: number;
  xrayMatchContext?: XRayMatchContext | null;
  spixDatasets?: SpixDatasetDescriptor[];
  onOpenSpixDrawer?: (datasetId: string, chapter?: number, verse?: number) => void;
  onVerseInspectChange?: (wordParam: string | null, witnessId: string | null) => void;
  onChangeInspectorTab?: (tab: VerseInspectorTab) => void;
  onOpenShareCard?: (payload: VerseShareCardPayload) => void;
  onChangeTranslation: (id: string) => void;
  onSelectChapter: (chapter: number) => void;
  onSelectVerse: (verse: number | null, tabOverride?: VerseInspectorTab) => void;
  onSwitchToOverview: () => void;
  onBackToCanon: () => void;
  onSelectManuscript: (manuscriptId: string) => void;
  onSelectTradition: (tradition: ManuscriptTradition | null) => void;
  onXRayStrongs?: (strongsCode: string, wordLabel?: string) => void;
  onNavigateToCrossRef?: (ref: ParsedScriptureRef, fromCommentatorId: string) => void;
  onReturnFromCrossRef?: () => void;
  onBeforeFirstFix?: (proceed: () => void) => void;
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

function groupMoreTranslations(
  translations: BibleTranslationInfo[],
  lang: 'en' | 'es',
  tr: (key: string) => string,
): Array<{ label: string; items: BibleTranslationInfo[] }> {
  const order =
    lang === 'es'
      ? ['Primary', 'Modern & Literal', 'Historical & Ancient Witness', 'Español']
      : ['Español', 'Modern & Literal', 'Historical & Ancient Witness'];
  const labelKeyByCat: Record<string, string> = {
    Primary: 'bible.group.primary',
    'Modern & Literal': 'bible.group.modern',
    'Historical & Ancient Witness': 'bible.group.historical',
    Español: 'bible.group.spanish',
  };
  const groups = new Map<string, BibleTranslationInfo[]>();
  for (const cat of order) groups.set(cat, []);
  for (const t of translations) {
    const cat = t.category ?? 'Modern & Literal';
    const list = groups.get(cat) ?? [];
    list.push(t);
    groups.set(cat, list);
  }
  return Array.from(groups.entries())
    .filter(([, items]) => items.length > 0)
    .map(([cat, items]) => ({
      label: labelKeyByCat[cat] ? tr(labelKeyByCat[cat]) : cat,
      items,
    }));
}

export const BookReadView: React.FC<BookReadViewProps> = ({
  book,
  manuscripts,
  manuscriptsById,
  curatedVerses,
  chapter,
  activeVerse,
  activeInspectorTab = 'scroll',
  translationId,
  initialWordParam,
  initialWordIndex = null,
  initialWordQuery,
  wordTargetNonce,
  isResolvingWordTarget,
  initialWitnessId,
  initialManuscript = null,
  autoHighlightReview = false,
  targetCommentatorId = null,
  crossRefOrigin = null,
  crossRefDepth = 0,
  xrayMatchContext = null,
  spixDatasets,
  onOpenSpixDrawer,
  onVerseInspectChange,
  onChangeInspectorTab,
  onOpenShareCard,
  onChangeTranslation,
  onSelectChapter,
  onSelectVerse,
  onSwitchToOverview,
  onBackToCanon,
  onSelectManuscript,
  onSelectTradition,
  onXRayStrongs,
  onNavigateToCrossRef,
  onReturnFromCrossRef,
  onBeforeFirstFix,
}) => {
  const { t: tr, lang } = useLanguage();
  const { manifest } = useBibleManifest();
  const localizedCatalog = useLocalizedTranslationCatalog();
  const availableTranslations = useMemo(() => {
    const raw = manifest?.translations ?? DEFAULT_TRANSLATIONS;
    if (lang !== 'es') return raw;
    const byId = new Map(localizedCatalog.map((entry) => [entry.id, entry]));
    return raw.map((t) => {
      const es = byId.get(t.id);
      if (!es) return t;
      return {
        ...t,
        name: es.name || t.name,
        license: es.license || t.license,
        description: es.description || t.description,
        attributionText: es.attributionText || t.attributionText,
        psalmNumberingNote: es.psalmNumberingNote ?? t.psalmNumberingNote,
      };
    });
  }, [manifest?.translations, lang, localizedCatalog]);
  const requestedTranslationId = normalizeTranslationId(translationId);
  const [latestSnapshot, setLatestSnapshot] = useState<VerseInspectSnapshot | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const activeSpixDatasets = spixDatasets && spixDatasets.length > 0 ? spixDatasets : SPIX_DATASETS;
  const bookSpixDatasets = useMemo(
    () => findSpixDatasetsForBook(book.id, activeSpixDatasets),
    [book.id, activeSpixDatasets],
  );

  const handleInspectStateChange = useCallback(
    (snapshot: VerseInspectSnapshot) => {
      setLatestSnapshot(snapshot);
      onVerseInspectChange?.(snapshot.wordParam, snapshot.witnessId);
    },
    [onVerseInspectChange],
  );

  const {
    chapters: bookChapters,
    effectiveTranslationId,
    subtitle: chapterSubtitle,
    dynamicAttribution,
    partialNotice,
    fallbackNotice,
    otOnlyUnavailable,
    loading: bookTextLoading,
    error: bookTextError,
    reload: reloadBookText,
  } = useBookText(book.id, requestedTranslationId, chapter);

  const activeTranslationId = normalizeTranslationId(effectiveTranslationId || requestedTranslationId);

  const { chapters: originalChapters } = useOriginalBookText(
    activeVerse !== null ? book.id : null,
    chapter
  );

  const manuscriptsMap = useMemo(() => {
    const map = new Map<string, Manuscript>();
    for (const ms of manuscripts) map.set(ms.id, ms);
    return map;
  }, [manuscripts]);

  // Escape steps cleanly from Cross-Ref -> Verse -> Chapter -> Overview (unless a modal/drawer is open)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }
      e.preventDefault();
      if (
        activeVerse !== null &&
        activeInspectorTab === 'witnesses' &&
        crossRefOrigin &&
        onReturnFromCrossRef
      ) {
        onReturnFromCrossRef();
      } else if (activeVerse !== null) {
        onSelectVerse(null);
      } else {
        onSwitchToOverview();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeInspectorTab,
    activeVerse,
    crossRefOrigin,
    onReturnFromCrossRef,
    onSelectVerse,
    onSwitchToOverview,
  ]);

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

  const activePrimaryIds = useMemo(() => primaryPillIdsForLang(lang), [lang]);

  const primaryPills = useMemo(() => {
    const map = new Map(availableTranslations.map((t) => [t.id, t]));
    return activePrimaryIds.map((id) => map.get(id)).filter(
      (t): t is BibleTranslationInfo => Boolean(t),
    );
  }, [availableTranslations, activePrimaryIds]);

  const moreTranslations = useMemo(() => {
    const primarySet = new Set<string>(activePrimaryIds);
    return availableTranslations.filter((t) => !primarySet.has(t.id));
  }, [availableTranslations, activePrimaryIds]);

  const groupedMoreOptions = useMemo(
    () => groupMoreTranslations(moreTranslations, lang, tr),
    [moreTranslations, lang, tr],
  );

  const isMoreActive = moreTranslations.some((t) => t.id === activeTranslationId);

  const activeTranslationMeta = availableTranslations.find((t) => t.id === activeTranslationId);
  const translationLabel = activeTranslationMeta?.shortName ?? activeTranslationId.toUpperCase();
  const translationFullName = activeTranslationMeta?.name ?? translationLabel;
  const translationLicense = activeTranslationMeta?.license ?? 'Public Domain';
  const effectiveAttribution =
    dynamicAttribution ||
    activeTranslationMeta?.attributionText ||
    `${translationFullName} · ${translationLicense}`;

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

  const handleOpenVerse = (
    verseNum: number,
    targetChapter?: number,
    tabOverride: VerseInspectorTab = 'scroll',
  ) => {
    if (targetChapter && targetChapter !== chapter) {
      onSelectChapter(targetChapter);
    }
    onSelectVerse(verseNum, tabOverride);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderFallbackNoticePill = () => {
    if (!fallbackNotice) return null;
    return (
      <div
        className="cbs-psalm-numbering-note"
        role="status"
        data-testid="esv-fallback-notice"
      >
        <AlertCircle size={13} />
        <span>{fallbackNotice}</span>
        <button
          type="button"
          className="vsf-inline-text-btn"
          style={{ marginLeft: 'auto' }}
          onClick={reloadBookText}
        >
          {tr('bookread.retryEsv')}
        </button>
      </div>
    );
  };

  const renderTranslationPills = (prefix: 'read' | 'verse', slim = false) => (
    <div
      className={`cbs-version-pills ${slim ? 'is-slim' : ''}`}
      role="group"
      aria-label={tr('bible.pickerAria')}
    >
      {primaryPills.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`cbs-version-btn ${activeTranslationId === t.id ? 'is-active' : ''}`}
          onClick={() => onChangeTranslation(t.id)}
          title={t.name}
          data-testid={`${prefix}-translation-${t.id}`}
        >
          <span>{t.shortName}</span>
        </button>
      ))}
      <select
        className={`cbs-version-more-select ${isMoreActive ? 'is-active' : ''}`}
        value={isMoreActive ? activeTranslationId : ''}
        onChange={(e) => {
          if (e.target.value) onChangeTranslation(e.target.value);
        }}
        aria-label={tr('bible.moreAria')}
        data-testid={`${prefix}-translation-more`}
      >
        <option value="" disabled>
          {tr('bible.more')}
        </option>
        {groupedMoreOptions.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.items.map((t) => (
              <option key={t.id} value={t.id}>
                {t.shortName} — {t.name.replace(/\s*\([^)]*\)$/, '')}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );

  const renderTranslationFooter = () => {
    const isEsv = activeTranslationId === 'esv';
    const linkHref = isEsv ? ESV_ORG_URL : activeTranslationMeta?.licenseUrl;
    const linkLabel = isEsv ? 'www.esv.org' : tr('bookread.sourceLicense');
    return (
      <footer className="cbs-translation-footer" data-testid="translation-attribution-footer">
        <span className="cbs-translation-footer-badge font-mono">
          {translationLabel} · {translationLicense}
        </span>
        <span className="cbs-translation-footer-text">{effectiveAttribution}</span>
        {linkHref && (
          <a
            href={linkHref}
            target="_blank"
            rel="noopener noreferrer"
            className="cbs-translation-footer-link"
          >
            <span>{linkLabel}</span>
            <ExternalLink size={11} aria-hidden="true" />
          </a>
        )}
      </footer>
    );
  };

  if (activeVerse !== null) {
    const handleCopyVerseDeepLink = async () => {
      const url =
        activeInspectorTab === 'witnesses'
          ? buildDeepLinkUrl({
              book: book.id,
              ch: chapter,
              v: activeVerse,
              tab: 'witnesses',
              commentator: targetCommentatorId,
              t: activeTranslationId,
            })
          : latestSnapshot?.sharePayload.shareUrl ||
            buildDeepLinkUrl({
              book: book.id,
              ch: chapter,
              v: activeVerse,
              tab: activeInspectorTab,
              t: activeTranslationId,
            });
      const ok = await copyTextToClipboard(url);
      if (ok) {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2100);
      }
    };

    return (
      <div className="cbs-reader-shell is-verse-compact" data-testid="book-verse-view">
        <header className="cbs-verse-slim-nav" data-testid="verse-slim-topbar">
          <div className="cbs-verse-slim-left">
            <button
              type="button"
              className="cbs-slim-btn"
              onClick={() => {
                onSelectVerse(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              data-testid="verse-back-chapter-btn"
              title={tr('bookread.backToChapter', { book: book.name, chapter })}
            >
              <ArrowLeft size={13} />
              <span>{tr('bookread.chShort', { chapter })}</span>
            </button>
            <button
              type="button"
              className="cbs-slim-btn"
              onClick={onSwitchToOverview}
              data-testid="verse-back-overview-btn"
              title={tr('bookread.bookOverviewTitle', { book: book.name })}
            >
              <GitBranch size={13} />
              <span>{tr('bookread.overview')}</span>
            </button>

            <span className="cbs-slim-divider" aria-hidden="true" />

            <h2 className="font-serif cbs-verse-slim-ref">
              {book.name} {chapter}:{activeVerse}
            </h2>

            <div className="cbs-slim-steppers" role="group" aria-label={tr('bookread.prevNextVerse')}>
              <button
                type="button"
                className="cbs-slim-icon-btn"
                disabled={!canGoPrevVerse}
                onClick={() => {
                  if (!canGoPrevVerse) return;
                  onSelectVerse(activeChapterVerses[currentVerseIndex - 1].verse);
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
                aria-label={tr('bookread.prevVerse')}
                title={tr('bookread.prevVerse')}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                className="cbs-slim-icon-btn"
                disabled={!canGoNextVerse}
                onClick={() => {
                  if (!canGoNextVerse) return;
                  onSelectVerse(activeChapterVerses[currentVerseIndex + 1].verse);
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
                aria-label={tr('bookread.nextVerse')}
                title={tr('bookread.nextVerse')}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <div className="cbs-verse-slim-right">
            {renderTranslationPills('verse', true)}

            <button
              type="button"
              className="cbs-slim-btn"
              onClick={handleCopyVerseDeepLink}
              data-testid="verse-copy-link-btn"
              title={
                activeInspectorTab === 'witnesses'
                  ? tr('bookread.copyLinkWitnesses')
                  : tr('bookread.copyLinkExact')
              }
            >
              {copiedLink ? <Check size={13} /> : <Link2 size={13} />}
              <span>{copiedLink ? tr('bookread.copied') : tr('bookread.copyLink')}</span>
            </button>

            {activeInspectorTab !== 'witnesses' && onOpenShareCard && latestSnapshot && (
              <button
                type="button"
                className="cbs-slim-btn is-accent"
                onClick={() => onOpenShareCard(latestSnapshot.sharePayload)}
                data-testid="verse-share-card-btn"
                title={tr('bookread.shareCardTitle')}
              >
                <Share2 size={13} />
                <span>{tr('bookread.shareCard')}</span>
              </button>
            )}
          </div>
        </header>

        {xrayMatchContext && xrayMatchContext.totalCount > 0 && (
          <>
            <div className="cbs-xray-match-bar" data-testid="xray-match-nav-pill" role="region" aria-label={tr('bookread.xrayNav')}>
              <span className="cbs-xray-match-status">
                <Search size={12} />
                <strong>
                  {tr('bookread.xrayMatch', { current: xrayMatchContext.currentIndex + 1, total: xrayMatchContext.totalCount })}
                </strong>
                <span className="cbs-xray-match-query">({xrayMatchContext.label})</span>
              </span>
              <span className="cbs-xray-match-sep" aria-hidden="true">·</span>
              <div className="cbs-xray-match-controls">
                <button
                  type="button"
                  className="cbs-xray-match-btn"
                  disabled={xrayMatchContext.totalCount <= 1}
                  onClick={xrayMatchContext.onPrev}
                  data-testid="xray-match-prev-btn"
                >
                  {tr('bookread.prev')}
                </button>
                <button
                  type="button"
                  className="cbs-xray-match-btn"
                  disabled={xrayMatchContext.totalCount <= 1}
                  onClick={xrayMatchContext.onNext}
                  data-testid="xray-match-next-btn"
                >
                  {tr('bookread.next')}
                </button>
              </div>
              <span className="cbs-xray-match-sep" aria-hidden="true">·</span>
              <button
                type="button"
                className="cbs-xray-match-back"
                onClick={xrayMatchContext.onBackToShelf}
                data-testid="xray-back-to-shelf-btn"
              >
                {tr('bookread.backToShelf')}
              </button>
            </div>
            {xrayMatchContext.wordMatchStatus === 'not_in_original' && (
              <div className="cbs-xray-unmatched-note" role="note" data-testid="xray-unmatched-note">
                <AlertCircle size={13} />
                <span>
                  <strong>{xrayMatchContext.label}</strong>{' '}
                  {tr('bookread.notInOriginal', {
                    lang: book.testament === 'OT' ? tr('bookread.hebrew') : tr('bookread.greek'),
                    ref: `${book.name} ${chapter}:${activeVerse}`,
                  })}
                </span>
                {translationId !== 'bsb' && translationLabel !== 'BSB' && (
                  <button
                    type="button"
                    className="cbs-xray-match-btn"
                    onClick={() => onChangeTranslation('bsb')}
                    data-testid="xray-switch-bsb-btn"
                  >
                    {tr('bookread.viewInBsb')}
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {renderFallbackNoticePill()}

        {partialNotice && (
          <div className="cbs-psalm-numbering-note" role="note">
            <Sparkles size={13} />
            <span>{partialNotice}</span>
          </div>
        )}

        {bookTextError && !currentVerseText && (
          <div className="cbs-ot-notice" role="status">
            <div className="cbs-ot-notice-body">
              <strong>{tr('bookread.textNotice', { label: translationLabel })}</strong>
              <p>{bookTextError}</p>
            </div>
            <div className="cbs-error-actions">
              {!otOnlyUnavailable && (
                <button type="button" className="btn-archival" onClick={reloadBookText}>
                  {tr('bookread.retry')}
                </button>
              )}
              <button
                type="button"
                className="btn-archival btn-archival-primary"
                onClick={() => onChangeTranslation('bsb')}
              >
                {tr('bookread.switchBsb')}
              </button>
            </div>
          </div>
        )}

        <div className="cbs-verse-inspector-wrap is-compact">
          <VerseScrollFlowInspector
            book={book}
            chapter={chapter}
            verse={activeVerse}
            englishText={currentVerseText}
            translationLabel={translationLabel}
            translationId={activeTranslationId}
            activeTab={activeInspectorTab}
            onChangeTab={onChangeInspectorTab}
            originalVerse={currentOriginalVerse}
            curatedProvenance={matchingCuratedProvenance}
            manuscripts={manuscripts}
            manuscriptsById={manuscriptsMap}
            initialWordParam={initialWordParam}
            initialWordIndex={initialWordIndex}
            initialWordQuery={initialWordQuery}
            wordTargetNonce={wordTargetNonce}
            isResolvingWordTarget={isResolvingWordTarget}
            initialWitnessId={initialWitnessId ?? initialManuscript}
            initialManuscript={initialManuscript}
            autoHighlightReview={autoHighlightReview}
            targetCommentatorId={targetCommentatorId}
            crossRefOrigin={crossRefOrigin}
            crossRefDepth={crossRefDepth}
            spixDatasets={activeSpixDatasets}
            onOpenSpixDrawer={onOpenSpixDrawer}
            onInspectStateChange={handleInspectStateChange}
            onSelectManuscript={onSelectManuscript}
            onSelectTradition={onSelectTradition}
            onXRayStrongs={onXRayStrongs}
            onNavigateToCrossRef={onNavigateToCrossRef}
            onReturnFromCrossRef={onReturnFromCrossRef}
            onBeforeFirstFix={onBeforeFirstFix}
          />
        </div>

        {activeInspectorTab !== 'witnesses' && (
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
        )}

        {renderTranslationFooter()}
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
              {tr('bookread.eyebrow', { order: book.order })}{' '}
              {book.testament === 'OT' ? tr('bookread.ot') : tr('bookread.nt')} · {book.category}
            </span>
            <span className="font-mono cbs-meta-chip">
              {tr('bookread.counts', { chapters: book.chapterCount, verses: book.verseCount.toLocaleString() })}
            </span>
          </div>
          <h2 className="font-serif cbs-reader-title">{book.name}</h2>
        </div>

        <div className="cbs-reader-actions">
          {/* Bible Version Switcher: ESV | BSB | WEB | YLT | More ▾ */}
          <div className="cbs-version-group">
            {renderTranslationPills('read')}
          </div>

          <button
            type="button"
            className="btn-archival"
            onClick={onSwitchToOverview}
            data-testid="read-back-overview-btn"
          >
            <GitBranch size={14} />
            <span>{tr('bookread.bookOverview')}</span>
          </button>

          <button
            type="button"
            className="btn-archival"
            onClick={onBackToCanon}
            data-testid="read-back-canon-btn"
          >
            <ArrowLeft size={14} />
            <span>{tr('bookread.canon')}</span>
          </button>
        </div>
      </header>

      {/* Chapter Selector Pills */}
      <div className="cbs-chapter-bar">
        <div className="cbs-chapter-bar-head">
          <span className="eyebrow">{tr('bookread.chapters', { count: book.chapterCount })}</span>
          <span className="cbs-chapter-legend">
            <span className="cbs-dot-key">
              <span className="cbs-dot cbs-dot-scroll" /> {tr('bookread.scrollLettersMatch')}
            </span>
            <span className="cbs-dot-key">
              <span className="cbs-dot cbs-dot-note" /> {tr('bookread.textualNote')}
            </span>
          </span>
        </div>
        <div className="cbs-chapter-pills" role="tablist" aria-label={tr('bookread.selectChapter')}>
          {Array.from({ length: book.chapterCount }, (_, idx) => idx + 1).map((ch) => {
            const chMeta = chapterOldestMap.get(ch);
            const hasHighlight = bookExactHighlights.chapters.has(ch);
            const hasAssumption = chapterAssumptionSet.has(ch);
            const isSelected = ch === chapter;
            const compact = book.chapterCount > 32;
            const tooltip = chMeta
              ? tr('bookread.chTooltip', { ch, siglum: chMeta.oldestManuscriptSiglum, date: chMeta.dateDisplay, years: Math.round(chMeta.ageYears2026).toLocaleString() })
              : tr('bookread.chapterN', { chapter: ch });
            return (
              <button
                key={ch}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-testid={`cbs-chapter-pill-${ch}`}
                className={`cbs-chapter-pill ${isSelected ? 'is-active' : ''} ${
                  hasHighlight ? 'has-scroll' : ''
                }`}
                onClick={() => onSelectChapter(ch)}
                title={tooltip}
              >
                <span>{compact ? ch : tr('bookread.chShort', { chapter: ch })}</span>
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

        {(bookExactHighlights.spots.length > 0 || (bookSpixDatasets.length > 0 && onOpenSpixDrawer)) && (
          <div className="cbs-spotlight-jump-strip">
            <span className="cbs-jump-label">
              <Sparkles size={12} />
              <span>
                {bookExactHighlights.spots.length > 0
                  ? tr('bookread.highlightedIn', { book: book.name })
                  : tr('bookread.foliosIn', { book: book.name })}
              </span>
            </span>
            <div className="cbs-jump-pills">
              {bookExactHighlights.spots.slice(0, 6).map((spot) => (
                <button
                  key={`${spot.chapter}:${spot.verse}:${spot.siglum}`}
                  type="button"
                  className="cbs-jump-pill"
                  data-testid={`cbs-jump-pill-${spot.chapter}-${spot.verse}`}
                  onClick={() => handleOpenVerse(spot.verse, spot.chapter)}
                  title={tr('bookread.openSpot', { ref: `${book.name} ${spot.chapter}:${spot.verse}`, folio: spot.folioLabel })}
                >
                  <strong>
                    {tr('bookread.chShort', { chapter: `${spot.chapter}:${spot.verse}` })}
                  </strong>
                  <span className="font-mono cbs-jump-siglum">{spot.siglum}</span>
                </button>
              ))}
              {bookSpixDatasets.length > 0 && onOpenSpixDrawer && (
                <button
                  type="button"
                  className="cbs-jump-pill"
                  data-testid="cbs-open-spix-drawer-btn"
                  onClick={() => onOpenSpixDrawer(bookSpixDatasets[0].id, chapter)}
                  title={tr('bookread.openSpix', { witness: bookSpixDatasets[0].witnessLabel })}
                >
                  <Layers size={11} />
                  <strong>{tr('bookread.wordInkFolios')}</strong>
                  <span className="font-mono cbs-jump-siglum">Scripture Pixels</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Single-Column Full-Width Chapter Reader */}
      <article className="cbs-scripture-panel" aria-label={tr('bookread.chapterText', { book: book.name, chapter })}>
        <div className="cbs-scripture-head">
          <div>
            <div className="eyebrow">
              {translationFullName} · {translationLicense}
            </div>
            <h3 className="font-serif cbs-chapter-heading">
              {tr('bookread.chapterHeading', { book: book.name, chapter })}
            </h3>
            {currentChapterMeta && (
              <p className="cbs-chapter-meta-line">
                {tr('bookread.oldestWitness', { chapter })}{' '}
                <strong>
                  {manuscriptsById[currentChapterMeta.oldestManuscriptId]?.name ??
                    currentChapterMeta.oldestManuscriptSiglum}
                </strong>{' '}
                (<span className="font-mono">{currentChapterMeta.oldestManuscriptSiglum}</span>),{' '}
                {currentChapterMeta.dateDisplay}, ~
                {tr('bookread.yrs', { years: Math.round(currentChapterMeta.ageYears2026).toLocaleString() })}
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
              <span>{tr('bookread.prevCh')}</span>
            </button>
            <button
              type="button"
              className="btn-archival"
              disabled={chapter >= book.chapterCount}
              onClick={() => onSelectChapter(Math.min(book.chapterCount, chapter + 1))}
            >
              <span>{tr('bookread.nextCh')}</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        {renderFallbackNoticePill()}

        {book.id === 'psalms' && activeTranslationMeta?.psalmNumberingNote && (
          <div className="cbs-psalm-numbering-note" role="note">
            <AlertCircle size={14} />
            <span>{activeTranslationMeta.psalmNumberingNote}</span>
          </div>
        )}

        {partialNotice && (
          <div className="cbs-psalm-numbering-note" role="note">
            <Sparkles size={14} />
            <span>{partialNotice}</span>
          </div>
        )}

        <p className="cbs-verse-hint">
          {tr('bookread.verseHint')}
        </p>

        {bookTextLoading ? (
          <div className="cbs-loading-state">
            {tr('bookread.loading', { book: book.name, chapter, label: translationLabel })}
          </div>
        ) : otOnlyUnavailable ? (
          <div className="cbs-ot-notice" role="status">
            <div className="cbs-ot-notice-body">
              <strong>{tr('bookread.otOnly', { label: translationLabel })}</strong>
              <p>{bookTextError}</p>
            </div>
            <button
              type="button"
              className="btn-archival btn-archival-primary"
              onClick={() => onChangeTranslation('esv')}
            >
              {tr('bookread.switchEsv')}
            </button>
          </div>
        ) : bookTextError ? (
          <div className="cbs-error-state cbs-error-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={15} />
              <span>{tr('bookread.unableToLoad', { label: translationLabel, error: bookTextError })}</span>
            </div>
            <div className="cbs-error-actions">
              <button type="button" className="btn-archival" onClick={reloadBookText}>
                {tr('bookread.retry')}
              </button>
              <button
                type="button"
                className="btn-archival btn-archival-primary"
                onClick={() => onChangeTranslation('bsb')}
              >
                {tr('bookread.switchBsb')}
              </button>
            </div>
          </div>
        ) : activeChapterVerses.length === 0 ? (
          <div className="cbs-loading-state">
            {tr('bookread.noVerses', { book: book.name, chapter })}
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
                    <span className="cbs-verse-text cbs-verse-text-preline font-serif">{text}</span>
                    {(hasScrollLetters || hasAssumption) && (
                      <span className="cbs-verse-badges">
                        {hasScrollLetters && (
                          <span className="cbs-badge cbs-badge-scroll">
                            <ScrollText size={11} />
                            <span>{tr('bookread.scrollLetters')}</span>
                          </span>
                        )}
                        {hasAssumption && (
                          <span className="cbs-badge cbs-badge-note">
                            <Sparkles size={11} />
                            <span>{tr('bookread.textualNote')}</span>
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

        {renderTranslationFooter()}
      </article>
    </div>
  );
};
