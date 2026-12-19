import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Compass,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  type CanonicalSparkBucket,
  type ConcordanceMode,
  type MatchedRange,
  type UseConcordanceSearchResult,
} from '../hooks/useConcordanceSearch';
import '../styles/concordance.css';
import { useLanguage } from '../i18n';
import { localizeBookAbbr, localizeBookName, localizeCategory } from '../i18n/bibleBooks';

export interface ConcordanceDrawerProps {
  isOpen: boolean;
  query: string;
  mode: ConcordanceMode;
  selectedStrongsOverride: string | null;
  bookFilter: string | null;
  testamentFilter: 'all' | 'OT' | 'NT';
  searchState: UseConcordanceSearchResult;
  isReaderActive: boolean;
  onChangeQuery: (q: string) => void;
  onChangeMode: (m: ConcordanceMode) => void;
  onSelectStrongs: (code: string | null, displayQuery?: string) => void;
  onChangeBookFilter: (bookId: string | null) => void;
  onChangeTestamentFilter: (t: 'all' | 'OT' | 'NT') => void;
  onClearXRay: () => void;
  onJumpToVerse: (bookId: string, chapter: number, verse: number) => void;
  onShowShelfHeatmap: () => void;
  onClose: () => void;
}

const MODE_OPTIONS: Array<{ id: ConcordanceMode; labelKey: string }> = [
  { id: 'all', labelKey: 'concordance.modeAll' },
  { id: 'english', labelKey: 'concordance.modeEnglish' },
  { id: 'hebrew', labelKey: 'concordance.modeHebrew' },
  { id: 'greek', labelKey: 'concordance.modeGreek' },
  { id: 'strongs', labelKey: 'concordance.modeStrongs' },
];

const STARTER_EXAMPLES: Array<{
  id: string;
  title: string;
  code?: string;
  subKey: string;
  query: string;
  mode: ConcordanceMode;
  strongsOverride?: string;
}> = [
  {
    id: 'light-en',
    title: '"light" / אוֹר',
    code: 'H216',
    subKey: 'concordance.starterLight',
    query: 'light',
    mode: 'english',
  },
  {
    id: 'logos-gr',
    title: 'λόγος',
    code: 'G3056',
    subKey: 'concordance.starterLogos',
    query: 'G3056',
    mode: 'greek',
    strongsOverride: 'G3056',
  },
  {
    id: 'chesed-he',
    title: 'חֶסֶד',
    code: 'H2617',
    subKey: 'concordance.starterChesed',
    query: 'H2617',
    mode: 'hebrew',
    strongsOverride: 'H2617',
  },
  {
    id: 'agape-gr',
    title: 'ἀγάπη',
    code: 'G26',
    subKey: 'concordance.starterAgape',
    query: 'G0026',
    mode: 'greek',
    strongsOverride: 'G0026',
  },
];

function renderHighlightedText(text: string, ranges: MatchedRange[]): React.ReactNode {
  if (!text) return null;
  if (!ranges || ranges.length === 0) return text;

  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const parts: React.ReactNode[] = [];
  let cursor = 0;

  sorted.forEach((range, idx) => {
    const start = Math.max(cursor, range.start);
    const end = Math.min(text.length, range.end);
    if (start > cursor) {
      parts.push(text.slice(cursor, start));
    }
    if (end > start) {
      parts.push(
        <mark key={`${start}-${end}-${idx}`} className="xray-highlight">
          {text.slice(start, end)}
        </mark>,
      );
      cursor = end;
    }
  });

  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }
  return parts;
}

const CanonicalSparkbar: React.FC<{ buckets: CanonicalSparkBucket[] }> = ({ buckets }) => {
  const { t, lang } = useLanguage();
  if (!buckets || buckets.length === 0) return null;
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));

  return (
    <div className="xray-spark-box" data-testid="xray-canonical-sparkbar">
      <div className="xray-spark-header">
        <span>{t('concordance.sparkTitle')}</span>
        <span>{t('concordance.sparkRange')}</span>
      </div>
      <div className="xray-spark-bars">
        {buckets.map((b) => {
          const heightPct = b.count > 0 ? Math.max(14, Math.round((b.count / maxCount) * 100)) : 4;
          const label = localizeCategory(b.label, lang);
          return (
            <div
              key={b.id}
              className="xray-spark-col"
              title={t('concordance.sparkTooltip', { label, count: b.count, pct: b.percentage, books: b.booksCount })}
            >
              <span className="xray-spark-count">{b.count}</span>
              <div className="xray-spark-track">
                <div
                  className="xray-spark-fill"
                  style={{
                    height: `${heightPct}%`,
                    opacity: b.count > 0 ? 1 : 0.22,
                  }}
                />
              </div>
              <span className="xray-spark-label">{label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ConcordanceDrawer: React.FC<ConcordanceDrawerProps> = ({
  isOpen,
  query,
  mode,
  selectedStrongsOverride,
  bookFilter,
  testamentFilter,
  searchState,
  isReaderActive,
  onChangeQuery,
  onChangeMode,
  onSelectStrongs,
  onChangeBookFilter,
  onChangeTestamentFilter,
  onClearXRay,
  onJumpToVerse,
  onShowShelfHeatmap,
  onClose,
}) => {
  const { t, lang } = useLanguage();
  const [bookSort, setBookSort] = useState<'freq' | 'canon'>('freq');
  const [expandedDef, setExpandedDef] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    setExpandedDef(false);
  }, [searchState.lemmaMeta?.strongs, query]);

  const {
    loading,
    hydratingMore,
    error,
    resolvedKind,
    totalCount,
    occurrenceCount,
    isTruncated,
    filteredCount,
    hasMore,
    lemmaMeta,
    lexiconEntry,
    lexiconLoading,
    candidateLemmas,
    relatedRoots,
    translitAlternatives,
    bookCounts,
    canonicalBuckets,
    suggestions,
    results,
    loadMore,
  } = searchState;

  const { otCount, ntCount, visibleBooks, activeBookEntry } = useMemo(() => {
    let ot = 0;
    let nt = 0;
    let foundBook: (typeof bookCounts)[number] | null = null;
    for (const item of bookCounts) {
      if (item.testament === 'OT') ot += item.count;
      else nt += item.count;
      if (bookFilter && item.bookId === bookFilter) {
        foundBook = item;
      }
    }
    const filtered =
      testamentFilter === 'all'
        ? bookCounts
        : bookCounts.filter((b) => b.testament === testamentFilter);

    const sorted = [...filtered].sort((a, b) => {
      if (bookSort === 'freq' && b.count !== a.count) return b.count - a.count;
      return a.bookIdx - b.bookIdx;
    });

    return { otCount: ot, ntCount: nt, visibleBooks: sorted, activeBookEntry: foundBook };
  }, [bookCounts, testamentFilter, bookSort, bookFilter]);

  if (!isOpen) return null;

  const hasActiveQuery = Boolean(query.trim() || selectedStrongsOverride);
  const displayStrongs = lemmaMeta?.strongs || lexiconEntry?.strongs || '';
  const isHebrewOrAramaic =
    lexiconEntry?.language === 'Hebrew' ||
    lexiconEntry?.language === 'Aramaic' ||
    displayStrongs.startsWith('H');
  const displayOrig = lemmaMeta?.orig || lexiconEntry?.lemma || '';
  const displayTranslit = lemmaMeta?.translit || lexiconEntry?.translit || '';
  const displayGloss = lexiconEntry?.shortDef || lemmaMeta?.gloss || '';
  const fullDef = lexiconEntry?.fullDef?.trim() || '';
  const shouldTruncateDef = fullDef.length > 200;
  const visibleFullDef =
    shouldTruncateDef && !expandedDef ? `${fullDef.slice(0, 195).trimEnd()}…` : fullDef;

  return (
    <aside
      className="xray-drawer"
      aria-label={t('concordance.drawerAria')}
      data-testid="xray-concordance-drawer"
    >
      <header className="xray-header">
        <div className="xray-header-top">
          <span className="xray-eyebrow">
            <Sparkles size={12} />
            <span>{t('concordance.eyebrow')}</span>
          </span>
          <div className="xray-header-actions">
            {isReaderActive && hasActiveQuery && (
              <button
                type="button"
                className="xray-shelf-btn"
                onClick={onShowShelfHeatmap}
                title={t('concordance.shelfTitle')}
                data-testid="xray-show-shelf-btn"
              >
                <Compass size={12} />
                <span>{t('concordance.shelfBtn')}</span>
              </button>
            )}
            {hasActiveQuery && (
              <button
                type="button"
                className="xray-clear-pill"
                onClick={onClearXRay}
                data-testid="xray-clear-btn"
              >
                <X size={11} />
                <span>{t('concordance.clearXray')}</span>
              </button>
            )}
            <button
              type="button"
              className="xray-close-btn"
              onClick={onClose}
              aria-label={t('concordance.closeAria')}
              data-testid="xray-close-btn"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="xray-search-box">
          <Search size={15} className="xray-search-icon" />
          <input
            ref={inputRef}
            type="search"
            className="xray-search-input"
            value={query}
            onChange={(e) => {
              onSelectStrongs(null);
              onChangeQuery(e.target.value);
            }}
            placeholder={t('concordance.placeholder')}
            aria-label={t('concordance.searchAria')}
            data-testid="xray-search-input"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          {hasActiveQuery && (
            <button
              type="button"
              className="xray-search-clear"
              onClick={() => {
                onClearXRay();
                inputRef.current?.focus();
              }}
              aria-label={t('concordance.clearQuery')}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="xray-mode-row" role="tablist" aria-label={t('concordance.modeAria')}>
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={mode === opt.id}
              className={`xray-mode-pill ${mode === opt.id ? 'is-active' : ''}`}
              onClick={() => onChangeMode(opt.id)}
              data-testid={`xray-mode-${opt.id}`}
            >
              {t(opt.labelKey)}
            </button>
          ))}
        </div>
      </header>

      <div className="xray-body">
        {/* Starter Examples when idle */}
        {!hasActiveQuery && (
          <div className="xray-starters-card" data-testid="xray-starters">
            <h2 className="xray-starters-title">{t('concordance.startersTitle')}</h2>
            <p className="xray-starters-desc">
              {t('concordance.startersDesc1')}
              <span className="xray-rtl">אור</span>, <em>hesed</em>, <em>bereshit</em>
              {t('concordance.startersDesc2')}
              <em>λόγος</em>, <em>αγαπη</em>
              {t('concordance.startersDesc3')}
              <span className="font-mono">H216</span>, <span className="font-mono">G3056</span>
              {t('concordance.startersDesc4')}
            </p>
            <div className="xray-starters-grid">
              {STARTER_EXAMPLES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  className="xray-starter-btn"
                  data-testid={`xray-starter-${ex.id}`}
                  onClick={() => {
                    onChangeMode(ex.mode);
                    if (ex.strongsOverride) {
                      onSelectStrongs(ex.strongsOverride, ex.query);
                    } else {
                      onSelectStrongs(null);
                      onChangeQuery(ex.query);
                    }
                  }}
                >
                  <span className="xray-starter-script">
                    <span>{ex.title}</span>
                    {ex.code && <span className="xray-starter-code">{ex.code}</span>}
                  </span>
                  <span className="xray-starter-sub">{t(ex.subKey)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Strong's / Root Inspector Card */}
        {hasActiveQuery && !loading && resolvedKind === 'strongs' && (lemmaMeta || lexiconEntry || lexiconLoading) && (
          <section className="xray-root-card" data-testid="xray-strongs-card">
            <div className="xray-root-top">
              <div className="xray-root-word-wrap">
                {displayOrig && (
                  <span className={`xray-root-script ${isHebrewOrAramaic ? 'xray-rtl' : ''}`}>
                    {displayOrig}
                  </span>
                )}
                {displayTranslit && <span className="xray-root-translit">{displayTranslit}</span>}
                {displayStrongs && <span className="xray-strongs-badge">{displayStrongs}</span>}
              </div>
              {lexiconEntry?.partOfSpeech && (
                <span className="xray-pos-pill">{lexiconEntry.partOfSpeech}</span>
              )}
            </div>

            {displayGloss && <p className="xray-root-gloss">“{displayGloss}”</p>}
            {visibleFullDef && <p className="xray-root-fulldef">{visibleFullDef}</p>}

            <div className="xray-root-meta-row">
              <span>
                {occurrenceCount > 0 ? (
                  <>
                    <strong>{occurrenceCount.toLocaleString()}</strong> {t('concordance.usesIn')}{' '}
                    <strong>{totalCount.toLocaleString()}</strong> {t('concordance.versesAcross')}{' '}
                    <strong>{bookCounts.length}</strong> {t('concordance.books')}
                  </>
                ) : lexiconLoading ? (
                  t('concordance.loadingLexicon')
                ) : null}
              </span>
              {shouldTruncateDef && (
                <button
                  type="button"
                  className="xray-more-btn"
                  onClick={() => setExpandedDef((p) => !p)}
                >
                  {expandedDef ? t('concordance.showLess') : t('concordance.fullDef')}
                </button>
              )}
            </div>

            {lexiconEntry?.derivation && (
              <div style={{ fontSize: '0.73rem', color: 'var(--ink-secondary)' }}>
                <strong>{t('concordance.root')}</strong> {lexiconEntry.derivation}
              </div>
            )}

            {candidateLemmas.length > 1 && (
              <div className="xray-candidates-row" aria-label={t('concordance.candidatesAria')}>
                {candidateLemmas.map((cand) => {
                  const active = cand.strongs === displayStrongs;
                  return (
                    <button
                      key={cand.strongs}
                      type="button"
                      className={`xray-candidate-chip ${active ? 'is-active' : ''}`}
                      onClick={() => onSelectStrongs(cand.strongs)}
                      title={cand.gloss}
                    >
                      <span className={cand.strongs.startsWith('H') ? 'xray-rtl' : undefined}>
                        {cand.orig}
                      </span>
                      <span className="font-mono" style={{ fontSize: '0.68rem' }}>
                        {cand.strongs}
                      </span>
                      <span className="xray-book-count">{cand.count}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Transliteration disambiguation banner in All mode (e.g. "or" -> English vs Hebrew אוֹר H0216) */}
        {hasActiveQuery && !loading && resolvedKind === 'english' && translitAlternatives.length > 0 && (
          <div className="xray-translit-banner">
            <span>
              {t('concordance.alsoMatches')}{' '}
              <strong className={translitAlternatives[0].strongs.startsWith('H') ? 'xray-rtl' : undefined}>
                {translitAlternatives[0].orig}
              </strong>{' '}
              ({translitAlternatives[0].strongs} · “{translitAlternatives[0].gloss}”)
            </span>
            <button
              type="button"
              className="xray-translit-switch-btn"
              onClick={() => onSelectStrongs(translitAlternatives[0].strongs)}
            >
              {t('concordance.xrayCode', { code: translitAlternatives[0].strongs })}
            </button>
          </div>
        )}

        {/* Related Hebrew & Greek Root Chips for English searches */}
        {hasActiveQuery && !loading && resolvedKind === 'english' && relatedRoots.length > 0 && (
          <div className="xray-root-card" style={{ padding: '10px 12px' }}>
            <div className="xray-spark-header" style={{ marginBottom: 2 }}>
              <span>{t('concordance.rootsTitle')}</span>
              <span>{t('concordance.clickToXray')}</span>
            </div>
            <div className="xray-candidates-row" style={{ borderTop: 'none', paddingTop: 0 }}>
              {relatedRoots.map((r) => (
                <button
                  key={r.strongs}
                  type="button"
                  className="xray-candidate-chip"
                  onClick={() => onSelectStrongs(r.strongs)}
                  title={t('concordance.rootTooltip', { orig: r.orig, code: r.strongs, gloss: r.gloss })}
                >
                  <span className={r.language === 'Hebrew' ? 'xray-rtl' : undefined}>
                    {r.orig}
                  </span>
                  <span style={{ fontStyle: 'italic', color: 'var(--ink-secondary)' }}>
                    {r.translit}
                  </span>
                  <span className="font-mono" style={{ fontSize: '0.67rem', color: '#8b5a14' }}>
                    {r.strongs}
                  </span>
                  <span className="xray-book-count">{r.count}×</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Canonical Distribution Sparkbar */}
        {hasActiveQuery && !loading && canonicalBuckets.length > 0 && totalCount > 0 && (
          <CanonicalSparkbar buckets={canonicalBuckets} />
        )}

        {/* Distribution Summary & Book Filter Pills */}
        {hasActiveQuery && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div className="xray-dist-header">
              <span>
                {loading ? (
                  t('concordance.searchingVerses')
                ) : totalCount > 0 ? (
                  <>
                    <strong>
                      {isTruncated
                        ? t('concordance.firstOf', { total: totalCount.toLocaleString() })
                        : totalCount.toLocaleString()}
                    </strong>{' '}
                    {totalCount === 1 ? t('concordance.verse') : t('concordance.verses')} {t('concordance.across')}{' '}
                    <strong>{bookCounts.length}</strong>{' '}
                    {bookCounts.length === 1 ? t('concordance.book') : t('concordance.books')}
                  </>
                ) : (
                  t('concordance.noVerses')
                )}
              </span>

              {bookCounts.length > 1 && (
                <button
                  type="button"
                  className="xray-sort-btn"
                  onClick={() => setBookSort((p) => (p === 'freq' ? 'canon' : 'freq'))}
                >
                  {bookSort === 'freq' ? t('concordance.byFreq') : t('concordance.canonical')}
                </button>
              )}
            </div>

            {activeBookEntry && (
              <div className="xray-translit-banner" style={{ padding: '6px 10px' }}>
                <span>
                  {t('concordance.shelfFilter')} <strong>{localizeBookName(activeBookEntry.bookId, lang)}</strong> ({activeBookEntry.count}{' '}
                  {activeBookEntry.count === 1 ? t('concordance.hit') : t('concordance.hits')})
                </span>
                <button
                  type="button"
                  className="xray-translit-switch-btn"
                  onClick={() => onChangeBookFilter(null)}
                >
                  {t('concordance.allNBooks', { n: bookCounts.length })}
                </button>
              </div>
            )}

            {bookCounts.length > 0 && (
              <>
                <div className="xray-filter-row">
                  <button
                    type="button"
                    className={`xray-chip ${testamentFilter === 'all' ? 'is-active' : ''}`}
                    onClick={() => {
                      onChangeTestamentFilter('all');
                      onChangeBookFilter(null);
                    }}
                  >
                    {t('concordance.allCount', { n: otCount + ntCount })}
                  </button>
                  {otCount > 0 && (
                    <button
                      type="button"
                      className={`xray-chip ${testamentFilter === 'OT' ? 'is-active' : ''}`}
                      onClick={() => {
                        onChangeTestamentFilter('OT');
                        onChangeBookFilter(null);
                      }}
                    >
                      {t('concordance.otCount', { n: otCount })}
                    </button>
                  )}
                  {ntCount > 0 && (
                    <button
                      type="button"
                      className={`xray-chip ${testamentFilter === 'NT' ? 'is-active' : ''}`}
                      onClick={() => {
                        onChangeTestamentFilter('NT');
                        onChangeBookFilter(null);
                      }}
                    >
                      {t('concordance.ntCount', { n: ntCount })}
                    </button>
                  )}
                </div>

                <div className="xray-book-strip" role="list" aria-label={t('concordance.bookDistAria')}>
                  <button
                    type="button"
                    className={`xray-book-pill ${bookFilter === null ? 'is-active' : ''}`}
                    onClick={() => onChangeBookFilter(null)}
                  >
                    <span>{t('concordance.allBooks')}</span>
                    <span className="xray-book-count">
                      {testamentFilter === 'OT'
                        ? otCount
                        : testamentFilter === 'NT'
                          ? ntCount
                          : otCount + ntCount}
                    </span>
                  </button>
                  {visibleBooks.map((item) => {
                    const active = bookFilter === item.bookId;
                    return (
                      <button
                        key={item.bookId}
                        type="button"
                        className={`xray-book-pill ${active ? 'is-active' : ''}`}
                        onClick={() => onChangeBookFilter(active ? null : item.bookId)}
                      >
                        <span>{localizeBookAbbr(item.bookId, lang)}</span>
                        <span className="xray-book-count">{item.count}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}

        {/* Error / Empty / Verse Match List */}
        {hasActiveQuery && error && (
          <div className="xray-empty-card">
            <strong style={{ fontSize: '0.88rem' }}>{t('concordance.loadError')}</strong>
            <span style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>{error}</span>
          </div>
        )}

        {hasActiveQuery && !loading && !error && results.length === 0 && (
          <div className="xray-empty-card">
            <BookOpen size={20} style={{ color: 'var(--ink-muted)' }} />
            <strong style={{ fontSize: '0.9rem' }}>
              {t('concordance.noVersesFor', { q: query.trim() || selectedStrongsOverride || '' })}
            </strong>
            {suggestions.length > 0 ? (
              <>
                <span style={{ fontSize: '0.77rem', color: 'var(--ink-secondary)' }}>
                  {t('concordance.closest')}
                </span>
                <div className="xray-suggestions-row">
                  {suggestions.map((w) => (
                    <button
                      key={w}
                      type="button"
                      className="xray-suggestion-pill"
                      onClick={() => {
                        onChangeMode('english');
                        onSelectStrongs(null);
                        onChangeQuery(w);
                      }}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <span style={{ fontSize: '0.77rem', color: 'var(--ink-secondary)' }}>
                {t('concordance.try1')}
                <em>light</em>, <em>shepherd</em>
                {t('concordance.try2')}
                <em>אוֹר</em>, <em>hesed</em>
                {t('concordance.try3')}
                <em>λόγος</em>, <em>agape</em>
                {t('concordance.try4')}
                <em>H216</em>, <em>G3056</em>
                {t('concordance.try5')}
              </span>
            )}
          </div>
        )}

        {hasActiveQuery && !loading && !error && results.length > 0 && (
          <div className="xray-results-list" data-testid="xray-results-list">
            {results.map((item) => (
              <button
                key={`${item.bookId}-${item.chapter}-${item.verse}`}
                type="button"
                className="xray-verse-card"
                data-testid={`xray-verse-${item.bookId}-${item.chapter}-${item.verse}`}
                onClick={() => onJumpToVerse(item.bookId, item.chapter, item.verse)}
              >
                <div className="xray-verse-top">
                  <div className="xray-verse-ref-wrap">
                    <span
                      className={`xray-testament-dot ${
                        item.testament === 'OT' ? 'is-ot' : 'is-nt'
                      }`}
                    />
                    <span className="xray-verse-ref">
                      {localizeBookName(item.bookId, lang)} {item.chapter}:{item.verse}
                    </span>
                    {item.originalMatch && (
                      <span className="xray-verse-orig-chip">
                        <span className={isHebrewOrAramaic ? 'xray-rtl' : undefined}>
                          {item.originalMatch.orig}
                        </span>
                        <span style={{ color: 'var(--ink-secondary)', fontStyle: 'italic' }}>
                          {item.originalMatch.translit}
                        </span>
                      </span>
                    )}
                  </div>
                  <ChevronRight size={15} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
                </div>

                <p className="xray-verse-text">
                  {renderHighlightedText(item.text, item.matchRanges)}
                </p>
              </button>
            ))}

            {hasMore && (
              <button
                type="button"
                className="xray-load-more"
                disabled={hydratingMore}
                onClick={loadMore}
              >
                <span>
                  {hydratingMore
                    ? t('concordance.loadingVerses')
                    : t('concordance.loadMore', { shown: results.length, total: filteredCount.toLocaleString() })}
                </span>
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
