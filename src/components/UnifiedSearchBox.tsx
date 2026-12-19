import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../i18n';
import {
  BIBLE_BOOKS_I18N,
  localizeTestament,
  localizeTradition,
} from '../i18n/bibleBooks';
import { ArrowRight, BookOpen, CornerDownLeft, ScrollText, Search, Sparkles, X } from 'lucide-react';
import { getTraditionColor } from '../constants/traditions';
import {
  useConcordancePreview,
  type ConcordanceMode,
  type UnifiedWordPreviewItem,
} from '../hooks/useConcordanceSearch';
import type { BookAnalysis, Manuscript } from '../types/bible';
import {
  normalizeUnifiedSearchText,
  parseDirectPassageQuery,
  searchBooks,
  searchManuscripts,
  type DirectPassageMatch,
} from '../utils/unifiedSearch';

export interface UnifiedSearchBoxProps {
  query: string;
  onChangeQuery: (q: string) => void;
  books: BookAnalysis[];
  booksById: Record<string, BookAnalysis>;
  manuscripts: Manuscript[];
  activeXRayLabel: string | null;
  concordanceOpen: boolean;
  onCloseConcordance: () => void;
  onReopenConcordance: () => void;
  onClearXRay: () => void;
  onSelectBook: (bookId: string) => void;
  onJumpToPassage: (bookId: string, chapter: number, verse?: number) => void;
  onSelectManuscript: (manuscriptId: string) => void;
  onOpenConcordance: (opts: {
    query: string;
    mode: ConcordanceMode;
    strongsOverride?: string | null;
  }) => void;
}

type FlatDropdownAction =
  | {
      key: string;
      section: 'passages' | 'manuscripts' | 'words';
      run: () => void;
    };

const QUICK_START_CHIPS: Array<{
  id: string;
  label: string;
  tag: string;
  isRtl?: boolean;
  kind: 'passage' | 'manuscript' | 'strongs';
  bookId?: string;
  chapter?: number;
  verse?: number;
  manuscriptId?: string;
  query?: string;
  strongsOverride?: string;
  mode?: ConcordanceMode;
}> = [
  {
    id: 'qs-isaiah-53-11',
    label: 'Isaiah 53:11',
    tag: 'Passage',
    kind: 'passage',
    bookId: 'isaiah',
    chapter: 53,
    verse: 11,
  },
  {
    id: 'qs-1qisa',
    label: '1QIsaᵃ',
    tag: 'Scroll',
    kind: 'manuscript',
    manuscriptId: '1qisa-a',
  },
  {
    id: 'qs-h216',
    label: 'אור H216',
    tag: 'Hebrew',
    kind: 'strongs',
    query: 'H216',
    strongsOverride: 'H0216',
    mode: 'strongs',
  },
  {
    id: 'qs-g3870',
    label: 'παρακαλέω G3870',
    tag: 'Greek',
    kind: 'strongs',
    query: 'G3870',
    strongsOverride: 'G3870',
    mode: 'strongs',
  },
];

const BILINGUAL_BOOK_LOOKUP: Map<string, string> = (() => {
  const map = new Map<string, string>();
  for (const b of BIBLE_BOOKS_I18N) {
    for (const alias of [b.id, b.enName, b.enAbbr, b.esName, b.esAbbr]) {
      const norm = normalizeUnifiedSearchText(alias).replace(/\./g, '').trim();
      if (norm) map.set(norm, b.id);
    }
  }
  return map;
})();

function parseBilingualPassageFallback(
  rawQuery: string,
  booksById: Record<string, BookAnalysis>,
): DirectPassageMatch | null {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;
  const m =
    /^([1-3]?\s*[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F.\s]*?)\s+(\d{1,3})(?:[:.\s]+(\d{1,3}))?(?:\s*[-–]\s*\d{1,3})?$/.exec(
      trimmed,
    );
  if (!m) return null;
  const rawBook = normalizeUnifiedSearchText(m[1]).replace(/\./g, '').trim();
  const chapter = Number.parseInt(m[2], 10);
  const verse = m[3] ? Number.parseInt(m[3], 10) : undefined;
  if (!Number.isFinite(chapter) || chapter < 1) return null;
  if (verse !== undefined && (!Number.isFinite(verse) || verse < 1 || verse > 176)) return null;

  let bookId = BILINGUAL_BOOK_LOOKUP.get(rawBook) ?? null;
  if (!bookId && rawBook.length >= 3) {
    const candidates = BIBLE_BOOKS_I18N.filter(
      (b) =>
        normalizeUnifiedSearchText(b.esName).startsWith(rawBook) ||
        normalizeUnifiedSearchText(b.enName).startsWith(rawBook),
    );
    if (candidates.length === 1) bookId = candidates[0].id;
  }
  if (!bookId) return null;
  const book = booksById[bookId];
  if (!book || chapter > book.chapterCount) return null;
  return {
    book,
    chapter,
    verse,
    label: verse !== undefined ? `${book.name} ${chapter}:${verse}` : `${book.name} ${chapter}`,
  };
}

export const UnifiedSearchBox: React.FC<UnifiedSearchBoxProps> = ({
  query,
  onChangeQuery,
  books,
  booksById,
  manuscripts,
  activeXRayLabel,
  concordanceOpen,
  onCloseConcordance,
  onReopenConcordance,
  onClearXRay,
  onSelectBook,
  onJumpToPassage,
  onSelectManuscript,
  onOpenConcordance,
}) => {
  const { t, lang } = useLanguage();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const trimmed = query.trim();

  const directPassage: DirectPassageMatch | null = useMemo(
    () =>
      parseDirectPassageQuery(trimmed, books, booksById) ??
      parseBilingualPassageFallback(trimmed, booksById),
    [trimmed, books, booksById],
  );

  const bookMatches = useMemo(() => {
    if (!trimmed) return [];
    const results = searchBooks(trimmed, books, 4);
    const seen = new Set(results.map((b) => b.id));
    if (results.length < 4) {
      const q = normalizeUnifiedSearchText(trimmed);
      for (const entry of BIBLE_BOOKS_I18N) {
        if (seen.has(entry.id)) continue;
        const enN = normalizeUnifiedSearchText(entry.enName);
        const esN = normalizeUnifiedSearchText(entry.esName);
        const enA = normalizeUnifiedSearchText(entry.enAbbr);
        const esA = normalizeUnifiedSearchText(entry.esAbbr);
        if (
          enN.includes(q) ||
          esN.includes(q) ||
          enA === q ||
          esA === q
        ) {
          const book = booksById[entry.id];
          if (book) {
            results.push(book);
            seen.add(entry.id);
            if (results.length >= 4) break;
          }
        }
      }
    }
    if (directPassage) {
      return results.filter((b) => b.id !== directPassage.book.id).slice(0, 2);
    }
    return results;
  }, [trimmed, books, booksById, directPassage]);

  const manuscriptMatches = useMemo(() => {
    if (!trimmed || directPassage?.verse !== undefined) return [];
    return searchManuscripts(trimmed, manuscripts, 4);
  }, [trimmed, manuscripts, directPassage]);

  const shouldPreviewWords = Boolean(trimmed) && !directPassage?.verse;
  const { items: wordPreviewItems, loading: wordPreviewLoading } = useConcordancePreview(
    trimmed,
    dropdownOpen && shouldPreviewWords,
  );

  const showXRayActionRow =
    Boolean(trimmed) &&
    !directPassage?.verse &&
    (trimmed.length >= 2 || /[\u0590-\u05FF\u0370-\u03FF\u1F00-\u1FFF]/.test(trimmed));

  // Build flat action list for keyboard ArrowUp/ArrowDown/Enter navigation
  const flatActions = useMemo<FlatDropdownAction[]>(() => {
    if (!trimmed) return [];
    const list: FlatDropdownAction[] = [];

    if (directPassage) {
      list.push({
        key: `passage:${directPassage.book.id}:${directPassage.chapter}:${directPassage.verse ?? 0}`,
        section: 'passages',
        run: () => {
          onJumpToPassage(directPassage.book.id, directPassage.chapter, directPassage.verse);
          setDropdownOpen(false);
          onChangeQuery('');
        },
      });
    }

    for (const book of bookMatches) {
      list.push({
        key: `book:${book.id}`,
        section: 'passages',
        run: () => {
          onSelectBook(book.id);
          setDropdownOpen(false);
          onChangeQuery('');
        },
      });
    }

    for (const ms of manuscriptMatches) {
      list.push({
        key: `ms:${ms.id}`,
        section: 'manuscripts',
        run: () => {
          onSelectManuscript(ms.id);
          setDropdownOpen(false);
          onChangeQuery('');
        },
      });
    }

    for (const item of wordPreviewItems) {
      list.push({
        key: `word:${item.id}`,
        section: 'words',
        run: () => {
          onOpenConcordance({
            query: item.queryToRun,
            mode: item.modeToRun,
            strongsOverride: item.strongsOverride ?? null,
          });
          setDropdownOpen(false);
          onChangeQuery('');
        },
      });
    }

    if (showXRayActionRow) {
      list.push({
        key: 'xray-action',
        section: 'words',
        run: () => {
          onOpenConcordance({
            query: trimmed,
            mode: 'all',
            strongsOverride: null,
          });
          setDropdownOpen(false);
          onChangeQuery('');
        },
      });
    }

    return list;
  }, [
    trimmed,
    directPassage,
    bookMatches,
    manuscriptMatches,
    wordPreviewItems,
    showXRayActionRow,
    onJumpToPassage,
    onSelectBook,
    onSelectManuscript,
    onOpenConcordance,
    onChangeQuery,
  ]);

  // Reset active highlight to top result whenever query or result list changes
  useEffect(() => {
    setActiveIndex(0);
  }, [trimmed, flatActions.length]);

  // Close dropdown on outside pointer down
  useEffect(() => {
    if (!dropdownOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [dropdownOpen]);

  // Scroll highlighted keyboard item into view
  useEffect(() => {
    if (!dropdownOpen || !listRef.current) return;
    const activeEl = listRef.current.querySelector('[data-active="true"]') as HTMLElement | null;
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, dropdownOpen]);

  // Global keyboard shortcuts: "/" and Cmd/Ctrl+K focus the ONE unified search box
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
        inputRef.current?.focus();
        inputRef.current?.select();
        setDropdownOpen(true);
        return;
      }

      if (e.key === '/' && !isInputFocused && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        inputRef.current?.focus();
        setDropdownOpen(true);
        return;
      }

      if (e.key === 'Escape') {
        if (dropdownOpen) {
          e.preventDefault();
          setDropdownOpen(false);
          inputRef.current?.blur();
          return;
        }
        if (concordanceOpen) {
          if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
          e.preventDefault();
          onCloseConcordance();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dropdownOpen, concordanceOpen, onCloseConcordance]);

  const executeItemAt = useCallback(
    (idx: number) => {
      const action = flatActions[idx];
      if (action) {
        action.run();
        inputRef.current?.blur();
        return;
      }
      if (trimmed) {
        if (directPassage) {
          onJumpToPassage(directPassage.book.id, directPassage.chapter, directPassage.verse);
        } else {
          onOpenConcordance({ query: trimmed, mode: 'all', strongsOverride: null });
        }
        setDropdownOpen(false);
        onChangeQuery('');
        inputRef.current?.blur();
      }
    },
    [flatActions, trimmed, directPassage, onJumpToPassage, onOpenConcordance, onChangeQuery],
  );

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (!dropdownOpen) {
        setDropdownOpen(true);
        return;
      }
      if (flatActions.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % flatActions.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      if (!dropdownOpen) {
        setDropdownOpen(true);
        return;
      }
      if (flatActions.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + flatActions.length) % flatActions.length);
      }
      return;
    }

    if (e.key === 'Enter') {
      if (!trimmed) return;
      e.preventDefault();
      executeItemAt(activeIndex);
      return;
    }

    if (e.key === 'Escape') {
      if (dropdownOpen) {
        e.preventDefault();
        e.stopPropagation();
        setDropdownOpen(false);
        inputRef.current?.blur();
      }
    }
  };

  const handleQuickChipClick = (chip: (typeof QUICK_START_CHIPS)[number]) => {
    if (chip.kind === 'passage' && chip.bookId && chip.chapter) {
      onJumpToPassage(chip.bookId, chip.chapter, chip.verse);
    } else if (chip.kind === 'manuscript' && chip.manuscriptId) {
      onSelectManuscript(chip.manuscriptId);
    } else if (chip.kind === 'strongs' && chip.query) {
      onOpenConcordance({
        query: chip.query,
        mode: chip.mode ?? 'strongs',
        strongsOverride: chip.strongsOverride ?? null,
      });
    }
    setDropdownOpen(false);
    onChangeQuery('');
    inputRef.current?.blur();
  };

  const renderWordSubtitle = (item: UnifiedWordPreviewItem): string => {
    const usesWord =
      item.kind === 'strongs'
        ? `${item.occurrenceCount.toLocaleString()} ${item.occurrenceCount === 1 ? 'occurrence' : 'occurrences'}`
        : `${item.occurrenceCount.toLocaleString()} ${item.occurrenceCount === 1 ? 'verse' : 'verses'}`;
    const booksWord = `${item.bookCount.toLocaleString()} ${item.bookCount === 1 ? 'book' : 'books'}`;
    return `${usesWord} across ${booksWord}`;
  };

  let runningFlatIndex = -1;
  const nextFlatIndex = () => {
    runningFlatIndex += 1;
    return runningFlatIndex;
  };

  const hasSectionA = Boolean(directPassage) || bookMatches.length > 0;
  const hasSectionB = manuscriptMatches.length > 0;
  const hasSectionC = wordPreviewItems.length > 0 || showXRayActionRow;

  return (
    <div
      className="unified-search-wrap"
      ref={containerRef}
      data-testid="unified-search-container"
    >
      <div className={`unified-search-field ${dropdownOpen ? 'is-open' : ''}`}>
        <Search size={14} className="unified-search-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          className="unified-search-input"
          data-testid="unified-search-input"
          value={query}
          onFocus={() => setDropdownOpen(true)}
          onChange={(e) => {
            onChangeQuery(e.target.value);
            setDropdownOpen(true);
          }}
          onKeyDown={handleInputKeyDown}
          placeholder={t('search.placeholder')}
          aria-label={t('search.aria')}
          aria-expanded={dropdownOpen}
          aria-autocomplete="list"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
        {query ? (
          <button
            type="button"
            className="unified-search-clear"
            data-testid="unified-search-clear"
            onClick={() => {
              onChangeQuery('');
              inputRef.current?.focus();
              setDropdownOpen(true);
            }}
            aria-label={t('search.clear')}
            title={t('search.clear')}
          >
            <X size={13} />
          </button>
        ) : (
          <kbd className="unified-search-kbd" aria-hidden="true" title={t('search.kbdHint')}>
            /
          </kbd>
        )}
      </div>

      {activeXRayLabel && (
        <div className="unified-xray-pill" data-testid="unified-xray-active-pill">
          <button
            type="button"
            className="unified-xray-pill-open"
            onClick={onReopenConcordance}
            title={t('search.openXray')}
          >
            <span className="b3d-xray-dot" aria-hidden="true" />
            <span>X-Ray: {activeXRayLabel}</span>
          </button>
          <button
            type="button"
            className="unified-xray-pill-clear"
            data-testid="unified-xray-clear-btn"
            onClick={onClearXRay}
            aria-label={t('search.clearXrayAria')}
            title={t('search.clearXray')}
          >
            <X size={11} />
          </button>
        </div>
      )}

      {dropdownOpen && (
        <div
          className="unified-search-dropdown"
          ref={listRef}
          role="listbox"
          aria-label={t('search.results')}
          data-testid="unified-search-dropdown"
        >
          {!trimmed ? (
            <div className="unified-quickstart" data-testid="unified-search-quickstart">
              <div className="unified-quickstart-head">
                <span>{t('search.quickstart')}</span>
                <span className="unified-quickstart-keys">⌘K · /</span>
              </div>
              <div className="unified-quickstart-chips">
                {QUICK_START_CHIPS.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    className="unified-quickstart-chip"
                    data-testid={chip.id}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleQuickChipClick(chip)}
                  >
                    <span className="unified-quickstart-label">{chip.label}</span>
                    <span className="unified-quickstart-tag">{chip.tag}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {hasSectionA && (
                <div className="unified-section" data-testid="unified-section-passages">
                  <div className="unified-section-label">{t('search.sectionBooks')}</div>

                  {directPassage && (() => {
                    const idx = nextFlatIndex();
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key="direct-passage"
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        data-active={isActive ? 'true' : undefined}
                        data-testid="unified-result-passage"
                        className={`unified-item is-passage ${isActive ? 'is-active' : ''}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => executeItemAt(idx)}
                      >
                        <div className="unified-item-icon is-passage">
                          <BookOpen size={14} />
                        </div>
                        <div className="unified-item-body">
                          <div className="unified-item-title-row">
                            <span className="unified-item-title font-serif">{directPassage.label}</span>
                            <span className="unified-item-badge is-gold">
                              {directPassage.verse !== undefined
                                ? lang === 'es'
                                  ? 'Ir al versículo'
                                  : 'Direct Verse Jump'
                                : lang === 'es'
                                  ? 'Ir al capítulo'
                                  : 'Chapter Jump'}
                            </span>
                          </div>
                          <div className="unified-item-sub">
                            {localizeTestament(directPassage.book.testament, lang)} ·{' '}
                            {lang === 'es' ? 'Testigo más antiguo' : 'Oldest witness'}{' '}
                            {directPassage.book.oldestSourceDateDisplay}
                          </div>
                        </div>
                        <span className="unified-item-enter" aria-hidden="true">
                          <CornerDownLeft size={12} />
                        </span>
                      </button>
                    );
                  })()}

                  {bookMatches.map((book) => {
                    const idx = nextFlatIndex();
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={book.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        data-active={isActive ? 'true' : undefined}
                        data-testid={`unified-result-book-${book.id}`}
                        className={`unified-item ${isActive ? 'is-active' : ''}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => executeItemAt(idx)}
                      >
                        <div className="unified-item-icon">
                          <BookOpen size={14} />
                        </div>
                        <div className="unified-item-body">
                          <div className="unified-item-title-row">
                            <span className="unified-item-title font-serif">{book.name}</span>
                            <span className="unified-item-badge">
                              {localizeTestament(book.testament, lang)}
                            </span>
                          </div>
                          <div className="unified-item-sub">
                            {book.category} · {book.chapterCount}{' '}
                            {lang === 'es'
                              ? book.chapterCount === 1
                                ? 'cap.'
                                : 'caps.'
                              : book.chapterCount === 1
                                ? 'ch'
                                : 'chs'}{' '}
                            · {lang === 'es' ? 'Testigo más antiguo' : 'Oldest witness'}{' '}
                            {book.oldestSourceDateDisplay}
                          </div>
                        </div>
                        <ArrowRight size={13} className="unified-item-arrow" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              )}

              {hasSectionB && (
                <div className="unified-section" data-testid="unified-section-manuscripts">
                  <div className="unified-section-label">{t('search.sectionManuscripts')}</div>
                  {manuscriptMatches.map((ms) => {
                    const idx = nextFlatIndex();
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={ms.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        data-active={isActive ? 'true' : undefined}
                        data-testid={`unified-result-ms-${ms.id}`}
                        className={`unified-item ${isActive ? 'is-active' : ''}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => executeItemAt(idx)}
                      >
                        <div
                          className="unified-item-icon"
                          style={{ color: getTraditionColor(ms.tradition) }}
                        >
                          <ScrollText size={14} />
                        </div>
                        <div className="unified-item-body">
                          <div className="unified-item-title-row">
                            <span className="unified-item-title font-serif">{ms.name}</span>
                            <span className="unified-siglum-badge">{ms.siglum}</span>
                          </div>
                          <div className="unified-item-sub">
                            {localizeTradition(ms.tradition, lang)} · {ms.dateDisplay} · {ms.language}
                          </div>
                        </div>
                        <ArrowRight size={13} className="unified-item-arrow" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              )}

              {hasSectionC && (
                <div className="unified-section" data-testid="unified-section-words">
                  <div className="unified-section-label">
                    <span>{t('search.sectionWords')}</span>
                    {wordPreviewLoading && <span className="unified-section-status">{t('search.searching')}</span>}
                  </div>

                  {wordPreviewItems.map((item) => {
                    const idx = nextFlatIndex();
                    const isActive = idx === activeIndex;
                    const isHeb = item.language === 'Hebrew';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        data-active={isActive ? 'true' : undefined}
                        data-testid={
                          item.strongsDisplay
                            ? `unified-result-word-${item.strongsDisplay}`
                            : `unified-result-word-${item.englishWord ?? item.id}`
                        }
                        className={`unified-item ${isActive ? 'is-active' : ''}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => executeItemAt(idx)}
                      >
                        <div className="unified-item-icon is-gold">
                          <Sparkles size={14} />
                        </div>
                        <div className="unified-item-body">
                          <div className="unified-item-title-row">
                            {item.kind === 'strongs' ? (
                              <>
                                <span
                                  className={`unified-item-title ${isHeb ? 'xray-rtl' : ''}`}
                                  style={{ fontSize: isHeb ? '1.02rem' : '0.93rem', fontWeight: 600 }}
                                >
                                  {item.orig}
                                </span>
                                {item.strongsDisplay && (
                                  <span className="unified-strongs-badge">{item.strongsDisplay}</span>
                                )}
                                {item.translit && (
                                  <span className="unified-translit">{item.translit}</span>
                                )}
                              </>
                            ) : (
                              <>
                                <span className="unified-item-title" style={{ fontWeight: 600 }}>
                                  {item.kind === 'suggestion'
                                    ? `Did you mean "${item.englishWord}"?`
                                    : `"${item.englishWord}"`}
                                </span>
                                <span className="unified-item-badge">BSB English</span>
                              </>
                            )}
                          </div>
                          <div className="unified-item-sub">
                            {renderWordSubtitle(item)}
                            {item.gloss ? ` · “${item.gloss}”` : ''}
                          </div>
                        </div>
                        <ArrowRight size={13} className="unified-item-arrow" aria-hidden="true" />
                      </button>
                    );
                  })}

                  {showXRayActionRow && (() => {
                    const idx = nextFlatIndex();
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key="xray-action"
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        data-active={isActive ? 'true' : undefined}
                        data-testid="unified-search-xray-action"
                        className={`unified-item is-xray-action ${isActive ? 'is-active' : ''}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => executeItemAt(idx)}
                      >
                        <div className="unified-item-icon is-gold">
                          <Sparkles size={14} />
                        </div>
                        <div className="unified-item-body">
                          <div className="unified-item-title-row">
                            <span className="unified-xray-action-text">
                              X-Ray &lsquo;{trimmed}&rsquo; across all 66 books →
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })()}
                </div>
              )}

              {!hasSectionA && !hasSectionB && !hasSectionC && (
                <div className="unified-empty">
                  {t('search.empty1')} <em>John 3:16</em>{t('search.empty2')}<em>1QIsa</em>{t('search.empty3')}
                  (<em>{t('search.emptyWord')}</em>, <em>G3870</em>).
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
