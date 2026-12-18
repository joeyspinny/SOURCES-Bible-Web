import React, { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../i18n';
import type { BookAnalysis } from '../types/bible';
import { getBookBindingPalette, toRomanNumeral } from '../constants/bookBindings';
import { buildGoldFoilSvgString, getBookHologram } from '../data/holograms';
import '../styles/bookOpening.css';

export interface BookOpeningTransitionProps {
  book: BookAnalysis;
  direction: 'open' | 'close';
  onMidpoint: () => void;
  onComplete: () => void;
}

type TransitionPhase = 'spine' | 'cover' | 'cover-hold' | 'open' | 'expand' | 'closing-fade';

export const BookOpeningTransition: React.FC<BookOpeningTransitionProps> = ({
  book,
  direction,
  onMidpoint,
  onComplete,
}) => {
  const palette = getBookBindingPalette(book);
  const hologram = getBookHologram(book.id);
  const { t } = useLanguage();

  // Opening starts tilted toward spine; closing starts open over the folio page
  const [phase, setPhase] = useState<TransitionPhase>(() =>
    direction === 'open' ? 'spine' : 'expand'
  );

  const goldSvgMarkup = useMemo(
    () => (hologram ? buildGoldFoilSvgString(hologram, `book-${direction}`) : null),
    [hologram, direction]
  );

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      onMidpoint();
      const t = window.setTimeout(onComplete, 60);
      return () => window.clearTimeout(t);
    }

    const timers: number[] = [];
    let raf1 = 0;
    let raf2 = 0;

    if (direction === 'open') {
      // 1. Immediately rotate smoothly from ribbed spine -> gleaming 24k gold cover (0 -> 620ms)
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setPhase('cover');
        });
      });

      // 2. Hold calmly on the gleaming cover (620ms -> 1240ms) with subtle sheen so user really sees the artwork
      timers.push(
        window.setTimeout(() => {
          setPhase('cover-hold');
        }, 620)
      );

      // 3. Swing front leather cover & vellum flyleaf smoothly open (1240ms -> 1920ms)
      timers.push(
        window.setTimeout(() => {
          setPhase('open');
        }, 1240)
      );

      // 4. Mount live Open-Folio Overview underneath & dissolve smoothly into the open page (1920ms -> 2320ms)
      timers.push(
        window.setTimeout(() => {
          onMidpoint();
          setPhase('expand');
        }, 1920)
      );

      timers.push(
        window.setTimeout(() => {
          onComplete();
        }, 2340)
      );
    } else {
      // CLOSE ANIMATION: Return from open Overview/Read page -> swing cover shut -> show gold cover -> rotate to spine -> Canon
      // Immediately clear underlying book folio once overlay covers the screen
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setPhase('open');
        });
      });

      // Swap underlying page back to live 3D Canon while overlay scrim covers it
      timers.push(
        window.setTimeout(() => {
          onMidpoint();
        }, 160)
      );

      // Swing the front leather cover smoothly shut to display the gold cover (260ms -> 940ms)
      timers.push(
        window.setTimeout(() => {
          setPhase('cover');
        }, 260)
      );

      // Rotate closed volume back toward spine & fade smoothly back onto the shelf (1060ms -> 1580ms)
      timers.push(
        window.setTimeout(() => {
          setPhase('closing-fade');
        }, 1060)
      );

      timers.push(
        window.setTimeout(() => {
          onComplete();
        }, 1600)
      );
    }

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      for (const id of timers) window.clearTimeout(id);
    };
  }, [book.id, direction, onMidpoint, onComplete]);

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
      className={`bo-backdrop dir-${direction} phase-${phase}`}
      style={cssVars}
      aria-hidden="true"
      data-testid="book-opening-transition"
      data-direction={direction}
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
                  {t('bot.overviewOf', { order: book.order })}{' '}
                  {book.testament === 'OT' ? t('bot.ot') : t('bot.nt')}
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
                  {t('bot.volume', { roman: toRomanNumeral(book.order), category: book.category })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
