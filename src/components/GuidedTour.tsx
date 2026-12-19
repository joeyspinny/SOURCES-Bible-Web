import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MousePointerClick,
  ScrollText,
  Sparkles,
  X,
} from 'lucide-react';
import '../styles/guidedTour.css';
import { useLanguage } from '../i18n';
import { localizeBookName } from '../i18n/bibleBooks';

export type GuidedTourStepId =
  | 'select-book'
  | 'open-book'
  | 'overview-intro'
  | 'overview-flow'
  | 'click-read'
  | 'pick-chapter'
  | 'pick-verse'
  | 'select-word'
  | 'examine-image'
  | 'translation-history'
  | 'return-home';

export interface GuidedTourProps {
  isActive: boolean;
  stepIndex: number;
  selectedBookId: string | null;
  zoomedBookId: string | null;
  zoomedBookName: string | null;
  bookMode: 'overview' | 'read';
  selectedChapter: number;
  readVerse: number | null;
  isAnimating: boolean;
  onStepChange: (nextIndex: number) => void;
  onClose: () => void;
  onSelectBook: (bookId: string) => void;
  onOpenBook: (bookId: string) => void;
  onFlipToRead: () => void;
  onFlipToOverview: () => void;
  onSelectChapter: (chapter: number) => void;
  onOpenVerse: (chapter: number, verse: number) => void;
  onCloseVerse: () => void;
  onReturnHome: () => void;
  onEnsureCanonView: () => void;
}

type Placement = 'top' | 'bottom' | 'left' | 'right' | 'docked';

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

type TranslateFn = (key: string, vars?: Record<string, string | number>) => string;

function renderBoldText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

interface TourStepConfig {
  id: GuidedTourStepId;
  actionKind: 'click' | 'scroll' | 'explore';
  actionBadgeKey: string;
  preferredPlacement: Placement;
  padding: number;
  scrollTarget?: 'top' | 'center' | 'start';
  getTargetElement: () => HTMLElement | null;
  getCopy: (
    ctx: {
      bookId: string | null;
      bookName: string;
      chapter: number;
      verse: number | null;
      hasLightWord: boolean;
    },
    t: TranslateFn
  ) => {
    title: string;
    body: React.ReactNode;
    cue?: string;
    nextLabel?: string;
  };
}

function queryFirstVisible(selectors: string[]): HTMLElement | null {
  for (const sel of selectors) {
    const el = document.querySelector(sel) as HTMLElement | null;
    if (!el) continue;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width > 4 && rect.height > 4) {
      return el;
    }
  }
  return null;
}

const TOUR_STEPS: TourStepConfig[] = [
  {
    id: 'select-book',
    actionKind: 'click',
    actionBadgeKey: 'tour.badge.selectBook',
    preferredPlacement: 'right',
    padding: 8,
    getTargetElement: () =>
      queryFirstVisible([
        '[data-testid="tour-3d-book-beacon"]',
        '[data-book-id="isaiah"]',
      ]),
    getCopy: (_ctx, t) => ({
      title: t('tour.selectBook.title'),
      body: renderBoldText(t('tour.selectBook.body')),
      cue: t('tour.selectBook.cue'),
      nextLabel: t('tour.selectBook.next'),
    }),
  },
  {
    id: 'open-book',
    actionKind: 'click',
    actionBadgeKey: 'tour.badge.openBook',
    preferredPlacement: 'top',
    padding: 8,
    getTargetElement: () =>
      queryFirstVisible(['[data-testid="cbs-open-book-btn"]', '[data-testid="cbs-book-dock"]']),
    getCopy: ({ bookName }, t) => ({
      title: t('tour.openBook.title', { book: bookName }),
      body: renderBoldText(t('tour.openBook.body', { book: bookName })),
      cue: t('tour.openBook.cue', { book: bookName }),
      nextLabel: t('tour.openBook.next', { book: bookName }),
    }),
  },
  {
    id: 'overview-intro',
    actionKind: 'scroll',
    actionBadgeKey: 'tour.badge.overviewIntro',
    preferredPlacement: 'bottom',
    padding: 10,
    scrollTarget: 'top',
    getTargetElement: () =>
      queryFirstVisible([
        '.book-timeline-strip',
        '.book-hero-accessible',
        '[data-testid="book-overview-folio"]',
      ]),
    getCopy: ({ bookName }, t) => ({
      title: t('tour.overviewIntro.title', { book: bookName }),
      body: renderBoldText(t('tour.overviewIntro.body')),
      cue: t('tour.overviewIntro.cue'),
      nextLabel: t('tour.overviewIntro.next'),
    }),
  },
  {
    id: 'overview-flow',
    actionKind: 'explore',
    actionBadgeKey: 'tour.badge.overviewFlow',
    preferredPlacement: 'bottom',
    padding: 8,
    scrollTarget: 'start',
    getTargetElement: () =>
      queryFirstVisible(['[data-testid="book-flow-svg-card"]', '#book-flow-diagram']),
    getCopy: ({ bookId, bookName }, t) => ({
      title: t('tour.overviewFlow.title'),
      body: renderBoldText(
        bookId === 'isaiah'
          ? t('tour.overviewFlow.bodyIsaiah')
          : t('tour.overviewFlow.body', { book: bookName })
      ),
      nextLabel: t('tour.overviewFlow.next'),
    }),
  },
  {
    id: 'click-read',
    actionKind: 'click',
    actionBadgeKey: 'tour.badge.clickRead',
    preferredPlacement: 'top',
    padding: 8,
    scrollTarget: 'center',
    getTargetElement: () =>
      queryFirstVisible([
        '[data-testid="overview-bottom-read-book-btn"]',
        '[data-testid="overview-read-book-btn"]',
      ]),
    getCopy: ({ bookName }, t) => ({
      title: t('tour.clickRead.title', { book: bookName }),
      body: renderBoldText(t('tour.clickRead.body', { book: bookName })),
      cue: t('tour.clickRead.cue', { book: bookName }),
      nextLabel: t('tour.clickRead.next', { book: bookName }),
    }),
  },
  {
    id: 'pick-chapter',
    actionKind: 'click',
    actionBadgeKey: 'tour.badge.pickChapter',
    preferredPlacement: 'bottom',
    padding: 8,
    scrollTarget: 'top',
    getTargetElement: () =>
      queryFirstVisible([
        '[data-testid="cbs-chapter-pill-53"]',
        '[data-testid="cbs-chapter-pill-2"]',
        '[data-testid="cbs-chapter-pill-1"]',
      ]),
    getCopy: ({ bookId, bookName }, t) => ({
      title:
        bookId === 'isaiah'
          ? t('tour.pickChapter.titleIsaiah')
          : t('tour.pickChapter.title', { book: bookName }),
      body: renderBoldText(
        bookId === 'isaiah'
          ? t('tour.pickChapter.bodyIsaiah')
          : t('tour.pickChapter.body', { book: bookName })
      ),
      cue:
        bookId === 'isaiah'
          ? t('tour.pickChapter.cueIsaiah')
          : t('tour.pickChapter.cue'),
      nextLabel:
        bookId === 'isaiah'
          ? t('tour.pickChapter.nextIsaiah')
          : t('tour.pickChapter.next'),
    }),
  },
  {
    id: 'pick-verse',
    actionKind: 'click',
    actionBadgeKey: 'tour.badge.pickVerse',
    preferredPlacement: 'top',
    padding: 8,
    scrollTarget: 'center',
    getTargetElement: () =>
      queryFirstVisible([
        '[data-testid="read-verse-row-11"]',
        '[data-testid="read-verse-row-1"]',
      ]),
    getCopy: ({ bookId, chapter, bookName }, t) => ({
      title:
        bookId === 'isaiah' && chapter === 53
          ? t('tour.pickVerse.titleIsaiah')
          : t('tour.pickVerse.title', { book: bookName, chapter }),
      body: renderBoldText(
        bookId === 'isaiah' && chapter === 53
          ? t('tour.pickVerse.bodyIsaiah')
          : t('tour.pickVerse.body')
      ),
      cue:
        bookId === 'isaiah' && chapter === 53
          ? t('tour.pickVerse.cueIsaiah')
          : t('tour.pickVerse.cue'),
      nextLabel:
        bookId === 'isaiah' && chapter === 53
          ? t('tour.pickVerse.nextIsaiah')
          : t('tour.pickVerse.next'),
    }),
  },
  {
    id: 'select-word',
    actionKind: 'click',
    actionBadgeKey: 'tour.badge.selectWord',
    preferredPlacement: 'bottom',
    padding: 8,
    scrollTarget: 'top',
    getTargetElement: () =>
      queryFirstVisible([
        '[data-testid="vsf-word-chips"] button[data-word-gloss="light"]',
        '[data-testid="vsf-word-chips"] button[data-word-index="3"]',
        '[data-testid="vsf-word-chips"]',
      ]),
    getCopy: ({ hasLightWord }, t) => ({
      title: hasLightWord
        ? t('tour.selectWord.titleLight')
        : t('tour.selectWord.title'),
      body: renderBoldText(
        hasLightWord ? t('tour.selectWord.bodyLight') : t('tour.selectWord.body')
      ),
      cue: hasLightWord
        ? t('tour.selectWord.cueLight')
        : t('tour.selectWord.cue'),
      nextLabel: hasLightWord
        ? t('tour.selectWord.nextLight')
        : t('tour.selectWord.next'),
    }),
  },
  {
    id: 'examine-image',
    actionKind: 'scroll',
    actionBadgeKey: 'tour.badge.examineImage',
    preferredPlacement: 'top',
    padding: 8,
    getTargetElement: () =>
      queryFirstVisible(['[data-testid="vsf-pixels-viewer"]', '[data-testid="vsf-pixels-section"]']),
    getCopy: ({ hasLightWord }, t) => ({
      title: t('tour.examine.title'),
      body: renderBoldText(
        hasLightWord ? t('tour.examine.bodyLight') : t('tour.examine.body')
      ),
      cue: t('tour.examine.cue'),
      nextLabel: t('tour.examine.next'),
    }),
  },
  {
    id: 'translation-history',
    actionKind: 'explore',
    actionBadgeKey: 'tour.badge.history',
    preferredPlacement: 'left',
    padding: 10,
    scrollTarget: 'start',
    getTargetElement: () =>
      queryFirstVisible([
        '[data-testid="vpv-stage-history"] .vpv-timeline',
        '[data-testid="vpv-stage-history"]',
        '[data-testid="verse-translation-flow-pipeline"]',
      ]),
    getCopy: ({ bookId, chapter, verse }, t) => ({
      title: t('tour.history.title'),
      body: renderBoldText(
        bookId === 'isaiah' && chapter === 53 && verse === 11
          ? t('tour.history.bodyIsaiah')
          : t('tour.history.body')
      ),
      nextLabel: t('tour.history.next'),
    }),
  },
  {
    id: 'return-home',
    actionKind: 'click',
    actionBadgeKey: 'tour.badge.returnHome',
    preferredPlacement: 'bottom',
    padding: 8,
    scrollTarget: 'top',
    getTargetElement: () => queryFirstVisible(['[data-testid="home-canon-btn"]']),
    getCopy: (_ctx, t) => ({
      title: t('tour.returnHome.title'),
      body: renderBoldText(t('tour.returnHome.body')),
      cue: t('tour.returnHome.cue'),
      nextLabel: t('tour.returnHome.next'),
    }),
  },
];

export const GUIDED_TOUR_TOTAL_STEPS = TOUR_STEPS.length;

function clampSpotlightRect(raw: DOMRect, pad: number, vw: number, vh: number): RectBox {
  const left = Math.round(Math.max(6, raw.left - pad));
  const top = Math.round(Math.max(6, raw.top - pad));
  const right = Math.round(Math.min(vw - 6, raw.right + pad));
  const bottom = Math.round(Math.min(vh - 6, raw.bottom + pad));
  return {
    top,
    left,
    width: Math.max(24, right - left),
    height: Math.max(24, bottom - top),
  };
}

function computePopoverLayout(
  spot: RectBox | null,
  preferred: Placement,
  popW: number,
  popH: number,
  vw: number,
  vh: number
): { top: number; left: number; placement: Placement; arrowOffset: number } {
  const margin = 14;
  const gap = 14;

  if (!spot) {
    return {
      top: Math.max(margin, vh - popH - 24),
      left: Math.max(margin, vw - popW - 24),
      placement: 'docked',
      arrowOffset: 0,
    };
  }

  const spaceTop = spot.top - margin;
  const spaceBottom = vh - (spot.top + spot.height) - margin;
  const spaceLeft = spot.left - margin;
  const spaceRight = vw - (spot.left + spot.width) - margin;

  const fits = (side: Placement): boolean => {
    if (side === 'top') return spaceTop >= popH + gap;
    if (side === 'bottom') return spaceBottom >= popH + gap;
    if (side === 'left') return spaceLeft >= popW + gap;
    if (side === 'right') return spaceRight >= popW + gap;
    return true;
  };

  const order: Placement[] = [
    preferred,
    preferred === 'top'
      ? 'bottom'
      : preferred === 'bottom'
        ? 'top'
        : preferred === 'left'
          ? 'right'
          : 'left',
    'right',
    'left',
    'top',
    'bottom',
  ];

  let chosen: Placement = 'docked';
  for (const candidate of order) {
    if (candidate !== 'docked' && fits(candidate)) {
      chosen = candidate;
      break;
    }
  }

  if (chosen === 'docked') {
    return {
      top: Math.max(margin, vh - popH - 84),
      left: Math.max(margin, vw - popW - 24),
      placement: 'docked',
      arrowOffset: 0,
    };
  }

  const spotCx = spot.left + spot.width / 2;
  const spotCy = spot.top + spot.height / 2;

  let top = 0;
  let left = 0;
  let arrowOffset = 0;

  if (chosen === 'bottom') {
    top = spot.top + spot.height + gap;
    left = Math.max(margin, Math.min(vw - popW - margin, spotCx - popW / 2));
    arrowOffset = Math.max(22, Math.min(popW - 22, spotCx - left));
  } else if (chosen === 'top') {
    top = spot.top - popH - gap;
    left = Math.max(margin, Math.min(vw - popW - margin, spotCx - popW / 2));
    arrowOffset = Math.max(22, Math.min(popW - 22, spotCx - left));
  } else if (chosen === 'right') {
    left = spot.left + spot.width + gap;
    top = Math.max(margin, Math.min(vh - popH - margin, spotCy - popH / 2));
    arrowOffset = Math.max(22, Math.min(popH - 22, spotCy - top));
  } else {
    left = spot.left - popW - gap;
    top = Math.max(margin, Math.min(vh - popH - margin, spotCy - popH / 2));
    arrowOffset = Math.max(22, Math.min(popH - 22, spotCy - top));
  }

  top = Math.max(margin, Math.min(vh - popH - margin, top));
  left = Math.max(margin, Math.min(vw - popW - margin, left));

  return { top, left, placement: chosen, arrowOffset };
}

export const GuidedTour: React.FC<GuidedTourProps> = ({
  isActive,
  stepIndex,
  selectedBookId,
  zoomedBookId,
  zoomedBookName,
  bookMode,
  selectedChapter,
  readVerse,
  isAnimating,
  onStepChange,
  onClose,
  onSelectBook,
  onOpenBook,
  onFlipToRead,
  onFlipToOverview,
  onSelectChapter,
  onOpenVerse,
  onCloseVerse,
  onReturnHome,
  onEnsureCanonView,
}) => {
  const { t, lang } = useLanguage();
  const [spotRect, setSpotRect] = useState<RectBox | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [popoverSize, setPopoverSize] = useState({ w: 360, h: 248 });
  const [showCompleteToast, setShowCompleteToast] = useState(false);

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const stepEnteredAtRef = useRef<number>(0);
  const chapterOnEnterRef = useRef<number>(selectedChapter);
  const autoAdvanceTimerRef = useRef<number | null>(null);

  const clampedStepIndex = Math.max(0, Math.min(TOUR_STEPS.length - 1, stepIndex));
  const currentStep = TOUR_STEPS[clampedStepIndex];

  const clearAutoTimer = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  const triggerComplete = useCallback(() => {
    clearAutoTimer();
    onClose();
    setShowCompleteToast(true);
  }, [clearAutoTimer, onClose]);

  useEffect(() => {
    if (!showCompleteToast) return;
    const t = window.setTimeout(() => setShowCompleteToast(false), 8500);
    return () => window.clearTimeout(t);
  }, [showCompleteToast]);

  // Escape key closes the tour cleanly
  useEffect(() => {
    if (!isActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        clearAutoTimer();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearAutoTimer, isActive, onClose]);

  // Mark entry timestamp & scroll smoothly to the step's target region when entering a step
  useEffect(() => {
    if (!isActive || isAnimating) return;
    stepEnteredAtRef.current = performance.now();
    chapterOnEnterRef.current = selectedChapter;
    clearAutoTimer();

    const step = TOUR_STEPS[clampedStepIndex];
    if (!step) return;

    const doScroll = () => {
      if (step.scrollTarget === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return true;
      }
      const el = step.getTargetElement();
      if (!el) return false;
      if (step.scrollTarget === 'start') {
        const targetTop = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 88);
        window.scrollTo({ top: targetTop, behavior: 'smooth' });
      } else if (step.scrollTarget === 'center') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return true;
    };

    let retryTimer: number | null = null;
    const timer = window.setTimeout(() => {
      const ok = doScroll();
      if (!ok && step.scrollTarget && step.scrollTarget !== 'top') {
        retryTimer = window.setTimeout(doScroll, 220);
      }
    }, 60);

    return () => {
      window.clearTimeout(timer);
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      clearAutoTimer();
    };
  }, [clampedStepIndex, isActive, isAnimating, clearAutoTimer]);

  // Real-time spotlight target tracking (60fps rAF when rect changes)
  useEffect(() => {
    if (!isActive || isAnimating) {
      return;
    }
    let rafId = 0;
    let lastKey = '';

    const tick = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const el = currentStep.getTargetElement();
      if (el) {
        const raw = el.getBoundingClientRect();
        const clamped = clampSpotlightRect(raw, currentStep.padding, vw, vh);
        const key = `${Math.round(clamped.top)}:${Math.round(clamped.left)}:${Math.round(clamped.width)}:${Math.round(clamped.height)}:${vw}:${vh}`;
        if (key !== lastKey) {
          lastKey = key;
          setSpotRect(clamped);
          setViewport((prev) => (prev.w === vw && prev.h === vh ? prev : { w: vw, h: vh }));
        }
      } else if (lastKey !== 'none') {
        lastKey = 'none';
        setSpotRect(null);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentStep, isActive, isAnimating]);

  // Measure actual popover size after content updates
  useLayoutEffect(() => {
    if (!isActive || !popoverRef.current) return;
    const rect = popoverRef.current.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setPopoverSize((prev) =>
        Math.abs(prev.w - rect.width) > 1 || Math.abs(prev.h - rect.height) > 1
          ? { w: rect.width, h: rect.height }
          : prev
      );
    }
  }, [isActive, clampedStepIndex, zoomedBookName, readVerse, selectedChapter]);

  // =========================================================================
  // LIVE AUTO-ADVANCE REACTIONS (user performs the actual action in the app!)
  // =========================================================================

  // Step 0 (select-book): advance once user selects a book on the 3D shelf
  useEffect(() => {
    if (!isActive || isAnimating || currentStep.id !== 'select-book') return;
    if (selectedBookId && !zoomedBookId) {
      clearAutoTimer();
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        onStepChange(1);
      }, 480);
    }
    return clearAutoTimer;
  }, [clearAutoTimer, currentStep.id, isActive, isAnimating, onStepChange, selectedBookId, zoomedBookId]);

  // Step 1 (open-book): advance once the book finishes opening into Overview
  useEffect(() => {
    if (!isActive || isAnimating || currentStep.id !== 'open-book') return;
    if (zoomedBookId && bookMode === 'overview') {
      onStepChange(2);
    }
  }, [bookMode, currentStep.id, isActive, isAnimating, onStepChange, zoomedBookId]);

  // Step 2 (overview-intro): advance if user scrolls down to the translation flow diagram
  useEffect(() => {
    if (!isActive || isAnimating || currentStep.id !== 'overview-intro') return;
    const onScroll = () => {
      if (performance.now() - stepEnteredAtRef.current < 550) return;
      if (window.scrollY < 180) return;
      const flowEl = document.getElementById('book-flow-diagram');
      if (!flowEl) return;
      const rect = flowEl.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 0.44 && rect.bottom > 160) {
        onStepChange(3);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [currentStep.id, isActive, isAnimating, onStepChange]);

  // Step 3 (overview-flow) & Step 4 (click-read): advance once user turns the page into Read mode
  useEffect(() => {
    if (
      !isActive ||
      isAnimating ||
      (currentStep.id !== 'overview-flow' && currentStep.id !== 'click-read')
    ) {
      return;
    }
    if (zoomedBookId && bookMode === 'read') {
      onStepChange(5);
    }
  }, [bookMode, currentStep.id, isActive, isAnimating, onStepChange, zoomedBookId]);

  // Step 5 (pick-chapter): advance once user picks a chapter (e.g. Chapter 53) and its verses mount
  useEffect(() => {
    if (!isActive || isAnimating || currentStep.id !== 'pick-chapter') return;
    if (zoomedBookId && bookMode === 'read' && readVerse !== null) {
      // User clicked a verse directly while on Step 5 — jump smoothly to select-word (7)
      onStepChange(7);
      return;
    }
    if (zoomedBookId && bookMode === 'read' && selectedChapter !== chapterOnEnterRef.current) {
      let attempts = 0;
      const desiredVerseSel =
        zoomedBookId === 'isaiah' && selectedChapter === 53
          ? '[data-testid="read-verse-row-11"]'
          : '[data-testid="read-verse-row-1"]';
      const checkVersesReady = () => {
        attempts += 1;
        if (document.querySelector(desiredVerseSel) || attempts >= 18) {
          onStepChange(6);
          return;
        }
        autoAdvanceTimerRef.current = window.setTimeout(checkVersesReady, 100);
      };
      autoAdvanceTimerRef.current = window.setTimeout(checkVersesReady, 100);
    }
    return clearAutoTimer;
  }, [
    bookMode,
    clearAutoTimer,
    currentStep.id,
    isActive,
    isAnimating,
    onStepChange,
    readVerse,
    selectedChapter,
    zoomedBookId,
  ]);

  // Step 6 (pick-verse): advance once user clicks a verse and its word chips / pixels appear
  useEffect(() => {
    if (!isActive || isAnimating || currentStep.id !== 'pick-verse') return;
    if (zoomedBookId && bookMode === 'read' && readVerse !== null) {
      let attempts = 0;
      const checkReady = () => {
        attempts += 1;
        const hasChips = Boolean(document.querySelector('[data-testid="vsf-word-chips"] button'));
        const hasPixels = Boolean(document.querySelector('[data-testid="vsf-pixels-section"]'));
        if ((hasChips && hasPixels) || attempts >= 18) {
          onStepChange(7);
          return;
        }
        autoAdvanceTimerRef.current = window.setTimeout(checkReady, 120);
      };
      autoAdvanceTimerRef.current = window.setTimeout(checkReady, 160);
    }
    return clearAutoTimer;
  }, [
    bookMode,
    clearAutoTimer,
    currentStep.id,
    isActive,
    isAnimating,
    onStepChange,
    readVerse,
    zoomedBookId,
  ]);

  // Step 7 (select-word): advance the moment the user clicks a word chip or English word!
  useEffect(() => {
    if (!isActive || isAnimating || currentStep.id !== 'select-word') return;
    const handleWordClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('.vsf-keyword-chip, .vsf-english-word-btn')) {
        clearAutoTimer();
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          onStepChange(8);
        }, 260);
      }
    };
    document.addEventListener('click', handleWordClick, true);
    return () => {
      document.removeEventListener('click', handleWordClick, true);
      clearAutoTimer();
    };
  }, [clearAutoTimer, currentStep.id, isActive, isAnimating, onStepChange]);

  // Step 8 (examine-image): advance if user scrolls down to the Translation History pipeline
  useEffect(() => {
    if (!isActive || isAnimating || currentStep.id !== 'examine-image') return;
    const onScroll = () => {
      if (performance.now() - stepEnteredAtRef.current < 650) return;
      if (window.scrollY < 240) return;
      const pipeEl = document.querySelector('[data-testid="verse-translation-flow-pipeline"]');
      if (!pipeEl) return;
      const rect = pipeEl.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 0.48 && rect.bottom > 180) {
        onStepChange(9);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [currentStep.id, isActive, isAnimating, onStepChange]);

  // Step 10 (return-home): complete once user clicks SOURCES logo and book finishes closing
  useEffect(() => {
    if (!isActive || isAnimating || currentStep.id !== 'return-home') return;
    if (!zoomedBookId) {
      triggerComplete();
    }
  }, [currentStep.id, isActive, isAnimating, triggerComplete, zoomedBookId]);

  // =========================================================================
  // BUTTON HANDLERS (Next / Back perform the live action smoothly if clicked)
  // =========================================================================
  const handleNextClick = useCallback(() => {
    clearAutoTimer();
    switch (currentStep.id) {
      case 'select-book':
        onSelectBook(selectedBookId || 'isaiah');
        break;
      case 'open-book':
        onOpenBook(selectedBookId || 'isaiah');
        break;
      case 'overview-intro':
        onStepChange(3);
        break;
      case 'overview-flow':
        onStepChange(4);
        break;
      case 'click-read':
        onFlipToRead();
        break;
      case 'pick-chapter': {
        if (zoomedBookId === 'isaiah') {
          if (selectedChapter === 53) {
            onStepChange(6);
          } else {
            onSelectChapter(53);
          }
        } else if (document.querySelector('[data-testid="cbs-chapter-pill-2"]')) {
          if (selectedChapter === 2) {
            onStepChange(6);
          } else {
            onSelectChapter(2);
          }
        } else {
          onStepChange(6);
        }
        break;
      }
      case 'pick-verse': {
        if (zoomedBookId === 'isaiah' && selectedChapter === 53) {
          onOpenVerse(53, 11);
        } else {
          onOpenVerse(selectedChapter, 1);
        }
        break;
      }
      case 'select-word': {
        const lightChip = document.querySelector(
          '[data-testid="vsf-word-chips"] button[data-word-gloss="light"]'
        ) as HTMLButtonElement | null;
        const fallbackChip = document.querySelector(
          '[data-testid="vsf-word-chips"] button[data-word-index="2"], [data-testid="vsf-word-chips"] button'
        ) as HTMLButtonElement | null;
        if (lightChip) {
          lightChip.click();
        } else if (fallbackChip) {
          fallbackChip.click();
        } else {
          onStepChange(8);
        }
        break;
      }
      case 'examine-image':
        onStepChange(9);
        break;
      case 'translation-history':
        onStepChange(10);
        break;
      case 'return-home':
        onReturnHome();
        break;
    }
  }, [
    clearAutoTimer,
    currentStep.id,
    onFlipToRead,
    onOpenBook,
    onOpenVerse,
    onReturnHome,
    onSelectBook,
    onSelectChapter,
    onStepChange,
    selectedBookId,
    selectedChapter,
    zoomedBookId,
  ]);

  const handleBackClick = useCallback(() => {
    clearAutoTimer();
    if (clampedStepIndex <= 0) return;
    const prevIdx = clampedStepIndex - 1;
    const prevId = TOUR_STEPS[prevIdx].id;

    if (prevId === 'select-book') {
      onEnsureCanonView();
      onStepChange(0);
      return;
    }
    if (prevId === 'open-book') {
      const targetBook = zoomedBookId || selectedBookId || 'isaiah';
      onEnsureCanonView();
      window.setTimeout(() => onSelectBook(targetBook), 40);
      onStepChange(1);
      return;
    }
    if (prevId === 'click-read' && bookMode === 'read') {
      onFlipToOverview();
      onStepChange(4);
      return;
    }
    if (prevId === 'pick-verse' && readVerse !== null) {
      onCloseVerse();
      onStepChange(6);
      return;
    }
    onStepChange(prevIdx);
  }, [
    bookMode,
    clampedStepIndex,
    clearAutoTimer,
    onCloseVerse,
    onEnsureCanonView,
    onFlipToOverview,
    onSelectBook,
    onStepChange,
    readVerse,
    selectedBookId,
    zoomedBookId,
  ]);

  const hasLightWord = useMemo(() => {
    if (!isActive || zoomedBookId !== 'isaiah' || selectedChapter !== 53 || readVerse !== 11) {
      return false;
    }
    return true;
  }, [isActive, readVerse, selectedChapter, zoomedBookId]);

  const copy = currentStep.getCopy(
    {
      bookId: zoomedBookId ?? selectedBookId,
      bookName: localizeBookName(zoomedBookId ?? zoomedBookName ?? 'isaiah', lang),
      chapter: selectedChapter,
      verse: readVerse,
      hasLightWord,
    },
    t
  );

  const popLayout = computePopoverLayout(
    spotRect,
    currentStep.preferredPlacement,
    popoverSize.w,
    popoverSize.h,
    viewport.w,
    viewport.h
  );

  const arrowStyle: React.CSSProperties | undefined =
    popLayout.placement === 'top' || popLayout.placement === 'bottom'
      ? { left: `${popLayout.arrowOffset - 6}px` }
      : popLayout.placement === 'left' || popLayout.placement === 'right'
        ? { top: `${popLayout.arrowOffset - 6}px` }
        : undefined;

  const toastNode = showCompleteToast ? (
    <div className="gt-complete-toast" role="status" data-testid="guided-tour-complete-toast">
      <CheckCircle2 size={18} className="gt-complete-icon" />
      <span>
        <strong>{t('tour.completeStrong')}</strong> {t('tour.completeText')}
      </span>
      <button
        type="button"
        className="gt-complete-close"
        onClick={() => setShowCompleteToast(false)}
        aria-label={t('tour.dismissComplete')}
      >
        <X size={14} />
      </button>
    </div>
  ) : null;

  if (!isActive) {
    return toastNode && typeof document !== 'undefined'
      ? createPortal(toastNode, document.body)
      : null;
  }

  const overlayNode = (
    <>
      <div
        className={`gt-layer ${isAnimating ? 'is-hidden-anim' : ''}`}
        data-testid="guided-tour-overlay"
        data-tour-step={currentStep.id}
      >
        {/* 4-Panel Spotlight Scrim leaving cutout completely clear & interactive */}
        {spotRect ? (
          <>
            <div
              className="gt-scrim"
              style={{ top: 0, left: 0, width: '100vw', height: Math.max(0, spotRect.top) }}
            />
            <div
              className="gt-scrim"
              style={{
                top: spotRect.top,
                left: 0,
                width: Math.max(0, spotRect.left),
                height: spotRect.height,
              }}
            />
            <div
              className="gt-scrim"
              style={{
                top: spotRect.top,
                left: spotRect.left + spotRect.width,
                width: Math.max(0, viewport.w - (spotRect.left + spotRect.width)),
                height: spotRect.height,
              }}
            />
            <div
              className="gt-scrim"
              style={{
                top: spotRect.top + spotRect.height,
                left: 0,
                width: '100vw',
                height: Math.max(0, viewport.h - (spotRect.top + spotRect.height)),
              }}
            />
            <div
              className={`gt-spotlight-ring ${
                currentStep.actionKind === 'click' ? 'is-interactive' : ''
              }`}
              data-testid="guided-tour-spotlight"
              style={{
                top: spotRect.top,
                left: spotRect.left,
                width: spotRect.width,
                height: spotRect.height,
              }}
            />
          </>
        ) : (
          <div className="gt-scrim" style={{ inset: 0 }} />
        )}

        {/* Floating Archival Pendo Coachmark Card */}
        <div
          ref={popoverRef}
          role="dialog"
          aria-modal="false"
          aria-label={t('tour.dialogAria', {
            n: clampedStepIndex + 1,
            total: TOUR_STEPS.length,
            title: copy.title,
          })}
          className="gt-popover"
          data-placement={popLayout.placement}
          data-testid="guided-tour-popover"
          style={{
            top: `${Math.round(popLayout.top)}px`,
            left: `${Math.round(popLayout.left)}px`,
          }}
        >
          {popLayout.placement !== 'docked' && (
            <span className="gt-arrow" style={arrowStyle} aria-hidden="true" />
          )}

          {/* Segmented Progress Hairline */}
          <div
            className="gt-progress"
            style={{ gridTemplateColumns: `repeat(${TOUR_STEPS.length}, minmax(0, 1fr))` }}
            aria-hidden="true"
          >
            {TOUR_STEPS.map((st, idx) => (
              <span
                key={st.id}
                className={`gt-progress-seg ${
                  idx < clampedStepIndex
                    ? 'is-done'
                    : idx === clampedStepIndex
                      ? 'is-active'
                      : ''
                }`}
              />
            ))}
          </div>

          <div className="gt-head">
            <div className="gt-step-meta">
              <span className="gt-step-count" data-testid="guided-tour-step-counter">
                {t('tour.stepCount', { n: clampedStepIndex + 1, total: TOUR_STEPS.length })}
              </span>
              <span className="gt-action-pill">
                {currentStep.actionKind === 'click' ? (
                  <MousePointerClick size={11} />
                ) : currentStep.actionKind === 'scroll' ? (
                  <ScrollText size={11} />
                ) : (
                  <Sparkles size={11} />
                )}
                <span>{t(currentStep.actionBadgeKey)}</span>
              </span>
            </div>

            <button
              type="button"
              className="gt-close-btn"
              onClick={() => {
                clearAutoTimer();
                onClose();
              }}
              aria-label={t('tour.exitAria')}
              title={t('tour.exitTitle')}
              data-testid="guided-tour-close-btn"
            >
              <X size={15} />
            </button>
          </div>

          <h3 className="gt-title" data-testid="guided-tour-title">
            {copy.title}
          </h3>

          <p className="gt-body">{copy.body}</p>

          {copy.cue && (
            <div className="gt-cue">
              <span className="gt-cue-dot" aria-hidden="true" />
              <span>{copy.cue}</span>
            </div>
          )}

          <div className="gt-footer">
            <div className="gt-footer-left">
              <button
                type="button"
                className="gt-btn"
                disabled={clampedStepIndex === 0}
                onClick={handleBackClick}
                data-testid="guided-tour-back-btn"
              >
                <ArrowLeft size={13} />
                <span>{t('tour.back')}</span>
              </button>
              <button
                type="button"
                className="gt-btn gt-btn--ghost"
                onClick={() => {
                  clearAutoTimer();
                  onClose();
                }}
                data-testid="guided-tour-skip-btn"
              >
                {t('tour.skip')}
              </button>
            </div>

            <button
              type="button"
              className="gt-btn gt-btn--primary"
              onClick={handleNextClick}
              data-testid="guided-tour-next-btn"
            >
              <span>{copy.nextLabel ?? t('tour.next')}</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>
      {toastNode}
    </>
  );

  return typeof document !== 'undefined' ? createPortal(overlayNode, document.body) : overlayNode;
};

export default GuidedTour;
