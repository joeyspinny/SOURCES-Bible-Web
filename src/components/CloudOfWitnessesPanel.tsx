import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Loader2,
  RotateCcw,
  Scale,
  Users,
} from 'lucide-react';
import type { BookAnalysis } from '../types/bible';
import {
  WITNESS_ERA_META,
  getCuratedWitnessesForVerse,
  type LivingEchoLink,
} from '../data/curatedWitnesses';
import { getLivingEchoesForPassage } from '../data/livingEchoesLinks';
import {
  fetchLiveCommentariesForVerse,
  type LiveCommentaryEntry,
} from '../utils/witnessesApi';
import {
  formatScriptureRefDisplay,
  tokenizeCommentaryRefs,
  type ParsedScriptureRef,
} from '../utils/commentaryRefs';
import { buildDeepLinkUrl } from '../utils/deepLink';
import { telemetry } from '../utils/telemetry';
import { useLanguage } from '../i18n';
import { localizeBookName } from '../i18n/bibleBooks';
import { useLocalizedWitnesses } from '../i18n/localizedData';
import '../styles/cloudOfWitnesses.css';

export interface CrossRefOrigin {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  commentatorId?: string | null;
}

export interface CloudOfWitnessesPanelProps {
  book: BookAnalysis;
  chapter: number;
  verse: number;
  englishText: string | null;
  translationLabel: string;
  translationId?: string;
  targetCommentatorId?: string | null;
  crossRefOrigin?: CrossRefOrigin | null;
  crossRefDepth?: number;
  onNavigateToCrossRef?: (ref: ParsedScriptureRef, fromCommentatorId: string) => void;
  onReturnFromCrossRef?: () => void;
  onWitnessAction?: (actionLabel: string, sourceId?: string) => void;
}

const SPECIFIC_ECHO_CAP = 6;

function normalizeVerseEchoQuote(text: string): string {
  let s = text.trim();
  if (!s) return s;

  if (s.startsWith('“')) {
    const openCount = (s.match(/“/g) ?? []).length;
    const closeCount = (s.match(/”/g) ?? []).length;
    if (openCount > closeCount) {
      s = s.slice(1).trimStart();
    }
  } else if (s.startsWith('"')) {
    const straightCount = (s.match(/"/g) ?? []).length;
    if (straightCount % 2 === 1) {
      s = s.slice(1).trimStart();
    }
  }

  if (s.startsWith('‘')) {
    const openSingle = (s.match(/‘/g) ?? []).length;
    const closeSingle = (s.match(/’/g) ?? []).length;
    if (openSingle > closeSingle) {
      s = s.slice(1).trimStart();
    }
  }

  return s;
}

function normalizeWitnessAuthorName(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/gi, ' ')
    .trim()
    .toLowerCase();
}

export const CloudOfWitnessesPanel: React.FC<CloudOfWitnessesPanelProps> = ({
  book,
  chapter,
  verse,
  englishText,
  translationLabel,
  translationId,
  targetCommentatorId,
  crossRefOrigin,
  crossRefDepth = 0,
  onNavigateToCrossRef,
  onReturnFromCrossRef,
  onWitnessAction,
}) => {
  const { t, lang } = useLanguage();
  const witnessesEs = useLocalizedWitnesses();
  const displayBookName = localizeBookName(book.id || book.name, lang);
  const verseRef = `${displayBookName} ${chapter}:${verse}`;
  const verseKey = `${book.id}:${chapter}:${verse}`;
  const curated = useMemo(() => {
    const raw = getCuratedWitnessesForVerse(book.id, chapter, verse);
    if (!raw || lang !== 'es' || !witnessesEs) return raw;
    const esP = witnessesEs.passageWitnesses[verseKey];
    if (!esP) return raw;
    return {
      ...raw,
      reference: esP.reference || raw.reference,
      title: esP.title || raw.title,
      faultLine:
        raw.faultLine && esP.faultLine
          ? {
              ...raw.faultLine,
              headline: esP.faultLine.headline || raw.faultLine.headline,
              consensus: esP.faultLine.consensus || raw.faultLine.consensus,
              faultLine: esP.faultLine.faultLine || raw.faultLine.faultLine,
            }
          : raw.faultLine,
      witnesses: raw.witnesses.map((w) => {
        const esW = esP.witnesses?.[w.id];
        if (!esW) return w;
        return {
          ...w,
          author: esW.author || w.author,
          dates: esW.dates || w.dates,
          traditionLabel: esW.traditionLabel || w.traditionLabel,
          citation: esW.citation || w.citation,
          quote: esW.quote || w.quote,
          contextNote: esW.contextNote || w.contextNote,
        };
      }),
      livingEchoes: raw.livingEchoes?.map((e) => {
        const esE = esP.livingEchoes?.[e.id];
        if (!esE) return e;
        return {
          ...e,
          ministryLabel: esE.ministryLabel || e.ministryLabel,
          title: esE.title || e.title,
          format: esE.format || e.format,
          contextNote: esE.contextNote ?? e.contextNote,
        };
      }),
    };
  }, [book.id, chapter, verse, verseKey, lang, witnessesEs]);

  const normalizedEnglishText = useMemo(
    () => (englishText ? normalizeVerseEchoQuote(englishText) : null),
    [englishText],
  );

  const rootRef = useRef<HTMLDivElement | null>(null);
  const [liveEntries, setLiveEntries] = useState<LiveCommentaryEntry[]>([]);
  const [liveFailedCount, setLiveFailedCount] = useState<number>(0);
  const [liveLoading, setLiveLoading] = useState<boolean>(false);
  const [liveLoadedKey, setLiveLoadedKey] = useState<string>('');
  const [retryCounter, setRetryCounter] = useState<number>(0);
  const lastHandledRetryRef = useRef<number>(0);
  const [expandedCommentaryIds, setExpandedCommentaryIds] = useState<Record<string, boolean>>({});
  const [expandedTextIds, setExpandedTextIds] = useState<Record<string, boolean>>({});
  const [jumpedCommentatorId, setJumpedCommentatorId] = useState<string | null>(null);
  const [showAllSpecificEchoes, setShowAllSpecificEchoes] = useState<boolean>(false);
  const [showBookEchoes, setShowBookEchoes] = useState<boolean>(false);
  const commentatorItemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const trackAction = (actionLabel: string, sourceId?: string) => {
    telemetry.trackWitnessAction(actionLabel, book.id, chapter, verse, sourceId);
    onWitnessAction?.(actionLabel, sourceId);
  };

  useEffect(() => {
    setExpandedTextIds({});
    setJumpedCommentatorId(null);
    setShowAllSpecificEchoes(false);
    setShowBookEchoes(false);
  }, [verseKey]);

  // Keep sticky cross-ref return breadcrumb clear of the sticky .app-header at any viewport width
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !crossRefOrigin) return;

    const updateStickyTop = () => {
      const header = document.querySelector('.app-header') as HTMLElement | null;
      let topPx = 8;
      if (header) {
        const style = window.getComputedStyle(header);
        if (style.position === 'sticky' || style.position === 'fixed') {
          topPx = Math.max(8, Math.round(header.getBoundingClientRect().height) + 8);
        }
      }
      el.style.setProperty('--cow-sticky-top', `${topPx}px`);
    };

    updateStickyTop();
    window.addEventListener('resize', updateStickyTop);
    return () => window.removeEventListener('resize', updateStickyTop);
  }, [crossRefOrigin]);

  useEffect(() => {
    let cancelled = false;
    const shouldForceRetry = retryCounter > lastHandledRetryRef.current;
    setLiveLoading(true);
    fetchLiveCommentariesForVerse(
      book.id,
      chapter,
      verse,
      shouldForceRetry ? { forceRetry: true } : undefined,
    )
      .then((res) => {
        if (cancelled) return;
        lastHandledRetryRef.current = retryCounter;
        setLiveEntries(res.entries);
        setLiveFailedCount(res.failedCount ?? 0);
        setLiveLoadedKey(verseKey);
        setLiveLoading(false);

        if (targetCommentatorId) {
          setExpandedCommentaryIds({ [targetCommentatorId]: true });
        } else if (!curated && res.entries.length > 0) {
          const initExpanded: Record<string, boolean> = {};
          res.entries.slice(0, 2).forEach((entry) => {
            initExpanded[entry.source.id] = true;
          });
          setExpandedCommentaryIds(initExpanded);
        } else {
          setExpandedCommentaryIds({});
        }
      })
      .catch(() => {
        if (!cancelled) {
          lastHandledRetryRef.current = retryCounter;
          setLiveEntries([]);
          setLiveFailedCount(1);
          setLiveLoadedKey(verseKey);
          setLiveLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [book.id, chapter, verse, verseKey, curated, targetCommentatorId, retryCounter]);

  // Expand & smoothly scroll to target commentator when arriving via cross-reference or &commentator= deep link
  useEffect(() => {
    if (!targetCommentatorId || liveLoading || liveLoadedKey !== verseKey) return;
    const hasMatch = liveEntries.some((e) => e.source.id === targetCommentatorId);
    if (!hasMatch) return;

    setExpandedCommentaryIds((prev) =>
      prev[targetCommentatorId] ? prev : { ...prev, [targetCommentatorId]: true },
    );

    const timer = window.setTimeout(() => {
      const el = commentatorItemRefs.current[targetCommentatorId];
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 90);

    return () => window.clearTimeout(timer);
  }, [targetCommentatorId, liveLoading, liveLoadedKey, verseKey, liveEntries]);

  const liveEntryByAuthor = useMemo(() => {
    const map = new Map<string, LiveCommentaryEntry>();
    for (const entry of liveEntries) {
      const norm = normalizeWitnessAuthorName(entry.source.author);
      if (norm && !map.has(norm)) {
        map.set(norm, entry);
      }
    }
    return map;
  }, [liveEntries]);

  const curatedAuthorNames = useMemo(() => {
    const set = new Set<string>();
    if (curated) {
      for (const w of curated.witnesses) {
        const norm = normalizeWitnessAuthorName(w.author);
        if (norm) set.add(norm);
      }
    }
    return set;
  }, [curated]);

  const echoesList = useMemo(() => {
    const raw = getLivingEchoesForPassage(book.id, chapter, curated?.livingEchoes);
    if (lang !== 'es' || !witnessesEs) return raw;
    return raw.map((e) => {
      const esE = witnessesEs.dynamicLivingEchoes?.[e.id];
      if (!esE) return e;
      return {
        ...e,
        ministryLabel: esE.ministryLabel || e.ministryLabel,
        title: esE.title || e.title,
        format: esE.format || e.format,
        contextNote: esE.contextNote ?? e.contextNote,
      };
    });
  }, [book.id, chapter, curated?.livingEchoes, lang, witnessesEs]);

  const specificEchoes = useMemo(
    () => echoesList.filter((e) => e.specificity === 'verse' || e.specificity === 'chapter'),
    [echoesList],
  );

  const bookEchoes = useMemo(
    () => echoesList.filter((e) => e.specificity !== 'verse' && e.specificity !== 'chapter'),
    [echoesList],
  );

  const visibleSpecificEchoes = showAllSpecificEchoes
    ? specificEchoes
    : specificEchoes.slice(0, SPECIFIC_ECHO_CAP);

  const toggleLiveAccordion = (id: string) => {
    const willOpen = !expandedCommentaryIds[id];
    setExpandedCommentaryIds((prev) => ({ ...prev, [id]: willOpen }));
    if (willOpen) {
      trackAction('commentary_open', id);
    }
  };

  const toggleFullText = (id: string) => {
    setExpandedTextIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const jumpToLiveExposition = (commentatorId: string) => {
    setExpandedCommentaryIds((prev) => ({ ...prev, [commentatorId]: true }));
    setJumpedCommentatorId(commentatorId);
    trackAction('curated_jump_exposition', commentatorId);
    window.setTimeout(() => {
      const el = commentatorItemRefs.current[commentatorId];
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);
  };

  const handleRetryLive = () => {
    trackAction('live_retry');
    setRetryCounter((c) => c + 1);
  };

  const renderCommentaryProse = (proseText: string, commentatorId: string) => {
    const segments = tokenizeCommentaryRefs(proseText);
    return segments.map((seg, idx) => {
      if (seg.type === 'text') {
        return <React.Fragment key={`txt-${idx}`}>{seg.text}</React.Fragment>;
      }
      const displayRefText =
        lang === 'es'
          ? `${localizeBookName(seg.ref.bookId, 'es')} ${seg.ref.chapter}:${seg.ref.verse}${
              seg.ref.endVerse && seg.ref.endVerse > seg.ref.verse ? `-${seg.ref.endVerse}` : ''
            }`
          : formatScriptureRefDisplay(seg.text, seg.ref);
      const href =
        buildDeepLinkUrl({
          book: seg.ref.bookId,
          ch: seg.ref.chapter,
          v: seg.ref.verse,
          tab: 'witnesses',
          commentator: commentatorId,
          t: translationId,
        }) ||
        `/?book=${encodeURIComponent(seg.ref.bookId)}&ch=${seg.ref.chapter}&v=${seg.ref.verse}&tab=witnesses&commentator=${encodeURIComponent(commentatorId)}`;
      return (
        <a
          key={`ref-${idx}`}
          href={href}
          className="cow-crossref-link"
          data-testid={`cow-crossref-${seg.ref.bookId}-${seg.ref.chapter}-${seg.ref.verse}`}
          title={t('witnesses.jumpTo', { ref: displayRefText })}
          onClick={(e) => {
            trackAction(
              `crossref:${seg.ref.bookId}:${seg.ref.chapter}:${seg.ref.verse}`,
              commentatorId,
            );
            if (
              onNavigateToCrossRef &&
              !e.metaKey &&
              !e.ctrlKey &&
              !e.shiftKey &&
              !e.altKey &&
              e.button === 0
            ) {
              e.preventDefault();
              onNavigateToCrossRef(seg.ref, commentatorId);
            }
          }}
        >
          {displayRefText}
        </a>
      );
    });
  };

  const renderEchoCard = (echo: LivingEchoLink) => (
    <a
      key={echo.id}
      href={echo.url}
      target="_blank"
      rel="noopener noreferrer"
      className="cow-echo-card"
      data-testid={`cow-echo-link-${echo.id}`}
      onClick={() => trackAction(`echo:${echo.id}`, echo.speakerOrMinistry)}
    >
      <div>
        <div className="cow-echo-top">
          <div className="cow-echo-top-left">
            <span className="cow-echo-tag">{echo.speakerOrMinistry}</span>
            <span>{echo.ministryLabel}</span>
          </div>
          <ExternalLink size={12} aria-hidden="true" style={{ flexShrink: 0 }} />
        </div>
        <h5 className="cow-echo-title">{echo.title}</h5>
        {echo.contextNote && <p className="cow-echo-note">{echo.contextNote}</p>}
      </div>
      <div className="cow-echo-meta">
        {echo.format} · {echo.year}
      </div>
    </a>
  );

  const showInitialSpinner =
    liveLoading && (liveLoadedKey !== verseKey || liveEntries.length === 0);

  return (
    <div ref={rootRef} className="cow-root" data-testid="cloud-of-witnesses-panel">
      {crossRefOrigin && onReturnFromCrossRef && (
        <div className="cow-crossref-breadcrumb-row">
          <button
            type="button"
            className="cow-crossref-breadcrumb"
            onClick={onReturnFromCrossRef}
            data-testid="cow-crossref-back-btn"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            <span>
              {t('witnesses.backTo', {
                book: localizeBookName(crossRefOrigin.bookId || crossRefOrigin.bookName, lang),
                chapter: crossRefOrigin.chapter,
                verse: crossRefOrigin.verse,
              })}
            </span>
            {crossRefDepth > 1 && (
              <span
                className="cow-crossref-depth-badge"
                aria-label={t('witnesses.jumpDepth', { n: crossRefDepth })}
              >
                {crossRefDepth}
              </span>
            )}
          </button>
        </div>
      )}

      {/* 1. Passage Header */}
      <header className="cow-trust-header">
        <div className="cow-passage-heading-row">
          <div>
            <h3 className="cow-passage-ref">
              {t('witnesses.headingSuffix', { ref: curated?.reference ?? verseRef })}
            </h3>
            {curated?.title && <p className="cow-passage-title">{curated.title}</p>}
          </div>
        </div>

        {normalizedEnglishText && (
          <blockquote className="cow-verse-echo-quote">
            <span className="cow-verse-echo-ver">{translationLabel}</span>
            {normalizedEnglishText}
          </blockquote>
        )}
      </header>

      {/* 2. Consensus vs. Fault-Line Card */}
      {curated?.faultLine && (
        <section
          className={`cow-card cow-faultline-card ${curated.faultLine.hasActiveDivergence ? 'is-divergent' : ''}`}
          aria-label={t('witnesses.faultLineAria')}
          data-testid="cow-faultline-card"
        >
          <div className="cow-faultline-head">
            <div>
              <div className="cow-card-kicker">{t('witnesses.faultLineKicker')}</div>
              <h4 className="cow-card-heading">{curated.faultLine.headline}</h4>
            </div>
            <span
              className={`cow-faultline-pill ${curated.faultLine.hasActiveDivergence ? '' : 'is-stable'}`}
            >
              <Scale
                size={11}
                style={{ marginRight: 4, verticalAlign: '-1px', flexShrink: 0 }}
                aria-hidden="true"
              />
              {curated.faultLine.hasActiveDivergence
                ? t('witnesses.activeFaultLine')
                : t('witnesses.broadConsensus')}
            </span>
          </div>

          <div className="cow-faultline-grid">
            <div className="cow-faultline-col">
              <div className="cow-faultline-sub">{t('witnesses.sharedConsensus')}</div>
              <p>{curated.faultLine.consensus}</p>
            </div>
            <div className="cow-faultline-col is-fault">
              <div className="cow-faultline-sub">{t('witnesses.whereDiverged')}</div>
              <p>{curated.faultLine.faultLine}</p>
            </div>
          </div>
        </section>
      )}

      {/* 3. Curated Verbatim Primary-Source Witness Cards */}
      {curated && curated.witnesses.length > 0 && (
        <section className="cow-witness-list" aria-label={t('witnesses.curatedAria')}>
          {curated.witnesses.map((w) => {
            const meta = WITNESS_ERA_META[w.era];
            const eraLabel =
              (lang === 'es' ? witnessesEs?.eraMeta?.[w.era]?.label : undefined) ?? meta.label;
            const matchingLiveEntry = liveEntryByAuthor.get(
              normalizeWitnessAuthorName(w.author),
            );
            return (
              <article
                key={w.id}
                className="cow-witness-card"
                style={{ borderLeftColor: meta.color }}
                data-testid={`cow-witness-card-${w.id}`}
              >
                <div className="cow-witness-head">
                  <div className="cow-witness-author-wrap">
                    <span
                      className="cow-monogram"
                      style={{ backgroundColor: meta.color }}
                      aria-hidden="true"
                    >
                      {w.monogram}
                    </span>
                    <div>
                      <h4 className="cow-author-name">{w.author}</h4>
                      <div className="cow-author-meta">
                        <span className="cow-era-tag">
                          <span
                            className="cow-era-dot"
                            style={{ backgroundColor: meta.color }}
                            aria-hidden="true"
                          />
                          {eraLabel}
                        </span>
                        <span className="cow-author-dates">{w.dates}</span>
                        <span className="cow-author-tradition">{w.traditionLabel}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="cow-citation">{w.citation}</div>

                <blockquote className="cow-quote">&ldquo;{w.quote}&rdquo;</blockquote>

                <p className="cow-context-note">{w.contextNote}</p>

                {matchingLiveEntry && (
                  <div className="cow-witness-actions">
                    <button
                      type="button"
                      className="cow-jump-exposition-btn"
                      onClick={() => jumpToLiveExposition(matchingLiveEntry.source.id)}
                      data-testid={`cow-jump-exposition-${w.id}`}
                    >
                      <span>{t('witnesses.readFullExposition')}</span>
                      <ArrowDown size={12} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* 4. Classical Commentaries Accordion */}
      <section
        className="cow-card"
        aria-label={t('witnesses.classicalAria')}
        data-testid="cow-live-commentaries"
      >
        <div>
          <div className="cow-card-kicker">{t('witnesses.classicalKicker')}</div>
          <h4 className="cow-card-heading">
            {t('witnesses.expositionsFor', { ref: verseRef })}
          </h4>
        </div>

        {showInitialSpinner ? (
          <div className="cow-status-note">
            <div className="cow-status-note-body">
              <Loader2 size={15} className="cow-spin" aria-hidden="true" />
              <span>
                {t('witnesses.loading', { ref: verseRef })}
              </span>
            </div>
          </div>
        ) : liveEntries.length === 0 ? (
          liveFailedCount > 0 ? (
            <div className="cow-status-note is-error" role="status" data-testid="cow-live-error">
              <div className="cow-status-note-body">
                <AlertCircle size={15} aria-hidden="true" />
                <span>{t('witnesses.loadError')}</span>
              </div>
              <button
                type="button"
                className="cow-retry-btn"
                onClick={handleRetryLive}
                data-testid="cow-live-retry-btn"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>{t('witnesses.retry')}</span>
              </button>
            </div>
          ) : (
            <div className="cow-status-note">
              <div className="cow-status-note-body">
                <Users size={15} aria-hidden="true" />
                <span>
                  {t('witnesses.empty', { ref: verseRef })}
                </span>
              </div>
            </div>
          )
        ) : (
          <>
            <div className="cow-live-accordion">
              {liveEntries.map((entry) => {
                const isOpen = Boolean(expandedCommentaryIds[entry.source.id]);
                const isFocused =
                  targetCommentatorId === entry.source.id ||
                  jumpedCommentatorId === entry.source.id;
                const isFullText = Boolean(expandedTextIds[entry.source.id]);
                const needsTruncate = entry.text.length > 900;
                const visibleText =
                  needsTruncate && !isFullText
                    ? `${entry.text.slice(0, 900).trimEnd()}…`
                    : entry.text;
                const hasCuratedCard = curatedAuthorNames.has(
                  normalizeWitnessAuthorName(entry.source.author),
                );

                return (
                  <div
                    key={entry.source.id}
                    ref={(el) => {
                      commentatorItemRefs.current[entry.source.id] = el;
                    }}
                    className={`cow-live-item ${isFocused ? 'is-focused-commentator' : ''}`}
                    data-testid={`cow-live-item-${entry.source.id}`}
                  >
                    <button
                      type="button"
                      className="cow-live-trigger"
                      aria-expanded={isOpen}
                      onClick={() => toggleLiveAccordion(entry.source.id)}
                      data-testid={`cow-live-toggle-${entry.source.id}`}
                    >
                      <div className="cow-live-trigger-left">
                        <span className="cow-live-monogram">{entry.source.monogram}</span>
                        <div>
                          <div className="cow-live-author-row">
                            <div className="cow-live-author">{entry.source.author}</div>
                            {hasCuratedCard && (
                              <span
                                className="cow-live-paired-badge"
                                title={t('witnesses.pairedBadgeTitle')}
                              >
                                {t('witnesses.pairedBadge')}
                              </span>
                            )}
                          </div>
                          <div className="cow-live-sub">
                            {entry.source.title} · {entry.source.traditionTag}
                          </div>
                        </div>
                      </div>
                      <div className="cow-live-trigger-right">
                        <span className="cow-live-range-pill">{entry.verseRangeLabel}</span>
                        {isOpen ? (
                          <ChevronDown size={16} aria-hidden="true" />
                        ) : (
                          <ChevronRight size={16} aria-hidden="true" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="cow-live-body">
                        <p className="cow-live-prose">
                          {renderCommentaryProse(visibleText, entry.source.id)}
                        </p>
                        {needsTruncate && (
                          <div>
                            <button
                              type="button"
                              className="vsf-inline-text-btn"
                              onClick={() => toggleFullText(entry.source.id)}
                            >
                              {isFullText ? t('witnesses.showShorter') : t('witnesses.readFullNote')}
                            </button>
                          </div>
                        )}
                        <div className="cow-live-footer">
                          <span>{entry.source.dates}</span>
                          <a
                            href={entry.source.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <span>{t('witnesses.reference')}</span>
                            <ExternalLink size={11} aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {liveFailedCount > 0 && (
              <div
                className="cow-live-partial-note"
                role="status"
                data-testid="cow-live-partial-error"
              >
                <span>
                  {t(liveFailedCount === 1 ? 'witnesses.partialOne' : 'witnesses.partialMany', {
                    n: liveFailedCount,
                  })}
                </span>
                <button
                  type="button"
                  className="cow-retry-link-btn"
                  disabled={liveLoading}
                  onClick={handleRetryLive}
                  data-testid="cow-live-retry-missing-btn"
                >
                  <RotateCcw
                    size={12}
                    className={liveLoading ? 'cow-spin' : undefined}
                    aria-hidden="true"
                  />
                  <span>{liveLoading ? t('witnesses.retrying') : t('witnesses.retryMissing')}</span>
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* 5. Further Listening & Reading */}
      {echoesList.length > 0 && (
        <section
          className="cow-card"
          aria-label={t('witnesses.echoesAria')}
          data-testid="cow-living-echoes"
        >
          <div>
            <div className="cow-card-kicker">{t('witnesses.echoesKicker')}</div>
            <h4 className="cow-card-heading">{t('witnesses.echoesHeading')}</h4>
          </div>

          {specificEchoes.length > 0 && (
            <>
              <div className="cow-echoes-grid">{visibleSpecificEchoes.map(renderEchoCard)}</div>
              {specificEchoes.length > SPECIFIC_ECHO_CAP && (
                <div className="cow-echoes-toggle-wrap">
                  <button
                    type="button"
                    className="cow-echoes-toggle-btn"
                    onClick={() => setShowAllSpecificEchoes((prev) => !prev)}
                    data-testid="cow-echoes-show-more-btn"
                  >
                    {showAllSpecificEchoes
                      ? t('witnesses.showFewer')
                      : t('witnesses.showMore', { n: specificEchoes.length - SPECIFIC_ECHO_CAP })}
                  </button>
                </div>
              )}
            </>
          )}

          {bookEchoes.length > 0 && (
            <div className="cow-book-echoes-disclosure">
              <button
                type="button"
                className="cow-disclosure-btn"
                aria-expanded={showBookEchoes}
                onClick={() => setShowBookEchoes((prev) => !prev)}
                data-testid="cow-book-echoes-toggle"
              >
                {showBookEchoes ? (
                  <ChevronDown size={14} aria-hidden="true" />
                ) : (
                  <ChevronRight size={14} aria-hidden="true" />
                )}
                <span>{t('witnesses.bookEchoes', { n: bookEchoes.length })}</span>
              </button>
              {showBookEchoes && (
                <div className="cow-echoes-grid">{bookEchoes.map(renderEchoCard)}</div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
