import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  MessageSquarePlus,
  Mic,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  NARRATIVE_ESSAY_CHAPTERS,
  NARRATIVE_ESSAY_HEADER,
} from '../data/narrativeIntro';
import { assetUrl } from '../utils/assetUrl';
import '../styles/webOrientation.css';

export interface WebOrientationOverlayProps {
  isOpen: boolean;
  initialPhase: 'intro' | 'how-to';
  onClose: () => void;
  onFinishToHero?: () => void;
  onOpenVariantTrails?: () => void;
}

interface HowToSlideMeta {
  id: string;
  number: number;
  tag: string;
  title: string;
  caption: string;
}

const HOW_TO_SLIDES: HowToSlideMeta[] = [
  {
    id: 'choose-book',
    number: 1,
    tag: 'Step 1 · Explore',
    title: 'Choose a Book & Chapter',
    caption:
      'Pick any of the 66 books from the visual Atlas or table—let’s open Isaiah, chapter 53.',
  },
  {
    id: 'pick-verse',
    number: 2,
    tag: 'Step 2 · Verse Witnesses',
    title: 'Pick Any Verse',
    caption:
      'Select a verse like Isaiah 53:11 to uncover its surviving ancient manuscript witnesses.',
  },
  {
    id: 'inspect-ink',
    number: 3,
    tag: 'Step 3 · Manuscript Ink',
    title: 'Inspect Real Manuscript Ink',
    caption:
      'Compare the Dead Sea Scroll (1QIsaᵃ) and Leningrad Codex side by side, and zoom in with the Stroke Loupe.',
  },
  {
    id: 'compare-translations',
    number: 4,
    tag: 'Step 4 · Textual Criticism',
    title: 'Compare Translations & Variants',
    caption:
      'See how English translations evolved over 500 years—and why older manuscript readings matter.',
  },
  {
    id: 'share-feedback',
    number: 5,
    tag: 'Step 5 · Feedback Anywhere',
    title: 'Share Feedback From Any Screen',
    caption:
      'Tap the Feedback button in the bottom-right corner anytime to circle a detail on screen and leave a voice or text note.',
  },
];

const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, [role="button"], [role="tab"]';

export function WebOrientationOverlay({
  isOpen,
  initialPhase,
  onClose,
  onFinishToHero,
  onOpenVariantTrails,
}: WebOrientationOverlayProps): React.ReactElement | null {
  const [phase, setPhase] = useState<'intro' | 'how-to'>(initialPhase);
  const [introIndex, setIntroIndex] = useState<number>(0);
  const [slideIndex, setSlideIndex] = useState<number>(0);
  const [replayKey, setReplayKey] = useState<number>(0);

  const surfaceRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPhase(initialPhase);
    setIntroIndex(0);
    setSlideIndex(0);
    setReplayKey((k) => k + 1);
  }, [isOpen, initialPhase]);

  const totalIntro = NARRATIVE_ESSAY_CHAPTERS.length;
  const totalSlides = HOW_TO_SLIDES.length;

  const clampedIntro = Math.max(0, Math.min(totalIntro - 1, introIndex));
  const clampedSlide = Math.max(0, Math.min(totalSlides - 1, slideIndex));

  const isFirstIntro = clampedIntro === 0;
  const isLastIntro = clampedIntro === totalIntro - 1;
  const isFirstSlide = clampedSlide === 0;
  const isLastSlide = clampedSlide === totalSlides - 1;

  const handleSelectPhase = useCallback((nextPhase: 'intro' | 'how-to') => {
    setPhase(nextPhase);
    if (nextPhase === 'how-to') {
      setReplayKey((k) => k + 1);
    }
  }, []);

  const handleNext = useCallback(() => {
    if (phase === 'intro') {
      if (!isLastIntro) {
        setIntroIndex((i) => Math.min(totalIntro - 1, i + 1));
      } else {
        setPhase('how-to');
        setSlideIndex(0);
        setReplayKey((k) => k + 1);
      }
      return;
    }

    if (!isLastSlide) {
      setSlideIndex((i) => Math.min(totalSlides - 1, i + 1));
      setReplayKey((k) => k + 1);
    }
  }, [isLastIntro, isLastSlide, phase, totalIntro, totalSlides]);

  const handlePrev = useCallback(() => {
    if (phase === 'intro') {
      if (!isFirstIntro) {
        setIntroIndex((i) => Math.max(0, i - 1));
      }
      return;
    }

    if (!isFirstSlide) {
      setSlideIndex((i) => Math.max(0, i - 1));
      setReplayKey((k) => k + 1);
    } else {
      setPhase('intro');
      setIntroIndex(totalIntro - 1);
    }
  }, [isFirstIntro, isFirstSlide, phase, totalIntro]);

  const handleReplay = useCallback(() => {
    setReplayKey((k) => k + 1);
  }, []);

  const handleExploreHero = useCallback(() => {
    if (onFinishToHero) {
      onFinishToHero();
    } else {
      onClose();
    }
  }, [onClose, onFinishToHero]);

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
        handleNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, isOpen, onClose]);

  const handleSurfaceClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(INTERACTIVE_SELECTOR)) return;

      const rect = surfaceRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;

      const relX = (event.clientX - rect.left) / rect.width;
      if (relX < 0.28) {
        handlePrev();
      } else if (phase === 'intro' || !isLastSlide) {
        handleNext();
      }
    },
    [handleNext, handlePrev, isLastSlide, phase],
  );

  if (!isOpen) return null;

  const activeChapter = NARRATIVE_ESSAY_CHAPTERS[clampedIntro];
  const activeSlide = HOW_TO_SLIDES[clampedSlide];
  const segmentCount = phase === 'intro' ? totalIntro : totalSlides;
  const activeSegmentIndex = phase === 'intro' ? clampedIntro : clampedSlide;
  const animKey = `${clampedSlide}-${replayKey}`;

  return (
    <div
      className="wo-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Orientation: Story of the Bible and Visual Guide"
      data-testid="web-orientation-overlay"
      onClick={onClose}
    >
      <div className="wo-dialog" onClick={(e) => e.stopPropagation()}>
        {/* Top Header: Segmented Hairline Progress + Phase Switcher + Skip */}
        <header className="wo-header">
          <div
            className="wo-progress-bar"
            style={{ gridTemplateColumns: `repeat(${segmentCount}, minmax(0, 1fr))` }}
            role="tablist"
            aria-label={phase === 'intro' ? 'Essay chapters' : 'Guide slides'}
          >
            {Array.from({ length: segmentCount }).map((_, idx) => {
              const isActive = idx === activeSegmentIndex;
              const isVisited = idx < activeSegmentIndex;
              return (
                <button
                  key={`${phase}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={
                    phase === 'intro'
                      ? `Chapter ${idx + 1}: ${NARRATIVE_ESSAY_CHAPTERS[idx]?.title ?? ''}`
                      : `Slide ${idx + 1}: ${HOW_TO_SLIDES[idx]?.title ?? ''}`
                  }
                  className={`wo-progress-segment${isActive ? ' is-active' : ''}${
                    isVisited ? ' is-visited' : ''
                  }`}
                  onClick={() => {
                    if (phase === 'intro') {
                      setIntroIndex(idx);
                    } else {
                      setSlideIndex(idx);
                      setReplayKey((k) => k + 1);
                    }
                  }}
                >
                  <span className="wo-progress-fill" />
                </button>
              );
            })}
          </div>

          <div className="wo-header-row">
            <div className="wo-header-left">
              <div className="wo-phase-pill" role="tablist" aria-label="Orientation sections">
                <button
                  type="button"
                  role="tab"
                  aria-selected={phase === 'intro'}
                  data-testid="web-orient-tab-intro"
                  className={`wo-phase-tab${phase === 'intro' ? ' is-active' : ''}`}
                  onClick={() => handleSelectPhase('intro')}
                >
                  Intro
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={phase === 'how-to'}
                  data-testid="web-orient-tab-howto"
                  className={`wo-phase-tab${phase === 'how-to' ? ' is-active' : ''}`}
                  onClick={() => handleSelectPhase('how-to')}
                >
                  How to Use
                </button>
              </div>

              <span className="wo-counter" data-testid="web-orient-counter">
                {phase === 'intro'
                  ? `Chapter ${activeChapter.roman} of VIII · ${NARRATIVE_ESSAY_HEADER.eyebrow}`
                  : `${activeSlide.number} of ${totalSlides}`}
              </span>
            </div>

            <button
              type="button"
              className="wo-skip-btn"
              data-testid="web-orient-skip-btn"
              onClick={onClose}
            >
              Skip
            </button>
          </div>
        </header>

        {/* Main Surface (Click-Left / Click-Right Supported) */}
        <div
          ref={surfaceRef}
          className="wo-surface"
          data-testid="web-orient-surface"
          onClick={handleSurfaceClick}
        >
          {phase === 'intro' && activeChapter && (
            <article
              key={activeChapter.id}
              className="wo-essay-page"
              aria-label={activeChapter.title}
            >
              <div className="wo-essay-kicker">
                <span>Chapter {activeChapter.roman}</span>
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

              {isLastIntro ? (
                <div className="wo-essay-paths" data-testid="intro-essay-end-paths">
                  <div className="wo-essay-paths-label">Choose where to begin</div>
                  <div className="wo-essay-paths-grid">
                    {onOpenVariantTrails && (
                      <button
                        type="button"
                        className="wo-essay-path-card wo-essay-path-card--trails"
                        onClick={() => onOpenVariantTrails()}
                        data-testid="intro-open-variant-trails-btn"
                      >
                        <div className="wo-essay-path-kicker">
                          <Compass size={13} aria-hidden="true" />
                          <span>Guided Gallery · 3 Trails</span>
                        </div>
                        <div className="wo-essay-path-title">
                          Manuscript Detective Variant Trails
                        </div>
                        <div className="wo-essay-path-desc">
                          Inspect 8 famous scroll &amp; uncial variants side by side at an unhurried museum pace.
                        </div>
                      </button>
                    )}

                    <button
                      type="button"
                      className="wo-essay-path-card"
                      onClick={() => handleSelectPhase('how-to')}
                      data-testid="intro-open-visual-guide-btn"
                    >
                      <div className="wo-essay-path-kicker">
                        <ArrowRight size={13} aria-hidden="true" />
                        <span>5-Step Walkthrough</span>
                      </div>
                      <div className="wo-essay-path-title">Visual Guide to the App</div>
                      <div className="wo-essay-path-desc">
                        See how to open books, inspect original ink, and compare translations.
                      </div>
                    </button>

                    <button
                      type="button"
                      className="wo-essay-path-card"
                      onClick={handleExploreHero}
                      data-testid="intro-open-isaiah-btn"
                    >
                      <div className="wo-essay-path-kicker">
                        <Search size={13} aria-hidden="true" />
                        <span>Direct Passage</span>
                      </div>
                      <div className="wo-essay-path-title">Open Isaiah 53:11</div>
                      <div className="wo-essay-path-desc">
                        Jump straight to the Great Isaiah Scroll (1QIsaᵃ) beside the Leningrad Codex.
                      </div>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="wo-essay-hint">
                  Click right or press → for the next chapter.
                </div>
              )}
            </article>
          )}

          {phase === 'how-to' && activeSlide && (
            <div className="wo-howto-wrap">
              <div className="wo-howto-head">
                <span className="wo-howto-tag">{activeSlide.tag}</span>
                <h2 className="wo-howto-title">{activeSlide.title}</h2>
              </div>

              <div className="wo-stage-shell">
                <div
                  key={animKey}
                  className={`wo-stage wo-stage--${activeSlide.id}`}
                  data-testid={`web-orient-slide-${activeSlide.number}`}
                >
                  <div className="wo-stage-glow" aria-hidden="true" />

                  {/* SLIDE 1: Choose a Book & Chapter */}
                  {clampedSlide === 0 && (
                    <div className="wo-s1" aria-hidden="true">
                      <div className="wo-s1-topbar">
                        <span className="wo-s1-brand">SOURCES Bible · Explore</span>
                        <div className="wo-s1-filter">
                          <span className="wo-s1-pill is-active">All</span>
                          <span className="wo-s1-pill">OT</span>
                          <span className="wo-s1-pill">NT</span>
                        </div>
                      </div>

                      <div className="wo-s1-canon">
                        {[
                          { abbr: 'GEN', name: 'Genesis' },
                          { abbr: 'PSA', name: 'Psalms' },
                          { abbr: 'ISA', name: 'Isaiah', hero: true },
                          { abbr: 'DAN', name: 'Daniel' },
                          { abbr: 'JHN', name: 'John' },
                          { abbr: 'ROM', name: 'Romans' },
                        ].map((book) => (
                          <div
                            key={book.abbr}
                            className={`wo-s1-book${book.hero ? ' wo-s1-book--isa' : ''}`}
                          >
                            <span className="wo-s1-book-abbr">{book.abbr}</span>
                            <span className="wo-s1-book-name">{book.name}</span>
                          </div>
                        ))}
                      </div>

                      <div className="wo-s1-chapter-drawer">
                        <div>
                          <div className="wo-s1-ch-title">Isaiah · Chapter 53</div>
                          <div className="wo-s1-ch-meta">
                            66 chapters · Oldest witness: 1QIsaᵃ (c. 125 BCE)
                          </div>
                        </div>
                        <span className="wo-s1-ch-badge">Open Ch. 53</span>
                      </div>

                      <span className="wo-pointer wo-s1-pointer" />
                    </div>
                  )}

                  {/* SLIDE 2: Pick Any Verse */}
                  {clampedSlide === 1 && (
                    <div className="wo-s2" aria-hidden="true">
                      <div className="wo-s2-head">
                        <span className="wo-s2-book">Isaiah 53</span>
                        <span className="wo-s2-sub">Tap any verse</span>
                      </div>

                      <div className="wo-s2-verses">
                        <div className="wo-s2-verse">
                          <span className="wo-s2-vnum">10</span>
                          <span>Yet it pleased the LORD to bruise him…</span>
                        </div>
                        <div className="wo-s2-verse wo-s2-verse--hero">
                          <span className="wo-s2-vnum">11</span>
                          <span>
                            Out of the anguish of his soul, he shall see <em>light</em> and be
                            satisfied…
                          </span>
                        </div>
                        <div className="wo-s2-verse">
                          <span className="wo-s2-vnum">12</span>
                          <span>Therefore I will divide him a portion with the many…</span>
                        </div>
                      </div>

                      <div className="wo-s2-witnesses">
                        <span className="wo-s2-chip">1QIsaᵃ · c. 125 BCE</span>
                        <span className="wo-s2-chip wo-s2-chip--blue">
                          Leningrad Codex · 1008 CE
                        </span>
                      </div>

                      <span className="wo-pointer wo-s2-pointer" />
                    </div>
                  )}

                  {/* SLIDE 3: Inspect Real Manuscript Ink */}
                  {clampedSlide === 2 && (
                    <div className="wo-s3" aria-hidden="true">
                      <div className="wo-s3-header">
                        <span className="wo-s3-ref">Isaiah 53:11 · Manuscript Plates</span>
                        <span className="wo-s3-hebrew">אוֹר · “light”</span>
                      </div>

                      <div className="wo-s3-plates">
                        <div className="wo-s3-plate wo-s3-plate--dss">
                          <img
                            className="wo-s3-img"
                            src={assetUrl('/images/dss/1qisa-a/col_44.jpg')}
                            alt="Great Isaiah Scroll 1QIsaᵃ column 44"
                          />
                          <div className="wo-s3-plate-meta">
                            <span className="wo-s3-plate-name">1QIsaᵃ (Col. 44)</span>
                            <span className="wo-s3-plate-date">c. 125 BCE</span>
                          </div>
                        </div>

                        <div className="wo-s3-plate">
                          <img
                            className="wo-s3-img"
                            src={assetUrl('/images/leningrad/folio_241r.jpg')}
                            alt="Leningrad Codex folio 241r"
                          />
                          <div className="wo-s3-plate-meta">
                            <span className="wo-s3-plate-name">Leningrad Codex</span>
                            <span className="wo-s3-plate-date">1008 CE</span>
                          </div>
                        </div>

                        <div className="wo-s3-loupe">
                          <span className="wo-s3-loupe-word">אוֹר</span>
                        </div>
                      </div>

                      <span className="wo-pointer wo-s3-pointer" />
                    </div>
                  )}

                  {/* SLIDE 4: Compare Translations & Textual Criticism */}
                  {clampedSlide === 3 && (
                    <div className="wo-s4" aria-hidden="true">
                      <div className="wo-s4-note">
                        <strong>Textual Criticism · Isa 53:11:</strong> The Dead Sea Scroll{' '}
                        <em>1QIsaᵃ</em> (c. 125 BCE) and Greek Septuagint preserve the noun{' '}
                        <em>“light”</em> (אוֹר) after “he shall see.”
                      </div>

                      <div className="wo-s4-rows">
                        <div className="wo-s4-row">
                          <span className="wo-s4-year">1611 KJV</span>
                          <span className="wo-s4-text">
                            “He shall see of the trauaile of his soule, and shall be satisfied…”
                          </span>
                        </div>
                        <div className="wo-s4-row">
                          <span className="wo-s4-year">1901 ASV</span>
                          <span className="wo-s4-text">
                            “He shall see of the travail of his soul, and shall be satisfied…”
                          </span>
                        </div>
                        <div className="wo-s4-row wo-s4-row--modern">
                          <span className="wo-s4-year">Today · BSB</span>
                          <span className="wo-s4-text">
                            “Out of the anguish of his soul, he shall see <em>light</em> and be
                            satisfied…”
                          </span>
                        </div>
                      </div>

                      <span className="wo-pointer wo-s4-pointer" />
                    </div>
                  )}

                  {/* SLIDE 5: Share Feedback From Any Screen */}
                  {clampedSlide === 4 && (
                    <div className="wo-s5" aria-hidden="true">
                      <div className="wo-s5-app-frame">
                        <div className="wo-s5-mini-header">
                          <span className="wo-s5-mini-title">SOURCES Bible</span>
                          <span>Explore · Sources · Story</span>
                        </div>

                        <div className="wo-s5-mini-body">
                          <div className="wo-s5-mini-pill" />
                          <div className="wo-s5-mini-line" />
                          <div className="wo-s5-mini-line wo-s5-mini-line--short" />
                        </div>

                        <div className="wo-s5-fb-btn">
                          <MessageSquarePlus size={16} />
                        </div>

                        <div className="wo-s5-fb-studio">
                          <div className="wo-s5-shot">
                            <div className="wo-s5-shot-bar" style={{ width: '58%' }} />
                            <div className="wo-s5-shot-bar" style={{ width: '82%' }} />
                            <div className="wo-s5-shot-bar" style={{ width: '70%' }} />
                            <svg className="wo-s5-shot-circle" viewBox="0 0 110 52">
                              <path d="M12,28 C16,10 88,8 96,26 C102,40 24,46 14,30" />
                            </svg>
                          </div>

                          <div className="wo-s5-composer-col">
                            <div className="wo-s5-studio-title">Send Feedback</div>
                            <div className="wo-s5-voice-pill">
                              <span className="wo-s5-voice-dot" />
                              <Mic size={11} />
                              <span>Voice or text note</span>
                            </div>
                            <div className="wo-s5-note-box">
                              Circle any detail on the screenshot and share what looks off or could
                              be clearer.
                            </div>
                          </div>
                        </div>
                      </div>

                      <span className="wo-pointer wo-s5-pointer" />
                    </div>
                  )}

                  <button
                    type="button"
                    className="wo-replay-btn"
                    data-testid="web-orient-replay-btn"
                    onClick={handleReplay}
                    aria-label="Replay step animation"
                  >
                    <RotateCcw size={12} />
                    <span>Replay</span>
                  </button>
                </div>
              </div>

              <p className="wo-howto-caption" data-testid="web-orient-caption">
                {activeSlide.caption}
              </p>
            </div>
          )}
        </div>

        {/* Bottom Navigation Footer */}
        <footer className="wo-footer">
          <button
            type="button"
            className="wo-nav-btn"
            data-testid="web-orient-prev-btn"
            disabled={phase === 'intro' && isFirstIntro}
            onClick={handlePrev}
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </button>

          <div className="wo-footer-right">
            {phase === 'how-to' && isLastSlide ? (
              <>
                <button
                  type="button"
                  className="wo-nav-btn"
                  data-testid="web-orient-home-btn"
                  onClick={onClose}
                >
                  <span>Start at Home</span>
                </button>
                <button
                  type="button"
                  className="wo-nav-btn wo-nav-btn--primary"
                  data-testid="web-orient-hero-btn"
                  onClick={handleExploreHero}
                >
                  <Search size={14} />
                  <span>Explore Isaiah 53:11</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                className="wo-nav-btn wo-nav-btn--primary"
                data-testid="web-orient-next-btn"
                onClick={handleNext}
              >
                <span>{phase === 'intro' && isLastIntro ? 'Visual Guide' : 'Next'}</span>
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
