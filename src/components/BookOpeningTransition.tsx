import React, { useEffect, useMemo, useState } from 'react';
import type { BookAnalysis } from '../types/bible';
import { getBookBindingPalette, toRomanNumeral } from '../constants/bookBindings';
import { buildGoldFoilSvgString, getBookHologram } from '../data/holograms';
import '../styles/bookOpening.css';

export interface BookOpeningTransitionProps {
  book: BookAnalysis;
  onRevealOverview: () => void;
  onComplete: () => void;
}

type OpenPhase = 'spine' | 'cover' | 'open' | 'expand';

export const BookOpeningTransition: React.FC<BookOpeningTransitionProps> = ({
  book,
  onRevealOverview,
  onComplete,
}) => {
  const palette = getBookBindingPalette(book);
  const hologram = getBookHologram(book.id);
  const [phase, setPhase] = useState<OpenPhase>('spine');

  const goldSvgMarkup = useMemo(
    () => (hologram ? buildGoldFoilSvgString(hologram, 'open-cover') : null),
    [hologram]
  );

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      onRevealOverview();
      const t = window.setTimeout(onComplete, 60);
      return () => window.clearTimeout(t);
    }

    // Phase 1: Immediately transition from spine tilt -> gleaming 24k gold front cover
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setPhase('cover');
      });
    });

    // Phase 2: Swing front leather cover & vellum flyleaf open to reveal two-page spread
    const openTimer = window.setTimeout(() => {
      setPhase('open');
    }, 440);

    // Phase 3: Mount live Open-Folio Overview underneath and smoothly expand right-hand page into it
    const expandTimer = window.setTimeout(() => {
      onRevealOverview();
      setPhase('expand');
    }, 960);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, 1340);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(openTimer);
      window.clearTimeout(expandTimer);
      window.clearTimeout(doneTimer);
    };
  }, [book.id, onRevealOverview, onComplete]);

  const cssVars = {
    '--bo-leather': palette.leather,
    '--bo-leather-dark': palette.leatherDark,
    '--bo-leather-hi': palette.leatherHighlight,
    '--bo-gold': palette.gold,
    '--bo-gold-bright': palette.goldBright,
    '--bo-headband': palette.headband,
  } as React.CSSProperties;

  return (
    <div
      className={`bo-backdrop phase-${phase}`}
      style={cssVars}
      aria-hidden="true"
      data-testid="book-opening-transition"
      data-phase={phase}
    >
      <div className="bo-stage">
        <div className="bo-book">
          {/* Back leather board & right-hand illuminated Overview page */}
          <div className="bo-back-board">
            <div className="bo-page-stack" />
            <div className="bo-right-page">
              <div className="bo-page-gutter" />
              <div className="bo-page-inner">
                <div className="bo-page-eyebrow">
                  Overview · Book {book.order} of 66 ·{' '}
                  {book.testament === 'OT' ? 'Old Testament' : 'New Testament'}
                </div>
                <div className="bo-page-title font-serif">{book.name}</div>
                <div className="bo-page-rule" />
                {goldSvgMarkup && (
                  <div
                    className="bo-page-watermark"
                    dangerouslySetInnerHTML={{ __html: goldSvgMarkup }}
                  />
                )}
                <div className="bo-page-lines">
                  <span style={{ width: '88%' }} />
                  <span style={{ width: '74%' }} />
                  <span style={{ width: '81%' }} />
                  <span style={{ width: '62%' }} />
                </div>
              </div>
            </div>
          </div>

          {/* 3D Ribbed Collector's Leather Spine */}
          <div className="bo-spine">
            <span className="bo-spine-rib" style={{ top: '13%' }} />
            <span className="bo-spine-rib" style={{ top: '28%' }} />
            <span className="bo-spine-rib" style={{ top: '56%' }} />
            <span className="bo-spine-rib" style={{ top: '74%' }} />
            <span className="bo-spine-rib" style={{ top: '87%' }} />
            <span className="bo-spine-roman">{toRomanNumeral(book.order)}</span>
            <span className="bo-spine-label">{book.name}</span>
          </div>

          {/* Turning translucent vellum flyleaf */}
          <div className="bo-flyleaf" />

          {/* Hinged Front Leather Cover with Embossed 24k Gold Conceptual Artwork */}
          <div className="bo-front-cover">
            <div className="bo-front-face">
              <div className="bo-cover-border">
                <div className="bo-cover-inner-border">
                  <div className="bo-cover-roman">LIBER {toRomanNumeral(book.order)}</div>
                  <div className="bo-cover-title font-serif">{book.name}</div>
                  <div className="bo-cover-rule" />

                  <div className="bo-cover-medallion">
                    {goldSvgMarkup && (
                      <div
                        className="bo-cover-svg-wrap"
                        dangerouslySetInnerHTML={{ __html: goldSvgMarkup }}
                      />
                    )}
                  </div>

                  {hologram && <div className="bo-cover-motif">{hologram.title}</div>}
                </div>
              </div>
              <div className="bo-gold-sheen" />
            </div>

            {/* Inside Front Cover (Endpaper) visible once cover swings open */}
            <div className="bo-inside-front">
              <div className="bo-endpaper-frame">
                <span className="bo-endpaper-exlibris">EX LIBRIS · SOURCES BIBLE</span>
                <span className="bo-endpaper-vol">
                  Volume {toRomanNumeral(book.order)} · {book.category}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
