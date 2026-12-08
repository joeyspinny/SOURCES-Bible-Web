import React, { useEffect, useLayoutEffect, useState } from 'react';
import '../styles/bookOpening.css';

export interface BookPageTurnOverlayProps {
  direction: 'forward' | 'backward';
  bookName: string;
  onMidpoint: () => void;
  onComplete: () => void;
}

interface FolioBounds {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Physical, GPU-composited 3D parchment page-turn sweep between Book Overview and Read.
 * Aligns pixel-perfectly to the open `.book-folio-page` hinge on the interior binding
 * so the turning leaf peels back to reveal the live destination page underneath.
 */
export const BookPageTurnOverlay: React.FC<BookPageTurnOverlayProps> = ({
  direction,
  bookName,
  onMidpoint,
  onComplete,
}) => {
  const [bounds, setBounds] = useState<FolioBounds | null>(null);

  useLayoutEffect(() => {
    const measure = () => {
      const pageEl = document.querySelector('.book-folio-page') as HTMLElement | null;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (pageEl) {
        const r = pageEl.getBoundingClientRect();
        const clampedTop = Math.max(76, Math.min(r.top, vh - 260));
        const clampedBottom = Math.min(vh - 14, r.bottom);
        const clampedHeight = Math.max(360, clampedBottom - clampedTop);
        setBounds({
          top: clampedTop,
          left: r.left,
          width: r.width,
          height: clampedHeight,
        });
      } else {
        const w = Math.min(1080, vw - 64);
        setBounds({
          top: 88,
          left: (vw - w) / 2,
          width: w,
          height: Math.max(420, vh - 110),
        });
      }
    };
    measure();
  }, [direction]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      onMidpoint();
      const t = window.setTimeout(onComplete, 40);
      return () => window.clearTimeout(t);
    }

    // Physical book reveal timing:
    // - Forward (Overview -> Read): swap underlying page to Read right as the leaf lifts (70ms)
    //   so peeling the page from right-to-left literally uncovers the live Read text underneath.
    // - Backward (Read -> Overview): keep Read visible as the leaf sweeps from left-to-right,
    //   then swap underlying page to Overview as the leaf lands flat (580ms) before fading away.
    const swapDelay = direction === 'forward' ? 75 : 580;

    const midTimer = window.setTimeout(() => {
      onMidpoint();
    }, swapDelay);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, 780);

    return () => {
      window.clearTimeout(midTimer);
      window.clearTimeout(doneTimer);
    };
  }, [direction, onMidpoint, onComplete]);

  const frontTitle = direction === 'forward' ? 'Book Overview' : 'Book Overview';
  const backTitle = direction === 'forward' ? 'Scripture Reader' : 'Scripture Reader';

  const stageStyle: React.CSSProperties | undefined = bounds
    ? {
        top: `${bounds.top}px`,
        left: `${bounds.left}px`,
        width: `${bounds.width}px`,
        height: `${bounds.height}px`,
      }
    : undefined;

  return (
    <div
      className={`bpt-overlay dir-${direction}`}
      aria-hidden="true"
      data-testid="book-page-turn-overlay"
      data-direction={direction}
    >
      <div className="bpt-stage" style={stageStyle}>
        {/* Soft cast shadow sweeping across the live page underneath */}
        <div className="bpt-under-shadow" />

        {/* The physical 3D parchment leaf hinged cleanly at the left interior binding */}
        <div className="bpt-sheet">
          <div className="bpt-face bpt-front">
            <div className="bpt-fold-sheen" />
            <div className="bpt-sheet-header">
              <span>{bookName}</span>
              <span>{frontTitle}</span>
            </div>
            <div className="bpt-sheet-ornament" />
            <div className="bpt-sheet-columns">
              <div className="bpt-sheet-lines">
                <span style={{ width: '58%', height: 18, marginBottom: 6 }} />
                <span style={{ width: '92%' }} />
                <span style={{ width: '86%' }} />
                <span style={{ width: '94%' }} />
                <span style={{ width: '78%' }} />
                <span style={{ width: '88%' }} />
                <span style={{ width: '66%' }} />
                <span style={{ width: '90%', marginTop: 14 }} />
                <span style={{ width: '82%' }} />
                <span style={{ width: '74%' }} />
              </div>
              <div className="bpt-sheet-lines">
                <span style={{ width: '48%', height: 14, marginBottom: 8 }} />
                <span style={{ width: '88%' }} />
                <span style={{ width: '95%' }} />
                <span style={{ width: '76%' }} />
                <span style={{ width: '84%' }} />
                <span style={{ width: '62%' }} />
              </div>
            </div>
            <div className="bpt-fore-edge" />
          </div>

          <div className="bpt-face bpt-back">
            <div className="bpt-fold-sheen" />
            <div className="bpt-sheet-header">
              <span>{backTitle}</span>
              <span>{bookName}</span>
            </div>
            <div className="bpt-sheet-ornament" />
            <div className="bpt-sheet-lines">
              <span style={{ width: '62%', height: 16, marginBottom: 6 }} />
              <span style={{ width: '90%' }} />
              <span style={{ width: '84%' }} />
              <span style={{ width: '93%' }} />
              <span style={{ width: '79%' }} />
              <span style={{ width: '71%' }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
