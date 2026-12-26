import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Compass } from 'lucide-react';
import '../styles/webOrientation.css';
import { useLanguage } from '../i18n';
import { useLocalizedNarrativeIntro } from '../i18n/localizedData';

export interface WebOrientationOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onStartTour?: () => void;
}

const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, [role="button"], [role="tab"]';

export function WebOrientationOverlay({
  isOpen,
  onClose,
  onStartTour,
}: WebOrientationOverlayProps): React.ReactElement | null {
  const { lang, setLang, t } = useLanguage();
  const { header: NARRATIVE_ESSAY_HEADER, chapters: NARRATIVE_ESSAY_CHAPTERS } =
    useLocalizedNarrativeIntro();
  const [introIndex, setIntroIndex] = useState<number>(0);
  const surfaceRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setIntroIndex(0);
  }, [isOpen]);

  const totalIntro = NARRATIVE_ESSAY_CHAPTERS.length;
  const clampedIntro = Math.max(0, Math.min(totalIntro - 1, introIndex));
  const isFirstIntro = clampedIntro === 0;
  const isLastIntro = clampedIntro === totalIntro - 1;

  const handleNext = useCallback(() => {
    if (!isLastIntro) {
      setIntroIndex((i) => Math.min(totalIntro - 1, i + 1));
    } else if (onStartTour) {
      onStartTour();
    } else {
      onClose();
    }
  }, [isLastIntro, onClose, onStartTour, totalIntro]);

  const handlePrev = useCallback(() => {
    if (!isFirstIntro) {
      setIntroIndex((i) => Math.max(0, i - 1));
    }
  }, [isFirstIntro]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (!isLastIntro) handleNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, isLastIntro, isOpen, onClose]);

  const handleSurfaceClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(INTERACTIVE_SELECTOR)) return;

      const rect = surfaceRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;

      const relX = (event.clientX - rect.left) / rect.width;
      if (relX < 0.28) {
        handlePrev();
      } else if (!isLastIntro) {
        handleNext();
      }
    },
    [handleNext, handlePrev, isLastIntro],
  );

  if (!isOpen) return null;

  const activeChapter = NARRATIVE_ESSAY_CHAPTERS[clampedIntro];

  return (
    <div
      className="wo-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('orient.dialogLabel')}
      data-testid="web-orientation-overlay"
      onClick={onClose}
    >
      <div className="wo-dialog" onClick={(e) => e.stopPropagation()}>
        {/* Top Header: Segmented Hairline Progress + Chapter Counter + Language + Skip */}
        <header className="wo-header">
          <div
            className="wo-progress-bar"
            style={{ gridTemplateColumns: `repeat(${totalIntro}, minmax(0, 1fr))` }}
            role="tablist"
            aria-label={t('orient.chapters')}
          >
            {Array.from({ length: totalIntro }).map((_, idx) => {
              const isActive = idx === clampedIntro;
              const isVisited = idx < clampedIntro;
              return (
                <button
                  key={`intro-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={t('orient.chapterAria', { n: idx + 1, title: NARRATIVE_ESSAY_CHAPTERS[idx]?.title ?? '' })}
                  className={`wo-progress-segment${isActive ? ' is-active' : ''}${
                    isVisited ? ' is-visited' : ''
                  }`}
                  onClick={() => setIntroIndex(idx)}
                >
                  <span className="wo-progress-fill" />
                </button>
              );
            })}
          </div>

          <div className="wo-header-row">
            <div className="wo-header-left">
              <span className="wo-counter" data-testid="web-orient-counter">
                {t('orient.counter', { roman: activeChapter.roman })} · {NARRATIVE_ESSAY_HEADER.eyebrow}
              </span>
            </div>

            <div className="wo-header-actions">
              <div
                className="lang-switcher wo-lang-switcher"
                role="group"
                aria-label={t('app.lang.label')}
                data-testid="orient-lang-switcher"
              >
                {(['en', 'es'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    className={`lang-btn ${lang === l ? 'is-active' : ''}`}
                    aria-pressed={lang === l}
                    onClick={() => setLang(l)}
                    lang={l}
                    title={l === 'en' ? 'English' : 'Español'}
                    data-testid={`orient-lang-${l}`}
                  >
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="wo-skip-btn"
                data-testid="web-orient-skip-btn"
                onClick={onClose}
              >
                {t('orient.skip')}
              </button>
            </div>
          </div>
        </header>

        {/* Main Surface (Click-Left / Click-Right Supported) */}
        <div
          ref={surfaceRef}
          className="wo-surface"
          data-testid="web-orient-surface"
          onClick={handleSurfaceClick}
        >
          {activeChapter && (
            <article
              key={activeChapter.id}
              className="wo-essay-page"
              aria-label={activeChapter.title}
            >
              <div className="wo-essay-kicker">
                <span>{t('orient.chapter', { roman: activeChapter.roman })}</span>
                <span aria-hidden="true">·</span>
                <span className="wo-essay-era">{activeChapter.era}</span>
              </div>

              <h2 className="wo-essay-title">{activeChapter.title}</h2>

              <div
                className={`wo-essay-prose${
                  clampedIntro === 0 ? ' wo-essay-prose--dropcap' : ''
                }`}
              >
                {activeChapter.paragraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>

              <div className="wo-essay-hint">
                {isLastIntro
                  ? t('orient.hintLast')
                  : t('orient.hintNext')}
              </div>
            </article>
          )}
        </div>

        {/* Bottom Navigation Footer */}
        <footer className="wo-footer">
          <button
            type="button"
            className="wo-nav-btn"
            data-testid="web-orient-prev-btn"
            disabled={isFirstIntro}
            onClick={handlePrev}
          >
            <ArrowLeft size={14} />
            <span>{t('orient.back')}</span>
          </button>

          <div className="wo-footer-right">
            {isLastIntro ? (
              <>
                <button
                  type="button"
                  className="wo-nav-btn"
                  data-testid="web-orient-home-btn"
                  onClick={onClose}
                >
                  <span>{t('orient.exploreOwn')}</span>
                </button>
                {onStartTour && (
                  <button
                    type="button"
                    className="wo-nav-btn wo-nav-btn--primary"
                    data-testid="web-orient-start-tour-btn"
                    onClick={onStartTour}
                  >
                    <Compass size={14} />
                    <span>{t('orient.takeTour')}</span>
                    <ArrowRight size={14} />
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                className="wo-nav-btn wo-nav-btn--primary"
                data-testid="web-orient-next-btn"
                onClick={handleNext}
              >
                <span>{t('orient.next')}</span>
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}

export default WebOrientationOverlay;
