import React, { useMemo, useState } from 'react';
import { useLanguage } from '../i18n';
import { BookOpen, X } from 'lucide-react';
import type {
  BookAnalysis,
  Manuscript,
  ManuscriptTradition,
} from '../types/bible';
import { getTraditionColor } from '../constants/traditions';
import { localizeTestament } from '../i18n/bibleBooks';
import { Bible3DScene } from './Bible3DScene';
import '../styles/continuousStage.css';

export interface ContinuousBibleStageProps {
  books: BookAnalysis[];
  manuscripts: Manuscript[];
  selectedBookId: string | null;
  selectedTradition: ManuscriptTradition | null;
  selectedCollectionId?: string | null;
  searchQuery: string;
  testamentFilter: 'ALL' | 'OT' | 'NT';
  onSelectBook: (bookId: string | null) => void;
  onSelectTradition: (tradition: ManuscriptTradition | null) => void;
  onSelectCollection?: (collectionId: string | null) => void;
  onOpenBook: (bookId: string) => void;
  exploreMode?: 'visual' | 'table';
  onChangeExploreMode?: (mode: 'visual' | 'table') => void;
  paused?: boolean;
  tourHighlightBookId?: string | null;
  heatmapCounts?: Record<string, number> | null;
  heatmapLabel?: string | null;
  heatmapMode?: string | null;
  onClearHeatmap?: () => void;
  onOpenXRayBook?: (bookId: string) => void;
}

export const ContinuousBibleStage: React.FC<ContinuousBibleStageProps> = ({
  books,
  manuscripts,
  selectedBookId,
  selectedTradition,
  selectedCollectionId,
  searchQuery,
  testamentFilter,
  onSelectBook,
  onSelectTradition,
  onSelectCollection,
  onOpenBook,
  exploreMode = 'visual',
  onChangeExploreMode,
  paused = false,
  tourHighlightBookId = null,
  heatmapCounts = null,
  heatmapLabel = null,
  heatmapMode = null,
  onClearHeatmap,
  onOpenXRayBook,
}) => {
  const { t, lang } = useLanguage();
  const [hoveredBookId, setHoveredBookId] = useState<string | null>(null);

  const booksById = useMemo(() => {
    const map = new Map<string, BookAnalysis>();
    for (const b of books) map.set(b.id, b);
    return map;
  }, [books]);

  const selectedBook = selectedBookId ? booksById.get(selectedBookId) ?? null : null;

  return (
    <div className="cbs-root">
      {/* Persistent Live Canon 3D Stage — stays zoomed out so all source lines stay visible */}
      <div className={`cbs-3d-layer ${!selectedBook ? 'is-depth-1' : ''}`}>
        <Bible3DScene
          books={books}
          manuscripts={manuscripts}
          selectedBookId={selectedBookId}
          hoveredBookId={hoveredBookId}
          testamentFilter={testamentFilter}
          searchQuery={searchQuery}
          selectedTradition={selectedTradition}
          selectedCollectionId={selectedCollectionId}
          onSelectBook={onSelectBook}
          onHoverBook={setHoveredBookId}
          onEnterBook={(bookId) => onOpenBook(bookId)}
          onSelectTradition={onSelectTradition}
          onSelectCollection={onSelectCollection}
          onZoomIntoBook={(bookId) => onOpenBook(bookId)}
          isDivingIntoBook={false}
          exploreMode={exploreMode}
          onChangeExploreMode={onChangeExploreMode}
          paused={paused}
          tourHighlightBookId={tourHighlightBookId}
          heatmapCounts={heatmapCounts}
          heatmapLabel={heatmapLabel}
          heatmapMode={heatmapMode}
          onClearHeatmap={onClearHeatmap}
          onOpenXRayBook={onOpenXRayBook}
        />
      </div>

      {/* Sleek Bottom Book Bar — Oldest Witness, Median Age, Source Basis & Single "Open Book ->" CTA */}
      {selectedBook && (
        <aside
          className="cbs-book-dock"
          aria-label={t('cbs.quickPreview', { name: selectedBook.name })}
          data-testid="cbs-book-dock"
        >
          <div className="cbs-book-dock-title-col">
            <div className="eyebrow" style={{ fontSize: '0.64rem' }}>
              #{selectedBook.order} · {localizeTestament(selectedBook.testament, lang)} · {selectedBook.category}
            </div>
            <h2 className="font-serif cbs-book-dock-title">{selectedBook.name}</h2>
          </div>

          <div className="cbs-book-dock-stats">
            <div className="cbs-dock-stat">
              <div className="eyebrow" style={{ fontSize: '0.62rem' }}>
                {t('cbs.oldestWitness')}
              </div>
              <div className="font-serif cbs-dock-stat-val">
                {t('cbs.yrs', { n: Math.round(selectedBook.oldestSourceAgeYears).toLocaleString() })}
              </div>
              <div className="cbs-dock-stat-sub">{selectedBook.oldestSourceDateDisplay}</div>
            </div>

            <div className="cbs-dock-stat">
              <div className="eyebrow" style={{ fontSize: '0.62rem' }}>
                {t('cbs.medianAge')}
              </div>
              <div className="font-serif cbs-dock-stat-val">
                {t('cbs.yrs', { n: Math.round(selectedBook.medianOldestSourceAgeYears).toLocaleString() })}
              </div>
              <div className="cbs-dock-stat-sub">
                {selectedBook.chapterCount} {selectedBook.chapterCount === 1 ? t('cbs.chapterOne') : t('cbs.chapterMany')}
              </div>
            </div>
          </div>

          <div className="cbs-book-dock-basis">
            <div className="eyebrow" style={{ fontSize: '0.62rem', marginBottom: 5 }}>
              {t('cbs.sourceBasis')}
            </div>
            <div className="breakdown-bar" style={{ height: 7, marginBottom: 6 }}>
              {selectedBook.sourcePercentages.map((item) => (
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
            <div className="cbs-dock-basis-items">
              {selectedBook.sourcePercentages.map((item) => {
                const isTradition = item.tradition !== 'editorial_assumption';
                return isTradition ? (
                  <button
                    key={item.key}
                    type="button"
                    className="cbs-dock-basis-chip"
                    onClick={() => onSelectTradition(item.tradition as ManuscriptTradition)}
                    title={t('cbs.learnAbout', { label: item.label })}
                  >
                    <span
                      className="legend-swatch"
                      style={{ backgroundColor: getTraditionColor(item.tradition) }}
                    />
                    <span>{item.label}</span>
                    <strong className="font-mono">{item.percentage}%</strong>
                  </button>
                ) : (
                  <span key={item.key} className="cbs-dock-basis-chip is-static">
                    <span
                      className="legend-swatch"
                      style={{ backgroundColor: getTraditionColor(item.tradition) }}
                    />
                    <span>{item.label}</span>
                    <strong className="font-mono">{item.percentage}%</strong>
                  </span>
                );
              })}
            </div>
          </div>

          <div className="cbs-book-dock-actions">
            <button
              type="button"
              className="btn-archival btn-archival-primary cbs-book-dock-cta"
              onClick={() => onOpenBook(selectedBook.id)}
              data-testid="cbs-open-book-btn"
            >
              <BookOpen size={15} />
              <span>{t('cbs.openBook')}</span>
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onSelectBook(null)}
              aria-label={t('cbs.deselectBook')}
              title={t('cbs.close')}
            >
              <X size={16} />
            </button>
          </div>
        </aside>
      )}
    </div>
  );
};
