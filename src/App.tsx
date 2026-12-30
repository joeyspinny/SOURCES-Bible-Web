import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Info,
  Layers,
  MessageSquarePlus,
  Navigation,
  ScrollText,
  Table2,
  User,
  X,
} from 'lucide-react';
import { useBibleData } from './hooks/useBibleData';
import { ContinuousBibleStage } from './components/ContinuousBibleStage';
import { BookFlowDiagram } from './components/BookFlowDiagram';
import { BookReadView } from './components/BookReadView';
import { BookOpeningTransition } from './components/BookOpeningTransition';
import { BookPageTurnOverlay } from './components/BookPageTurnOverlay';
import { ManuscriptModal } from './components/ManuscriptModal';
import { TraditionGuideDrawer } from './components/TraditionGuideDrawer';
import { NarrativeHistoryView } from './components/NarrativeHistoryView';
import { WebOrientationOverlay } from './components/WebOrientationOverlay';
import { GuidedTour } from './components/GuidedTour';
import { FeedbackComposer } from './components/FeedbackComposer';
import { ShareCardModal } from './components/ShareCardModal';
import { BboxFixToastTray } from './components/BboxFixToastTray';
import { ConcordanceDrawer } from './components/ConcordanceDrawer';
import { ScripturePixelsDrawer } from './components/ScripturePixelsDrawer';
import { CampaignHub } from './components/CampaignHub';
import { CodexReaderView } from './components/CodexReaderView';
import {
  OptionalLoginPrompt,
  type OptionalLoginReason,
} from './components/OptionalLoginPrompt';
import {
  EngagementProfileDrawer,
  type EngagementDrawerTab,
} from './components/EngagementProfileDrawer';
import {
  CODEX_FOLIO_PIVOT_EVENT,
  type CodexFolioPivotPayload,
} from './components/VerseScrollFlowInspector';
import { UnifiedSearchBox } from './components/UnifiedSearchBox';
import { fetchCampaignsList } from './utils/campaignApi';
import {
  captureAuthTokenFromUrl,
  fetchAuthMe,
  fetchAuthProviders,
  fetchNotifications,
  getAuthEngagementSnapshot,
  markFirstActionLoginPromptSeen,
  shouldShowFirstActionLoginPrompt,
  subscribeAuthEngagement,
  trackEngagementEvent,
  type AuthEngagementSnapshot,
} from './utils/authEngagementApi';
import {
  useConcordanceSearch,
  type ConcordanceMode,
} from './hooks/useConcordanceSearch';
import type { SupportedCodexId } from './hooks/useCodexFolioData';
import type { PixelWordQuery } from './hooks/usePixelLookup';
import type { SpixDatasetDescriptor } from './types/spix';
import {
  SPIX_DATASETS,
  findSpixDatasetsForBook,
  loadSpixManifestDatasets,
} from './utils/spixStore';
import {
  getCollectionById,
  getCollectionForManuscript,
  getCollectionsForTradition,
  getTraditionColor,
} from './constants/traditions';
import { getBookBindingPalette } from './constants/bookBindings';
import { buildGoldFoilSvgString, getBookHologram } from './data/holograms';
import { assetUrl } from './utils/assetUrl';
import {
  buildPixelWordQueryFromTarget,
  resolveConcordanceWordMatch,
  type ConcordanceTargetSpec,
} from './utils/concordanceWordMatch';
import {
  buildDeepLinkUrl,
  parseDeepLink,
  syncDeepLinkUrl,
  type CampaignDeepLinkTab,
  type VerseInspectorTab,
} from './utils/deepLink';
import {
  normalizeUnifiedSearchText,
  parseDirectPassageQuery,
  searchBooks,
  searchManuscripts,
} from './utils/unifiedSearch';
import type { CrossRefOrigin } from './components/CloudOfWitnessesPanel';
import type { ParsedScriptureRef } from './utils/commentaryRefs';
import type { ShareCardPayload } from './utils/shareCardGenerator';
import { telemetry } from './utils/telemetry';
import type { BookAnalysis, Manuscript, ManuscriptTradition, VerseProvenance } from './types/bible';
import { defaultTranslationForLang } from './data/translationCatalog';
import { useLanguage } from './i18n';
import {
  getLocalizedAssumptionLevel,
  getLocalizedBookOverview,
  useLocalizedDataset,
  useLocalizedStoryManuscriptExamples,
} from './i18n/localizedData';
import { localizeTestament, localizeTradition } from './i18n/bibleBooks';

const TRADITION_OPTION_IDS = ['pre_dss_hebrew','dead_sea_scrolls','masoretic','septuagint','samaritan_pentateuch','syriac_peshitta','latin_vulgate','nt_papyri','alexandrian_uncials','byzantine_western'] as const;

type TopSection = 'explore' | 'sources' | 'story';
type ExploreMode = 'visual' | 'table';
type BookMode = 'overview' | 'read';

interface CodexReaderState {
  codexId: SupportedCodexId;
  initialFolio?: string | null;
  initialVerse?: {
    bookId: string;
    chapter: number;
    verse: number;
    wordIndex?: number;
  } | null;
  originLabel?: string;
}

type SortField =
  | 'order'
  | 'name'
  | 'oldestSourceAgeYears'
  | 'averageOldestSourceAgeYears'
  | 'medianOldestSourceAgeYears'
  | 'chapterCount';

const ORIENTATION_SEEN_KEY = 'sources-web-orientation-seen-v1';

function parseReviewDeepLinkParams(search: string): {
  wordIndex: number | null;
  ms: string | null;
  review: boolean;
} {
  if (!search) return { wordIndex: null, ms: null, review: false };
  const params = new URLSearchParams(search);
  const rawWi = params.get('wi')?.trim();
  let wordIndex: number | null = null;
  if (rawWi !== undefined && rawWi !== null && rawWi !== '') {
    const num = Number(rawWi);
    if (Number.isInteger(num) && num >= 0) {
      wordIndex = num;
    }
  }
  const ms = params.get('ms')?.trim() || null;
  const rawReview = params.get('review')?.trim().toLowerCase();
  const review = rawReview === '1' || rawReview === 'true';
  return { wordIndex, ms, review };
}

function getInitialOrientationState(): { isOpen: boolean; startTour: boolean } {
  if (typeof window === 'undefined') {
    return { isOpen: false, startTour: false };
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get('tour') === '1' || params.get('howto') === '1') {
    return { isOpen: false, startTour: true };
  }
  if (params.get('orient') === '1') {
    return { isOpen: true, startTour: false };
  }
  if (
    params.get('skipIntro') === '1' ||
    params.get('feed') === '1' ||
    parseDeepLink(window.location.search, window.location.pathname).hasDeepLink
  ) {
    return { isOpen: false, startTour: false };
  }
  try {
    if (window.localStorage.getItem(ORIENTATION_SEEN_KEY) !== '1') {
      return { isOpen: true, startTour: false };
    }
  } catch {
    // Ignore storage access errors
  }
  return { isOpen: false, startTour: false };
}

export function App(): React.ReactElement {
  const { lang, setLang, t } = useLanguage();
  const { dataset: rawDataset, isUsingCompiledDataset } = useBibleData();
  const dataset = useLocalizedDataset(rawDataset);
  const { getForBook: getStoryExampleForBook } = useLocalizedStoryManuscriptExamples();

  const booksById = useMemo(() => {
    const map: Record<string, BookAnalysis> = {};
    for (const b of dataset.books) map[b.id] = b;
    return map;
  }, [dataset.books]);

  const manuscriptsById = useMemo(() => {
    const map: Record<string, Manuscript> = {};
    for (const m of dataset.manuscripts) map[m.id] = m;
    return map;
  }, [dataset.manuscripts]);

  const versesByBookId = useMemo(() => {
    const map: Record<string, VerseProvenance[]> = {};
    for (const v of dataset.verseProvenances) {
      if (!map[v.bookId]) map[v.bookId] = [];
      map[v.bookId].push(v);
    }
    for (const id of Object.keys(map)) {
      map[id].sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);
    }
    return map;
  }, [dataset.verseProvenances]);

  const initialDeepLink = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseDeepLink(window.location.search, window.location.pathname)
        : { hasDeepLink: false },
    []
  );
  const initialReviewParams = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseReviewDeepLinkParams(window.location.search)
        : { wordIndex: null, ms: null, review: false },
    []
  );
  const initialValidBookId = useMemo(() => {
    if (!initialDeepLink.book) return null;
    if (booksById[initialDeepLink.book]) return initialDeepLink.book;
    const match = dataset.books.find(
      (b) =>
        b.id.toLowerCase() === initialDeepLink.book ||
        b.name.toLowerCase() === initialDeepLink.book ||
        b.abbreviation.toLowerCase() === initialDeepLink.book
    );
    return match?.id ?? null;
  }, [initialDeepLink.book, booksById, dataset.books]);

  const initialHasVerseTarget = Boolean(
    initialValidBookId && (initialDeepLink.v !== undefined || initialDeepLink.mode === 'read')
  );

  const initialValidSourceId = useMemo(() => {
    if (!initialDeepLink.source) return null;
    if (manuscriptsById[initialDeepLink.source]) return initialDeepLink.source;
    const lower = initialDeepLink.source.toLowerCase();
    const match = dataset.manuscripts.find((m) => m.id.toLowerCase() === lower);
    return match?.id ?? null;
  }, [initialDeepLink.source, manuscriptsById, dataset.manuscripts]);

  const initialOrientation = useMemo(() => getInitialOrientationState(), []);
  const [isOrientationOpen, setIsOrientationOpen] = useState<boolean>(initialOrientation.isOpen);
  const [orientationSessionKey, setOrientationSessionKey] = useState<number>(0);
  const [isTourActive, setIsTourActive] = useState<boolean>(initialOrientation.startTour);
  const [tourStepIndex, setTourStepIndex] = useState<number>(0);

  const [topSection, setTopSection] = useState<TopSection>(
    !initialValidBookId && initialDeepLink.section ? initialDeepLink.section : 'explore'
  );
  const [campaignHubOpen, setCampaignHubOpen] = useState<boolean>(
    (initialDeepLink.game === 'campaign' ||
      Boolean(initialDeepLink.improvements) ||
      Boolean(initialDeepLink.item)) &&
      !initialHasVerseTarget
  );
  const [campaignHubTab, setCampaignHubTab] = useState<CampaignDeepLinkTab>(
    initialDeepLink.campaignTab ??
      (initialDeepLink.improvements || initialDeepLink.item ? 'improvements' : 'verify')
  );
  const [campaignHighlightItemId, setCampaignHighlightItemId] = useState<string | null>(
    initialDeepLink.item ?? null
  );
  const [campaignSlug, setCampaignSlug] = useState<string>(
    initialDeepLink.campaign && initialDeepLink.campaign !== 'advent-nativity'
      ? initialDeepLink.campaign
      : 'community-second-witness'
  );
  const [campaignsAwaitingCount, setCampaignsAwaitingCount] = useState<number>(0);
  const [storyExampleId, setStoryExampleId] = useState<string | null>(
    initialDeepLink.storyExampleId ?? null
  );
  const [exploreMode, setExploreMode] = useState<ExploreMode>('visual');
  const [translationId, setTranslationId] = useState<string>(
    () => initialDeepLink.t ?? defaultTranslationForLang(lang)
  );
  const userPickedTranslationRef = useRef<boolean>(Boolean(initialDeepLink.t));
  const lastLangRef = useRef(lang);

  useEffect(() => {
    if (lastLangRef.current === lang) return;
    lastLangRef.current = lang;
    if (
      !userPickedTranslationRef.current ||
      translationId === defaultTranslationForLang(lang === 'es' ? 'en' : 'es')
    ) {
      setTranslationId(defaultTranslationForLang(lang));
    }
  }, [lang, translationId]);

  const handleChangeTranslation = useCallback((nextId: string) => {
    userPickedTranslationRef.current = true;
    setTranslationId(nextId);
  }, []);
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [traditionFilter, setTraditionFilter] = useState<ManuscriptTradition | 'ALL'>('ALL');

  const [selectedBookId, setSelectedBookId] = useState<string | null>(initialValidBookId);
  const [zoomedBookId, setZoomedBookId] = useState<string | null>(initialValidBookId);
  const [bookTransition, setBookTransition] = useState<{
    bookId: string;
    direction: 'open' | 'close';
  } | null>(null);
  const [pageTurn, setPageTurn] = useState<{
    direction: 'forward' | 'backward';
    targetMode: BookMode;
  } | null>(null);
  const [bookMode, setBookMode] = useState<BookMode>(
    initialValidBookId && (initialDeepLink.mode === 'read' || initialDeepLink.v !== undefined)
      ? 'read'
      : 'overview'
  );
  const [selectedChapter, setSelectedChapter] = useState<number>(initialDeepLink.ch ?? 1);
  const [readVerse, setReadVerse] = useState<number | null>(
    initialValidBookId && initialDeepLink.v !== undefined ? initialDeepLink.v : null
  );
  const [verseInspectorTab, setVerseInspectorTab] = useState<VerseInspectorTab>(
    initialDeepLink.tab ?? 'scroll'
  );
  const [targetCommentatorId, setTargetCommentatorId] = useState<string | null>(
    initialDeepLink.commentator ?? null
  );
  const [crossRefStack, setCrossRefStack] = useState<CrossRefOrigin[]>([]);
  const activeCrossRefOrigin = crossRefStack[crossRefStack.length - 1] ?? null;
  // One-time initial deep-link seeds (never overwritten by outgoing inspect callbacks to prevent ping-pong loops)
  const [initialDeepLinkWord, setInitialDeepLinkWord] = useState<string | null>(
    initialDeepLink.w ??
      (initialReviewParams.wordIndex !== null ? String(initialReviewParams.wordIndex) : null)
  );
  const [initialDeepLinkWordIndex, setInitialDeepLinkWordIndex] = useState<number | null>(
    initialReviewParams.wordIndex
  );
  const [initialDeepLinkWitness, setInitialDeepLinkWitness] = useState<string | null>(
    initialDeepLink.ms ?? initialReviewParams.ms ?? null
  );
  const [autoHighlightReview, setAutoHighlightReview] = useState<boolean>(
    initialReviewParams.review
  );
  const [initialWordQuery, setInitialWordQuery] = useState<PixelWordQuery | null>(null);
  const [wordTargetNonce, setWordTargetNonce] = useState<number>(0);
  const [isResolvingConcordanceWord, setIsResolvingConcordanceWord] = useState<boolean>(false);
  const concordanceResolveSeqRef = useRef<number>(0);
  // Outgoing synced URL state updated by VerseScrollFlowInspector
  const [verseWordParam, setVerseWordParam] = useState<string | null>(
    initialDeepLink.w ??
      (initialReviewParams.wordIndex !== null ? String(initialReviewParams.wordIndex) : null)
  );
  const [verseWitnessId, setVerseWitnessId] = useState<string | null>(
    initialDeepLink.ms ?? initialReviewParams.ms ?? null
  );
  const [shareCardPayload, setShareCardPayload] = useState<ShareCardPayload | null>(null);

  const [selectedTradition, setSelectedTradition] = useState<ManuscriptTradition | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);

  const [activeManuscriptId, setActiveManuscriptId] = useState<string | null>(initialValidSourceId);
  const [codexReaderState, setCodexReaderState] = useState<CodexReaderState | null>(() =>
    initialDeepLink.codex
      ? {
          codexId: initialDeepLink.codex,
          initialFolio: initialDeepLink.folio ?? null,
          originLabel: 'SOURCES Bible',
        }
      : null,
  );
  const [showMethodologyModal, setShowMethodologyModal] = useState(false);

  const [concordanceOpen, setConcordanceOpen] = useState(false);
  const [concordanceQuery, setConcordanceQuery] = useState('');
  const [debouncedConcordanceQuery, setDebouncedConcordanceQuery] = useState('');
  const [concordanceMode, setConcordanceMode] = useState<ConcordanceMode>('all');
  const [concordanceStrongsOverride, setConcordanceStrongsOverride] = useState<string | null>(null);
  const [concordanceBookFilter, setConcordanceBookFilter] = useState<string | null>(null);
  const [concordanceTestamentFilter, setConcordanceTestamentFilter] = useState<'all' | 'OT' | 'NT'>('all');
  const [xrayBookSession, setXrayBookSession] = useState<{
    bookId: string;
    hits: Array<{ chapter: number; verse: number }>;
    currentIndex: number;
    wordToken: string | null;
    targetSpec: ConcordanceTargetSpec | null;
    label: string;
    wordMatchStatus?: 'resolving' | 'matched' | 'not_in_original';
  } | null>(null);

  const [sortField, setSortField] = useState<SortField>('order');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const [spixDatasets, setSpixDatasets] = useState<SpixDatasetDescriptor[]>(SPIX_DATASETS);
  const [spixDrawer, setSpixDrawer] = useState<{
    isOpen: boolean;
    datasetId: string;
    chapter?: number;
    verse?: number;
  }>({
    isOpen: false,
    datasetId: SPIX_DATASETS[0]?.id ?? 'vaticanus-1jn',
  });

  const [authSnapshot, setAuthSnapshot] = useState<AuthEngagementSnapshot>(() =>
    getAuthEngagementSnapshot(),
  );
  const [profileDrawerOpen, setProfileDrawerOpen] = useState(false);
  const [profileDrawerTab, setProfileDrawerTab] = useState<EngagementDrawerTab>('journey');
  const [loginPromptState, setLoginPromptState] = useState<{
    isOpen: boolean;
    reason: OptionalLoginReason;
  }>({ isOpen: false, reason: 'manual' });
  const pendingLoginActionRef = useRef<(() => void) | null>(null);
  const [feedbackOpenNonce, setFeedbackOpenNonce] = useState(0);
  const trackedMilestonesRef = useRef<Set<string>>(new Set());

  const trackMilestoneOnce = useCallback(
    (eventKey: string, meta?: Record<string, unknown>) => {
      if (trackedMilestonesRef.current.has(eventKey)) return;
      const alreadyDone = getAuthEngagementSnapshot().engagement.milestones.some(
        (m) => m.key === eventKey && m.completed,
      );
      if (alreadyDone) {
        trackedMilestonesRef.current.add(eventKey);
        return;
      }
      trackedMilestonesRef.current.add(eventKey);
      void trackEngagementEvent(eventKey, meta, 'milestone');
    },
    [],
  );

  useEffect(() => {
    captureAuthTokenFromUrl();
    void fetchAuthProviders();
    void fetchAuthMe();
    void fetchNotifications();
    return subscribeAuthEngagement((next) => {
      setAuthSnapshot(next);
    });
  }, []);

  const flushPendingLoginAction = useCallback(() => {
    const action = pendingLoginActionRef.current;
    pendingLoginActionRef.current = null;
    if (action) {
      action();
    }
  }, []);

  const requestOptionalLoginOnce = useCallback(
    (reason: 'fix_mapping' | 'feedback', onProceed: () => void) => {
      if (!shouldShowFirstActionLoginPrompt()) {
        onProceed();
        return;
      }
      pendingLoginActionRef.current = onProceed;
      setLoginPromptState({ isOpen: true, reason });
    },
    [],
  );

  const handleCloseLoginPrompt = useCallback(() => {
    if (loginPromptState.reason !== 'manual') {
      markFirstActionLoginPromptSeen();
    }
    setLoginPromptState((prev) => ({ ...prev, isOpen: false }));
    flushPendingLoginAction();
  }, [flushPendingLoginAction, loginPromptState.reason]);

  const handleContinueWithoutSignIn = useCallback(() => {
    markFirstActionLoginPromptSeen();
    setLoginPromptState((prev) => ({ ...prev, isOpen: false }));
    flushPendingLoginAction();
  }, [flushPendingLoginAction]);

  const handleSignedInFromPrompt = useCallback(() => {
    markFirstActionLoginPromptSeen();
    setLoginPromptState((prev) => ({ ...prev, isOpen: false }));
    void fetchAuthMe(true);
    void fetchNotifications();
    flushPendingLoginAction();
  }, [flushPendingLoginAction]);

  useEffect(() => {
    let cancelled = false;
    loadSpixManifestDatasets().then((list) => {
      if (!cancelled && list.length > 0) {
        setSpixDatasets(list);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshCampaignAwaitingCount = useCallback(() => {
    fetchCampaignsList()
      .then((res) => {
        if (!Array.isArray(res?.campaigns)) return;
        const totalAwaiting = res.campaigns.reduce(
          (sum, c) => sum + Math.max(0, Number(c.awaitingSecondWitnessCount || 0)),
          0
        );
        setCampaignsAwaitingCount(totalAwaiting);
      })
      .catch(() => {
        // Keep quiet if offline
      });
  }, []);

  useEffect(() => {
    refreshCampaignAwaitingCount();
  }, [refreshCampaignAwaitingCount]);

  const handleOpenSpixDrawer = useCallback(
    (datasetId?: string, chapter?: number, verse?: number) => {
      const targetId = datasetId || spixDatasets[0]?.id || 'vaticanus-1jn';
      setSpixDrawer({
        isOpen: true,
        datasetId: targetId,
        chapter,
        verse,
      });
    },
    [spixDatasets],
  );

  const handleVerseInspectChange = useCallback(
    (wordParam: string | null, witnessId: string | null) => {
      setVerseWordParam((prev) => (prev === wordParam ? prev : wordParam));
      setVerseWitnessId((prev) => (prev === witnessId ? prev : witnessId));
    },
    []
  );

  // Sync deep-link query params seamlessly as user navigates verses, words, sources, and campaigns
  useEffect(() => {
    syncDeepLinkUrl({
      game: campaignHubOpen ? 'campaign' : null,
      campaign: campaignHubOpen ? campaignSlug : null,
      improvements: campaignHubOpen && campaignHubTab === 'improvements',
      campaignTab: campaignHubOpen ? campaignHubTab : null,
      item:
        campaignHubOpen && campaignHubTab === 'improvements'
          ? campaignHighlightItemId
          : null,
      codex: codexReaderState?.codexId ?? null,
      folio: codexReaderState?.initialFolio ?? null,
      book: campaignHubOpen ? null : zoomedBookId,
      mode: !campaignHubOpen && zoomedBookId ? bookMode : undefined,
      section: !campaignHubOpen && !zoomedBookId && topSection !== 'explore' ? topSection : undefined,
      storyExampleId: !campaignHubOpen && !zoomedBookId && topSection === 'story' ? storyExampleId : null,
      ch: !campaignHubOpen && zoomedBookId && bookMode === 'read' ? selectedChapter : null,
      v: !campaignHubOpen && zoomedBookId && bookMode === 'read' ? readVerse : null,
      w: !campaignHubOpen && zoomedBookId && bookMode === 'read' && readVerse !== null ? verseWordParam : null,
      ms: !campaignHubOpen && zoomedBookId && bookMode === 'read' && readVerse !== null ? verseWitnessId : null,
      source: activeManuscriptId,
      t: translationId,
      tab: !campaignHubOpen && zoomedBookId && bookMode === 'read' && readVerse !== null ? verseInspectorTab : null,
      commentator:
        !campaignHubOpen && zoomedBookId && bookMode === 'read' && readVerse !== null && verseInspectorTab === 'witnesses'
          ? targetCommentatorId
          : null,
    });
  }, [
    campaignHubOpen,
    campaignHubTab,
    campaignHighlightItemId,
    campaignSlug,
    codexReaderState,
    zoomedBookId,
    bookMode,
    topSection,
    storyExampleId,
    selectedChapter,
    readVerse,
    verseWordParam,
    verseWitnessId,
    activeManuscriptId,
    translationId,
    verseInspectorTab,
    targetCommentatorId,
  ]);

  // Restore state on Browser Back / Forward (e.g. returning from a commentator cross-reference)
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseDeepLink(window.location.search, window.location.pathname);
      const reviewParams = parseReviewDeepLinkParams(window.location.search);
      if (parsed.codex) {
        setCodexReaderState({
          codexId: parsed.codex,
          initialFolio: parsed.folio ?? null,
          originLabel: 'SOURCES Bible',
        });
      } else {
        setCodexReaderState(null);
      }
      const matchedBook = parsed.book ? booksById[parsed.book] : undefined;
      const hasVerseTarget = Boolean(
        matchedBook && (parsed.v !== undefined || parsed.mode === 'read'),
      );
      if (
        (parsed.game === 'campaign' || parsed.improvements || parsed.item) &&
        !hasVerseTarget
      ) {
        setCampaignHubTab(
          parsed.campaignTab ??
            (parsed.improvements || parsed.item ? 'improvements' : 'verify'),
        );
        setCampaignHighlightItemId(parsed.item ?? null);
        setCampaignHubOpen(true);
        if (parsed.campaign) {
          setCampaignSlug(
            parsed.campaign === 'advent-nativity' ? 'community-second-witness' : parsed.campaign,
          );
        }
        return;
      }
      setCampaignHubOpen(false);
      setCampaignHighlightItemId(null);
      if (matchedBook) {
        setTopSection('explore');
        setSelectedBookId(matchedBook.id);
        setZoomedBookId(matchedBook.id);
        setBookMode(parsed.mode === 'read' || parsed.v !== undefined ? 'read' : 'overview');
        setSelectedChapter(parsed.ch ?? 1);
        setReadVerse(parsed.v ?? null);
        setVerseInspectorTab(parsed.tab ?? 'scroll');
        setTargetCommentatorId(parsed.commentator ?? null);
        setCrossRefStack([]);
        const targetMs = parsed.ms ?? reviewParams.ms ?? null;
        const targetWord =
          parsed.w ?? (reviewParams.wordIndex !== null ? String(reviewParams.wordIndex) : null);
        setInitialDeepLinkWitness(targetMs);
        setVerseWitnessId(targetMs);
        setInitialDeepLinkWord(targetWord);
        setVerseWordParam(targetWord);
        setInitialDeepLinkWordIndex(reviewParams.wordIndex);
        setAutoHighlightReview(reviewParams.review);
        if (targetMs || targetWord !== null || reviewParams.wordIndex !== null || reviewParams.review) {
          setWordTargetNonce((n) => n + 1);
        }
      } else {
        setZoomedBookId(null);
        setSelectedBookId(null);
        setBookMode('overview');
        setReadVerse(null);
        setTargetCommentatorId(null);
        setCrossRefStack([]);
        if (parsed.section) {
          setTopSection(parsed.section);
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [booksById]);

  const selectedBook: BookAnalysis | null = selectedBookId ? booksById[selectedBookId] ?? null : null;
  const zoomedBook: BookAnalysis | null = zoomedBookId ? booksById[zoomedBookId] ?? null : null;
  const transitionBook: BookAnalysis | null = bookTransition
    ? booksById[bookTransition.bookId] ?? null
    : null;
  const activeManuscript = activeManuscriptId ? manuscriptsById[activeManuscriptId] ?? null : null;

  useEffect(() => {
    const trimmed = concordanceQuery.trim();
    if (!trimmed) {
      setDebouncedConcordanceQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedConcordanceQuery(trimmed);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [concordanceQuery]);

  const concordanceActiveInput =
    concordanceOpen || Boolean(debouncedConcordanceQuery) || Boolean(concordanceStrongsOverride)
      ? debouncedConcordanceQuery
      : '';

  const concordanceState = useConcordanceSearch(concordanceActiveInput, {
    mode: concordanceMode,
    translationId,
    bookFilter: concordanceBookFilter,
    testamentFilter: concordanceTestamentFilter,
    selectedStrongsOverride: concordanceStrongsOverride,
    pageSize: 30,
  });

  const activeHeatmapCounts =
    debouncedConcordanceQuery || concordanceStrongsOverride
      ? concordanceState.countsByBook
      : null;

  const zoomedBookFolioStyle = useMemo(() => {
    if (!zoomedBook) return undefined;
    const pal = getBookBindingPalette(zoomedBook);
    return {
      '--folio-leather': pal.leather,
      '--folio-leather-dark': pal.leatherDark,
      '--folio-leather-hi': pal.leatherHighlight,
      '--folio-gold': pal.gold,
      '--folio-headband': pal.headband,
    } as React.CSSProperties;
  }, [zoomedBook]);

  const zoomedBookGoldEmblemSvg = useMemo(() => {
    if (!zoomedBook) return null;
    const holo = getBookHologram(zoomedBook.id);
    return holo ? buildGoldFoilSvgString(holo, 'folio-emblem') : null;
  }, [zoomedBook]);

  const activeTelemetryScreen = useMemo(() => {
    if (codexReaderState || activeManuscriptId) return 'codex';
    if (zoomedBookId && bookMode === 'read' && readVerse !== null) {
      return verseInspectorTab === 'witnesses' ? 'witnesses' : 'provenance';
    }
    if (zoomedBookId) return 'scroll';
    if (topSection === 'story') return 'journey';
    if (topSection === 'sources') return 'codices_list';
    if (topSection === 'explore' && exploreMode === 'table') return 'search';
    return 'landing';
  }, [
    activeManuscriptId,
    bookMode,
    codexReaderState,
    exploreMode,
    readVerse,
    topSection,
    verseInspectorTab,
    zoomedBookId,
  ]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (codexReaderState) {
      const codexLabel =
        codexReaderState.codexId === 'leningrad-codex'
          ? 'Leningrad Codex'
          : codexReaderState.codexId === 'codex-sinaiticus'
            ? 'Codex Sinaiticus'
            : 'Codex Vaticanus';
      document.title = `${codexLabel} · Continuous Reader | SOURCES Bible`;
      return;
    }
    if (activeManuscript) {
      document.title = `${activeManuscript.name} (${activeManuscript.siglum}) | SOURCES Bible`;
      return;
    }
    if (campaignHubOpen) {
      document.title = 'Manuscript Validation Campaigns | SOURCES Bible';
      return;
    }
    if (zoomedBook) {
      if (bookMode === 'read' && readVerse !== null) {
        const viewLabel =
          verseInspectorTab === 'witnesses' ? 'Cloud of Witnesses' : 'Manuscript Scroll';
        document.title = `${zoomedBook.name} ${selectedChapter}:${readVerse} — ${viewLabel} | SOURCES Bible`;
        return;
      }
      if (bookMode === 'read') {
        document.title = `${zoomedBook.name} ${selectedChapter} | SOURCES Bible`;
        return;
      }
      document.title = `${zoomedBook.name} Overview | SOURCES Bible`;
      return;
    }
    if (topSection === 'story') {
      document.title = 'How We Got the Bible — Story | SOURCES Bible';
    } else if (topSection === 'sources') {
      document.title = 'Ancient Manuscript Sources | SOURCES Bible';
    } else if (topSection === 'explore' && exploreMode === 'table') {
      document.title = '66-Book Source Analysis | SOURCES Bible';
    } else {
      document.title = 'SOURCES Bible';
    }
  }, [
    activeManuscript,
    bookMode,
    campaignHubOpen,
    codexReaderState,
    exploreMode,
    readVerse,
    selectedChapter,
    topSection,
    verseInspectorTab,
    zoomedBook,
  ]);

  useEffect(() => {
    telemetry.init();
    return () => telemetry.destroy();
  }, []);

  useEffect(() => {
    telemetry.setContext({
      screen: activeTelemetryScreen,
      bookId: zoomedBookId ?? selectedBookId,
      chapter: zoomedBookId && bookMode === 'read' ? selectedChapter : null,
      verse: zoomedBookId && bookMode === 'read' ? readVerse : null,
      sourceId: codexReaderState?.codexId ?? activeManuscriptId,
    });
  }, [
    activeManuscriptId,
    activeTelemetryScreen,
    bookMode,
    codexReaderState,
    readVerse,
    selectedBookId,
    selectedChapter,
    zoomedBookId,
  ]);

  useEffect(() => {
    if (!activeManuscriptId) return;
    telemetry.trackCodexOpen(activeManuscriptId);
    trackMilestoneOnce('open_manuscript', { manuscriptId: activeManuscriptId });
  }, [activeManuscriptId, trackMilestoneOnce]);

  useEffect(() => {
    if (!codexReaderState?.codexId) return;
    trackMilestoneOnce('open_codex_reader', { codexId: codexReaderState.codexId });
  }, [codexReaderState?.codexId, trackMilestoneOnce]);

  useEffect(() => {
    if (!zoomedBookId || bookMode !== 'read' || readVerse === null) return;
    telemetry.trackVerseOpen(zoomedBookId, selectedChapter, readVerse);
    trackMilestoneOnce('open_manuscript', {
      bookId: zoomedBookId,
      chapter: selectedChapter,
      verse: readVerse,
    });
  }, [bookMode, readVerse, selectedChapter, trackMilestoneOnce, zoomedBookId]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) return;
    const timer = window.setTimeout(() => {
      telemetry.trackSearch(q);
      trackMilestoneOnce('run_unified_search', { query: q });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [searchQuery, trackMilestoneOnce]);

  useEffect(() => {
    if (!showMethodologyModal && !concordanceOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || codexReaderState) return;
      if (showMethodologyModal) {
        e.preventDefault();
        setShowMethodologyModal(false);
        return;
      }
      if (concordanceOpen) {
        e.preventDefault();
        setConcordanceOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [codexReaderState, concordanceOpen, showMethodologyModal]);

  const handleSelectTradition = (tradition: ManuscriptTradition | null) => {
    setSelectedTradition((prev) => {
      if (prev !== tradition) {
        setSelectedCollectionId(null);
      }
      return tradition;
    });
  };

  const handleChangeTraditionFilter = (tradition: ManuscriptTradition | 'ALL') => {
    setTraditionFilter(tradition);
    setSelectedCollectionId(null);
  };

  const markOrientationSeen = useCallback(() => {
    try {
      window.localStorage.setItem(ORIENTATION_SEEN_KEY, '1');
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleOpenIntro = useCallback(() => {
    setIsTourActive(false);
    setOrientationSessionKey((k) => k + 1);
    setIsOrientationOpen(true);
  }, []);

  const handleCloseOrientation = useCallback(() => {
    markOrientationSeen();
    setIsOrientationOpen(false);
  }, [markOrientationSeen]);

  const handleStartGuidedTour = useCallback(() => {
    markOrientationSeen();
    setCampaignHubOpen(false);
    setIsOrientationOpen(false);
    setBookTransition(null);
    setPageTurn(null);
    setZoomedBookId(null);
    setBookMode('overview');
    setReadVerse(null);
    setTargetCommentatorId(null);
    setCrossRefStack([]);
    setSelectedBookId(null);
    setSelectedTradition(null);
    setSelectedCollectionId(null);
    setActiveManuscriptId(null);
    setShowMethodologyModal(false);
    setSearchQuery('');
    setTraditionFilter('ALL');
    setTestamentFilter('ALL');
    setTopSection('explore');
    setExploreMode('visual');
    setTourStepIndex(0);
    setIsTourActive(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [markOrientationSeen]);

  const clearPendingWordTarget = useCallback(() => {
    concordanceResolveSeqRef.current += 1;
    setIsResolvingConcordanceWord(false);
    setInitialWordQuery(null);
  }, []);

  const handleTourOpenVerse = useCallback((ch: number, v: number) => {
    clearPendingWordTarget();
    setSelectedChapter(ch);
    setReadVerse(v);
    setVerseInspectorTab('scroll');
    setTargetCommentatorId(null);
    setCrossRefStack([]);
    setInitialDeepLinkWord(null);
    setInitialDeepLinkWitness(null);
    setVerseWordParam(null);
    setVerseWitnessId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [clearPendingWordTarget]);

  // Commit book Overview state immediately (used by Prev/Next within Overview & animation reveal midpoint)
  const commitBookOverview = useCallback(
    (bookId: string) => {
      const book = booksById[bookId];
      if (!book) return;
      clearPendingWordTarget();
      setCampaignHubOpen(false);
      telemetry.trackScrollOpen(bookId);
      trackMilestoneOnce('explore_3d_bible', { bookId });
      setTopSection('explore');
      setSelectedTradition(null);
      setSelectedCollectionId(null);
      setActiveManuscriptId(null);
      setSelectedBookId(bookId);
      setZoomedBookId(bookId);
      setBookMode('overview');
      setSelectedChapter(1);
      setReadVerse(null);
      setVerseInspectorTab('scroll');
      setTargetCommentatorId(null);
      setCrossRefStack([]);
      setXrayBookSession(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [booksById, clearPendingWordTarget, trackMilestoneOnce]
  );

  // Opening any book from Canon / Table / Story rotates & opens the collector's volume into its OVERVIEW page
  const handleEnterBook = useCallback(
    (bookId: string, skipAnimation = false) => {
      const book = booksById[bookId];
      if (!book) return;
      setCampaignHubOpen(false);
      setPageTurn(null);
      if (skipAnimation) {
        setBookTransition(null);
        commitBookOverview(bookId);
        return;
      }
      setSelectedTradition(null);
      setSelectedCollectionId(null);
      setActiveManuscriptId(null);
      setSelectedBookId(bookId);
      setBookTransition({ bookId, direction: 'open' });
    },
    [booksById, commitBookOverview]
  );

  // Immediately clear back to Canon (used at midpoint of Close Book animation & non-book Home clicks)
  const commitReturnToCanon = useCallback(() => {
    clearPendingWordTarget();
    setCampaignHubOpen(false);
    setZoomedBookId(null);
    setBookMode('overview');
    setReadVerse(null);
    setVerseInspectorTab('scroll');
    setTargetCommentatorId(null);
    setCrossRefStack([]);
    setXrayBookSession(null);
    setPageTurn(null);
    setSelectedBookId(null);
    setSelectedTradition(null);
    setSelectedCollectionId(null);
    setActiveManuscriptId(null);
    setShowMethodologyModal(false);
    setIsOrientationOpen(false);
    setTopSection('explore');
    setExploreMode('visual');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [clearPendingWordTarget]);

  // Home icon / Back to Canon: plays Close Book animation when currently inside a book, else returns straight to Canon
  const handleReturnHome = useCallback(() => {
    if (zoomedBookId && !bookTransition) {
      setPageTurn(null);
      setActiveManuscriptId(null);
      setShowMethodologyModal(false);
      setIsOrientationOpen(false);
      setBookTransition({ bookId: zoomedBookId, direction: 'close' });
      return;
    }
    setBookTransition(null);
    commitReturnToCanon();
  }, [zoomedBookId, bookTransition, commitReturnToCanon]);

  const handleBookTransitionMidpoint = useCallback(() => {
    if (!bookTransition) return;
    if (bookTransition.direction === 'open') {
      commitBookOverview(bookTransition.bookId);
    } else {
      commitReturnToCanon();
    }
  }, [bookTransition, commitBookOverview, commitReturnToCanon]);

  const handleBookTransitionComplete = useCallback(() => {
    setBookTransition(null);
  }, []);

  // Turn the page smoothly between Overview and Read
  const handleFlipBookMode = useCallback(
    (targetMode: BookMode) => {
      if (bookMode === targetMode && readVerse === null) return;
      if (pageTurn) return;
      const direction = targetMode === 'read' ? 'forward' : 'backward';
      setPageTurn({ direction, targetMode });
    },
    [bookMode, readVerse, pageTurn]
  );

  const handlePageTurnMidpoint = useCallback(() => {
    if (!pageTurn) return;
    setBookMode(pageTurn.targetMode);
    setReadVerse(null);
    setVerseInspectorTab('scroll');
    setTargetCommentatorId(null);
    setCrossRefStack([]);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pageTurn]);

  const handlePageTurnComplete = useCallback(() => {
    setPageTurn(null);
  }, []);

  const handleSwitchSection = useCallback((section: TopSection, exampleId: string | null = null) => {
    clearPendingWordTarget();
    setCampaignHubOpen(false);
    setBookTransition(null);
    setPageTurn(null);
    setZoomedBookId(null);
    setBookMode('overview');
    setReadVerse(null);
    setVerseInspectorTab('scroll');
    setTargetCommentatorId(null);
    setCrossRefStack([]);
    setXrayBookSession(null);
    setStoryExampleId(section === 'story' ? exampleId : null);
    setTopSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [clearPendingWordTarget]);

  const handleOpenStoryLiveFolio = useCallback(
    (
      bookId: string,
      chapter: number,
      verse: number,
      manuscriptId: string,
      wordParam?: string
    ) => {
      if (!booksById[bookId]) return;
      clearPendingWordTarget();
      setCampaignHubOpen(false);
      setBookTransition(null);
      setPageTurn(null);
      setSelectedTradition(null);
      setSelectedCollectionId(null);
      setActiveManuscriptId(null);
      setXrayBookSession(null);
      setTopSection('explore');
      setSelectedBookId(bookId);
      setZoomedBookId(bookId);
      setBookMode('read');
      setSelectedChapter(chapter);
      setReadVerse(verse);
      setVerseInspectorTab('scroll');
      setTargetCommentatorId(null);
      setCrossRefStack([]);
      setInitialDeepLinkWord(wordParam ?? null);
      setWordTargetNonce((n) => n + 1);
      setInitialDeepLinkWitness(manuscriptId);
      setVerseWordParam(wordParam ?? null);
      setVerseWitnessId(manuscriptId);
      telemetry.trackScrollOpen(bookId);
      telemetry.trackVerseOpen(bookId, chapter, verse);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [booksById, clearPendingWordTarget]
  );

  const handleNavigateToCrossRef = useCallback(
    (ref: ParsedScriptureRef, fromCommentatorId: string) => {
      if (!booksById[ref.bookId]) return;
      const originBook = zoomedBookId ? booksById[zoomedBookId] : null;
      const isSameVerse =
        originBook?.id === ref.bookId &&
        selectedChapter === ref.chapter &&
        readVerse === ref.verse;
      const originInfo: CrossRefOrigin | null =
        originBook && readVerse !== null && !isSameVerse
          ? {
              bookId: originBook.id,
              bookName: originBook.name,
              chapter: selectedChapter,
              verse: readVerse,
              commentatorId: targetCommentatorId ?? fromCommentatorId,
            }
          : null;

      const nextUrl = buildDeepLinkUrl({
        book: ref.bookId,
        ch: ref.chapter,
        v: ref.verse,
        tab: 'witnesses',
        commentator: fromCommentatorId,
        t: translationId,
      });

      if (typeof window !== 'undefined' && window.history?.pushState && nextUrl) {
        try {
          window.history.pushState(null, '', nextUrl);
        } catch {
          // Ignore sandboxed history errors
        }
      }

      clearPendingWordTarget();
      setBookTransition(null);
      setPageTurn(null);
      setSelectedTradition(null);
      setSelectedCollectionId(null);
      setActiveManuscriptId(null);
      setXrayBookSession(null);
      setTopSection('explore');
      setSelectedBookId(ref.bookId);
      setZoomedBookId(ref.bookId);
      setBookMode('read');
      setSelectedChapter(ref.chapter);
      setReadVerse(ref.verse);
      setVerseInspectorTab('witnesses');
      setTargetCommentatorId(fromCommentatorId);
      if (originInfo) {
        setCrossRefStack((prev) => {
          const top = prev[prev.length - 1];
          if (
            top &&
            top.bookId === originInfo.bookId &&
            top.chapter === originInfo.chapter &&
            top.verse === originInfo.verse
          ) {
            return prev;
          }
          return [...prev, originInfo];
        });
      }
      setInitialDeepLinkWord(null);
      setInitialDeepLinkWitness(null);
      setVerseWordParam(null);
      setVerseWitnessId(null);
      telemetry.trackWitnessAction(
        'crossref_jump',
        ref.bookId,
        ref.chapter,
        ref.verse,
        fromCommentatorId,
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [
      booksById,
      clearPendingWordTarget,
      readVerse,
      selectedChapter,
      targetCommentatorId,
      translationId,
      zoomedBookId,
    ]
  );

  const handleReturnFromCrossRef = useCallback(() => {
    if (crossRefStack.length === 0) return;
    const origin = crossRefStack[crossRefStack.length - 1];
    const nextStack = crossRefStack.slice(0, -1);
    const backUrl = buildDeepLinkUrl({
      book: origin.bookId,
      ch: origin.chapter,
      v: origin.verse,
      tab: 'witnesses',
      commentator: origin.commentatorId ?? null,
      t: translationId,
    });
    if (typeof window !== 'undefined' && window.history?.pushState && backUrl) {
      try {
        window.history.pushState(null, '', backUrl);
      } catch {
        // Ignore
      }
    }
    clearPendingWordTarget();
    setSelectedBookId(origin.bookId);
    setZoomedBookId(origin.bookId);
    setBookMode('read');
    setSelectedChapter(origin.chapter);
    setReadVerse(origin.verse);
    setVerseInspectorTab('witnesses');
    setTargetCommentatorId(origin.commentatorId ?? null);
    setCrossRefStack(nextStack);
    setInitialDeepLinkWord(null);
    setInitialDeepLinkWitness(null);
    setVerseWordParam(null);
    setVerseWitnessId(null);
    telemetry.trackWitnessAction(
      'crossref_back',
      origin.bookId,
      origin.chapter,
      origin.verse,
      origin.commentatorId ?? undefined,
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [clearPendingWordTarget, crossRefStack, translationId]);

  const handleClearXRay = useCallback(() => {
    setConcordanceQuery('');
    setDebouncedConcordanceQuery('');
    setConcordanceStrongsOverride(null);
    setConcordanceBookFilter(null);
    setConcordanceTestamentFilter('all');
    setXrayBookSession(null);
  }, []);

  const handleOpenXRayForStrongs = useCallback(
    (strongsCode: string, wordLabel?: string) => {
      setConcordanceMode('strongs');
      setConcordanceQuery(strongsCode);
      setDebouncedConcordanceQuery(strongsCode);
      setConcordanceStrongsOverride(strongsCode);
      setConcordanceBookFilter(null);
      setConcordanceTestamentFilter('all');
      setConcordanceOpen(true);
      trackMilestoneOnce('run_unified_search', { strongs: strongsCode });
      if (wordLabel) {
        telemetry.trackSearch(`${strongsCode}:${wordLabel}`);
      }
    },
    [trackMilestoneOnce],
  );

  const openXRayVerseInBook = useCallback(
    (
      bookId: string,
      hits: Array<{ chapter: number; verse: number }>,
      targetIdx: number,
      wordToken: string | null,
      label: string,
      targetSpec: ConcordanceTargetSpec | null = null
    ) => {
      if (!booksById[bookId] || hits.length === 0) return;
      const clampedIdx = ((targetIdx % hits.length) + hits.length) % hits.length;
      const target = hits[clampedIdx];
      const effectiveSpec: ConcordanceTargetSpec | null =
        targetSpec ?? (wordToken ? { rawQuery: wordToken } : null);
      const fallbackQuery = effectiveSpec ? buildPixelWordQueryFromTarget(effectiveSpec) : null;
      const reqId = ++concordanceResolveSeqRef.current;

      setCampaignHubOpen(false);
      setBookTransition(null);
      setPageTurn(null);
      setSelectedTradition(null);
      setSelectedCollectionId(null);
      setActiveManuscriptId(null);
      setConcordanceOpen(false);
      setTopSection('explore');
      setSelectedBookId(bookId);
      setZoomedBookId(bookId);
      setBookMode('read');
      setSelectedChapter(target.chapter);
      setReadVerse(target.verse);
      setVerseInspectorTab('scroll');
      setTargetCommentatorId(null);
      setCrossRefStack([]);
      setInitialDeepLinkWord(wordToken);
      setInitialWordQuery(fallbackQuery);
      setWordTargetNonce((n) => n + 1);
      setInitialDeepLinkWitness(null);
      setVerseWordParam(null);
      setVerseWitnessId(null);
      setIsResolvingConcordanceWord(Boolean(effectiveSpec));
      setXrayBookSession({
        bookId,
        hits,
        currentIndex: clampedIdx,
        wordToken,
        targetSpec: effectiveSpec,
        label,
        wordMatchStatus: effectiveSpec ? 'resolving' : 'matched',
      });
      telemetry.trackScrollOpen(bookId);
      telemetry.trackVerseOpen(bookId, target.chapter, target.verse);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (effectiveSpec) {
        void resolveConcordanceWordMatch(bookId, target.chapter, target.verse, effectiveSpec)
          .then((match) => {
            if (reqId !== concordanceResolveSeqRef.current) return;
            if (match.wordIndex !== null) {
              setInitialDeepLinkWord(String(match.wordIndex));
              setInitialWordQuery(match.pixelWordQuery);
              setXrayBookSession((prev) =>
                prev && prev.bookId === bookId && prev.currentIndex === clampedIdx
                  ? { ...prev, wordMatchStatus: 'matched' }
                  : prev
              );
            } else {
              // No matching original Hebrew/Greek word in this verse (e.g. implied English noun in BSB)
              setInitialDeepLinkWord(null);
              setInitialWordQuery(null);
              setXrayBookSession((prev) =>
                prev && prev.bookId === bookId && prev.currentIndex === clampedIdx
                  ? { ...prev, wordMatchStatus: 'not_in_original' }
                  : prev
              );
            }
            setIsResolvingConcordanceWord(false);
          })
          .catch(() => {
            if (reqId !== concordanceResolveSeqRef.current) return;
            setIsResolvingConcordanceWord(false);
          });
      }
    },
    [booksById]
  );

  const handleOpenXRayBook = useCallback(
    (bookId: string) => {
      const hits = concordanceState.getHitsForBook(bookId);
      if (hits.length === 0) {
        handleEnterBook(bookId);
        return;
      }
      const wordToken = concordanceState.activeWordToken;
      const label =
        concordanceState.activeLabel || debouncedConcordanceQuery || concordanceStrongsOverride || 'Match';
      openXRayVerseInBook(bookId, hits, 0, wordToken, label, concordanceState.activeTargetSpec);
    },
    [
      concordanceState,
      debouncedConcordanceQuery,
      concordanceStrongsOverride,
      handleEnterBook,
      openXRayVerseInBook,
    ]
  );

  const handleJumpToConcordanceVerse = useCallback(
    (bookId: string, chapter: number, verse: number) => {
      if (!booksById[bookId]) return;
      const bookHits = concordanceState.getHitsForBook(bookId);
      const foundIdx = bookHits.findIndex(
        (h) => h.chapter === chapter && h.verse === verse
      );
      const hits = foundIdx >= 0 ? bookHits : [{ chapter, verse }, ...bookHits];
      const targetIdx = foundIdx >= 0 ? foundIdx : 0;
      const wordToken = concordanceState.activeWordToken;
      const label =
        concordanceState.activeLabel || debouncedConcordanceQuery || concordanceStrongsOverride || 'Match';
      openXRayVerseInBook(bookId, hits, targetIdx, wordToken, label, concordanceState.activeTargetSpec);
    },
    [
      booksById,
      concordanceState,
      debouncedConcordanceQuery,
      concordanceStrongsOverride,
      openXRayVerseInBook,
    ]
  );

  const handleStepXRayMatch = useCallback(
    (delta: number) => {
      if (!xrayBookSession || xrayBookSession.hits.length === 0) return;
      openXRayVerseInBook(
        xrayBookSession.bookId,
        xrayBookSession.hits,
        xrayBookSession.currentIndex + delta,
        xrayBookSession.wordToken,
        xrayBookSession.label,
        xrayBookSession.targetSpec
      );
    },
    [xrayBookSession, openXRayVerseInBook]
  );

  const handleBackFromXRayToShelf = useCallback(() => {
    setXrayBookSession(null);
    setBookTransition(null);
    commitReturnToCanon();
  }, [commitReturnToCanon]);

  const handleJumpToPassage = useCallback(
    (bookId: string, chapter: number, verse?: number) => {
      if (!booksById[bookId]) return;
      clearPendingWordTarget();
      setCampaignHubOpen(false);
      setBookTransition(null);
      setPageTurn(null);
      setSelectedTradition(null);
      setSelectedCollectionId(null);
      setActiveManuscriptId(null);
      setXrayBookSession(null);
      setConcordanceOpen(false);
      setTopSection('explore');
      setSelectedBookId(bookId);
      setZoomedBookId(bookId);
      setBookMode('read');
      setSelectedChapter(chapter);
      setReadVerse(verse ?? null);
      setVerseInspectorTab('scroll');
      setTargetCommentatorId(null);
      setCrossRefStack([]);
      setInitialDeepLinkWord(null);
      setInitialDeepLinkWordIndex(null);
      setInitialDeepLinkWitness(null);
      setAutoHighlightReview(false);
      setVerseWordParam(null);
      setVerseWitnessId(null);
      telemetry.trackScrollOpen(bookId);
      trackMilestoneOnce('explore_3d_bible', { bookId });
      if (verse !== undefined) {
        telemetry.trackVerseOpen(bookId, chapter, verse);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [booksById, clearPendingWordTarget, trackMilestoneOnce]
  );

  const handleOpenUnifiedConcordance = useCallback(
    (opts: { query: string; mode: ConcordanceMode; strongsOverride?: string | null }) => {
      setConcordanceMode(opts.mode);
      setConcordanceQuery(opts.query);
      setDebouncedConcordanceQuery(opts.query);
      setConcordanceStrongsOverride(opts.strongsOverride ?? null);
      setConcordanceBookFilter(null);
      setConcordanceTestamentFilter('all');
      setConcordanceOpen(true);
      if (opts.query.trim()) {
        telemetry.trackSearch(opts.query.trim());
        trackMilestoneOnce('run_unified_search', { query: opts.query.trim(), mode: opts.mode });
      }
    },
    [trackMilestoneOnce]
  );

  const handleOpenCodexFromSource = useCallback(
    (
      codexId: SupportedCodexId,
      initialFolio?: string | null,
      originLabel?: string,
    ) => {
      const fallbackLabel =
        codexId === 'leningrad-codex'
          ? 'Leningrad Codex'
          : codexId === 'codex-sinaiticus'
            ? 'Codex Sinaiticus'
            : 'Codex Vaticanus';
      setCodexReaderState({
        codexId,
        initialFolio: initialFolio ?? null,
        initialVerse: null,
        originLabel: originLabel || fallbackLabel,
      });
    },
    [],
  );

  useEffect(() => {
    const onPivot = (e: Event) => {
      const detail = (e as CustomEvent<CodexFolioPivotPayload>).detail;
      if (!detail?.codexId || !detail?.initialFolio) return;
      setCodexReaderState({
        codexId: detail.codexId,
        initialFolio: detail.initialFolio,
        initialVerse: detail.initialVerse,
        originLabel: detail.originLabel,
      });
    };
    window.addEventListener(CODEX_FOLIO_PIVOT_EVENT, onPivot);
    return () => window.removeEventListener(CODEX_FOLIO_PIVOT_EVENT, onPivot);
  }, []);

  const handleCloseCodexReader = useCallback(() => {
    setCodexReaderState(null);
  }, []);

  const handleSwitchCodex = useCallback(
    (
      nextCodexId: SupportedCodexId,
      initialVerse?: { bookId: string; chapter: number; verse: number },
    ) => {
      setCodexReaderState((prev) => ({
        codexId: nextCodexId,
        initialFolio: null,
        initialVerse: initialVerse ?? null,
        originLabel: prev?.originLabel,
      }));
    },
    [],
  );

  const handleJumpToVerseFromCodex = useCallback(
    (bookId: string, chapter: number, verse: number) => {
      setCodexReaderState(null);
      handleJumpToPassage(bookId, chapter, verse);
    },
    [handleJumpToPassage],
  );

  const handleOpenCampaignFromCodex = useCallback((_manuscriptId: string) => {
    setCodexReaderState(null);
    setIsTourActive(false);
    setIsOrientationOpen(false);
    setActiveManuscriptId(null);
    setCampaignHubTab('verify');
    setCampaignHighlightItemId(null);
    setCampaignHubOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenWordSearchFromCodex = useCallback(
    (payload: { query: string; strongs?: string }) => {
      setCodexReaderState(null);
      const trimmed = payload.query.trim();
      if (payload.strongs) {
        handleOpenXRayForStrongs(payload.strongs, trimmed || undefined);
        return;
      }
      const isHebrew = /[\u0590-\u05FF]/.test(trimmed);
      const isGreek = /[\u0370-\u03FF\u1F00-\u1FFF]/.test(trimmed);
      handleOpenUnifiedConcordance({
        query: trimmed,
        mode: isHebrew ? 'hebrew' : isGreek ? 'greek' : 'english',
      });
    },
    [handleOpenUnifiedConcordance, handleOpenXRayForStrongs],
  );

  const handleNavigateAction = useCallback(
    (actionKey: string) => {
      switch (actionKey) {
        case 'explore_3d_bible':
          setCodexReaderState(null);
          commitReturnToCanon();
          break;
        case 'open_codex_reader':
          setCampaignHubOpen(false);
          handleOpenCodexFromSource('codex-vaticanus', null, 'Contributor Journey');
          break;
        case 'open_manuscript':
          setCodexReaderState(null);
          handleSwitchSection('sources');
          break;
        case 'tap_original_word':
          setCodexReaderState(null);
          handleJumpToPassage('isaiah', 53, 11);
          break;
        case 'run_unified_search':
          setCodexReaderState(null);
          setCampaignHubOpen(false);
          handleOpenUnifiedConcordance({ query: '', mode: 'all' });
          break;
        case 'validate_word':
        case 'propose_mapping_fix':
          setCodexReaderState(null);
          setIsTourActive(false);
          setIsOrientationOpen(false);
          setActiveManuscriptId(null);
          setCampaignHubTab('verify');
          setCampaignHighlightItemId(null);
          setCampaignHubOpen(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          break;
        case 'submit_feedback':
          setCodexReaderState(null);
          setFeedbackOpenNonce((n) => n + 1);
          break;
        case 'replay_intro':
          setCodexReaderState(null);
          setProfileDrawerOpen(false);
          handleOpenIntro();
          break;
        default:
          break;
      }
    },
    [
      commitReturnToCanon,
      handleJumpToPassage,
      handleOpenCodexFromSource,
      handleOpenIntro,
      handleOpenUnifiedConcordance,
      handleSwitchSection,
    ],
  );

  const handleNavigateNotificationDeepLink = useCallback(
    (rawDeepLink: string) => {
      if (!rawDeepLink) return;
      let search = '';
      let pathname = '';
      try {
        const base =
          typeof window !== 'undefined' ? window.location.origin : 'https://sources-bible.pages.dev';
        const parsedUrl = new URL(rawDeepLink, base);
        search = parsedUrl.search;
        pathname = parsedUrl.pathname;
      } catch {
        search = rawDeepLink.startsWith('?') ? rawDeepLink : `?${rawDeepLink}`;
      }
      const dl = parseDeepLink(search, pathname);
      const reviewParams = parseReviewDeepLinkParams(search);

      setProfileDrawerOpen(false);

      if (dl.codex) {
        setCampaignHubOpen(false);
        setCodexReaderState({
          codexId: dl.codex,
          initialFolio: dl.folio ?? null,
          initialVerse: null,
          originLabel: 'Notification',
        });
        return;
      }

      if (dl.book) {
        const matchedBook =
          booksById[dl.book] ??
          dataset.books.find(
            (b) =>
              b.id.toLowerCase() === dl.book ||
              b.name.toLowerCase() === dl.book ||
              b.abbreviation.toLowerCase() === dl.book,
          );
        if (matchedBook && (dl.v !== undefined || dl.ch !== undefined || dl.mode === 'read' || !dl.campaign)) {
          setCodexReaderState(null);
          setCampaignHubOpen(false);
          if (dl.v !== undefined || dl.ch !== undefined || dl.mode === 'read') {
            handleJumpToPassage(matchedBook.id, dl.ch ?? 1, dl.v);
            const targetMs = dl.ms ?? reviewParams.ms;
            const targetWord =
              dl.w ?? (reviewParams.wordIndex !== null ? String(reviewParams.wordIndex) : null);
            if (targetMs) {
              setInitialDeepLinkWitness(targetMs);
              setVerseWitnessId(targetMs);
            }
            if (targetWord !== null) {
              setInitialDeepLinkWord(targetWord);
              setVerseWordParam(targetWord);
            }
            if (reviewParams.wordIndex !== null) {
              setInitialDeepLinkWordIndex(reviewParams.wordIndex);
            }
            setAutoHighlightReview(reviewParams.review);
            if (targetMs || targetWord !== null || reviewParams.wordIndex !== null || reviewParams.review) {
              setWordTargetNonce((n) => n + 1);
            }
            if (dl.tab) {
              setVerseInspectorTab(dl.tab);
            }
          } else {
            handleEnterBook(matchedBook.id, true);
          }
          return;
        }
      }

      if (
        dl.game === 'campaign' ||
        dl.campaign ||
        dl.improvements ||
        dl.campaignTab === 'improvements' ||
        dl.item
      ) {
        setCodexReaderState(null);
        setIsTourActive(false);
        setIsOrientationOpen(false);
        setActiveManuscriptId(null);
        if (dl.campaign) {
          setCampaignSlug(
            dl.campaign === 'advent-nativity' ? 'community-second-witness' : dl.campaign,
          );
        } else {
          setCampaignSlug('community-second-witness');
        }
        setCampaignHubTab(
          dl.campaignTab ??
            (dl.improvements || dl.item ? 'improvements' : 'verify'),
        );
        setCampaignHighlightItemId(dl.item ?? null);
        setCampaignHubOpen(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (dl.source && manuscriptsById[dl.source]) {
        setCampaignHubOpen(false);
        setCodexReaderState(null);
        setActiveManuscriptId(dl.source);
        return;
      }

      if (dl.section) {
        handleSwitchSection(dl.section, dl.storyExampleId ?? null);
        return;
      }

      if (search.includes('feedback') || pathname.includes('feedback')) {
        setProfileDrawerTab('journey');
        setProfileDrawerOpen(true);
      }
    },
    [
      booksById,
      dataset.books,
      handleEnterBook,
      handleJumpToPassage,
      handleSwitchSection,
      manuscriptsById,
    ],
  );

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
  };

  const normalizeSearchText = normalizeUnifiedSearchText;

  const shelfSearchQuery = useMemo(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return '';
    if (parseDirectPassageQuery(trimmed, dataset.books, booksById)) return '';
    const hasEntityMatch =
      searchBooks(trimmed, dataset.books, 1).length > 0 ||
      searchManuscripts(trimmed, dataset.manuscripts, 1).length > 0;
    return hasEntityMatch ? trimmed : '';
  }, [searchQuery, dataset.books, dataset.manuscripts, booksById]);

  const activeTraditionCollections = useMemo(
    () => (traditionFilter !== 'ALL' ? getCollectionsForTradition(traditionFilter) : []),
    [traditionFilter]
  );

  const activeFilterCollection = useMemo(() => {
    if (traditionFilter === 'ALL' || !selectedCollectionId) return null;
    const col = getCollectionById(selectedCollectionId);
    return col && col.tradition === traditionFilter ? col : null;
  }, [selectedCollectionId, traditionFilter]);

  const filteredBooks = useMemo(() => {
    const q = normalizeSearchText(searchQuery.trim());
    const qCompact = q.replace(/[-\s]+/g, '');
    const collectionMsSet = activeFilterCollection
      ? new Set(activeFilterCollection.manuscriptIds)
      : null;
    return dataset.books.filter((book) => {
      if (testamentFilter !== 'ALL' && book.testament !== testamentFilter) return false;
      if (traditionFilter !== 'ALL') {
        const matchesTradition =
          book.sourcePercentages.some(
            (s) => s.tradition === traditionFilter && s.percentage > 0
          ) ||
          book.witnessCoveragePercentages.some(
            (w) => w.tradition === traditionFilter && w.percentage > 0
          ) ||
          book.manuscriptIds.some((id) => manuscriptsById[id]?.tradition === traditionFilter);
        if (!matchesTradition) return false;
        if (collectionMsSet && !book.manuscriptIds.some((id) => collectionMsSet.has(id))) {
          return false;
        }
      }
      if (!q) return true;
      const matchesBook =
        normalizeSearchText(book.name).includes(q) ||
        normalizeSearchText(book.abbreviation).includes(q) ||
        normalizeSearchText(book.category).includes(q) ||
        normalizeSearchText(book.id).includes(q);
      if (matchesBook) return true;
      return book.manuscriptIds.some((msId) => {
        const ms = manuscriptsById[msId];
        if (!ms) return false;
        return (
          normalizeSearchText(ms.id).includes(q) ||
          normalizeSearchText(ms.id).replace(/[-\s]+/g, '').includes(qCompact) ||
          normalizeSearchText(ms.name).includes(q) ||
          normalizeSearchText(ms.siglum).includes(q) ||
          normalizeSearchText(ms.siglum).replace(/[-\s]+/g, '').includes(qCompact)
        );
      });
    });
  }, [activeFilterCollection, dataset.books, manuscriptsById, searchQuery, testamentFilter, traditionFilter]);

  const sortedTableBooks = useMemo(() => {
    const list = [...filteredBooks];
    list.sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];
      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      const numA = Number(valA);
      const numB = Number(valB);
      return sortAsc ? numA - numB : numB - numA;
    });
    return list;
  }, [filteredBooks, sortAsc, sortField]);

  const filteredManuscripts = useMemo(() => {
    const q = normalizeSearchText(searchQuery.trim());
    const qCompact = q.replace(/[-\s]+/g, '');
    const collectionMsSet = activeFilterCollection
      ? new Set(activeFilterCollection.manuscriptIds)
      : null;
    return dataset.manuscripts.filter((ms) => {
      if (traditionFilter !== 'ALL' && ms.tradition !== traditionFilter) return false;
      if (collectionMsSet && !collectionMsSet.has(ms.id)) return false;
      if (testamentFilter !== 'ALL') {
        const coversTestament = ms.coverage.some(
          (cov) => booksById[cov.bookId]?.testament === testamentFilter
        );
        if (!coversTestament) return false;
      }
      if (!q) return true;
      return (
        normalizeSearchText(ms.id).includes(q) ||
        normalizeSearchText(ms.id).replace(/[-\s]+/g, '').includes(qCompact) ||
        normalizeSearchText(ms.name).includes(q) ||
        normalizeSearchText(ms.siglum).includes(q) ||
        normalizeSearchText(ms.siglum).replace(/[-\s]+/g, '').includes(qCompact) ||
        normalizeSearchText(ms.language).includes(q) ||
        normalizeSearchText(ms.discoveryLocation).includes(q)
      );
    });
  }, [activeFilterCollection, booksById, dataset.manuscripts, searchQuery, testamentFilter, traditionFilter]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'order' || field === 'name');
    }
  };

  const zoomedBookIndex = zoomedBook
    ? dataset.books.findIndex((b) => b.id === zoomedBook.id)
    : -1;
  const prevBook = zoomedBookIndex > 0 ? dataset.books[zoomedBookIndex - 1] : null;
  const nextBook =
    zoomedBookIndex >= 0 && zoomedBookIndex < dataset.books.length - 1
      ? dataset.books[zoomedBookIndex + 1]
      : null;

  return (
    <div className={`app-shell${campaignHubOpen ? ' is-campaign-open' : ''}`}>
      <header className="app-header">
        <div className="brand-group">
          <button
            type="button"
            className="brand-button"
            onClick={handleReturnHome}
            title={t('app.home')}
            aria-label={t('app.home')}
            data-testid="home-canon-btn"
          >
            <h1
              className="brand-title sources-wordmark"
              data-testid="sources-niqqud-title"
              aria-label="SOURCES Bible"
              title="SOURCES Bible"
            >
              <span className="sources-sr-only">SOURCES Bible</span>
              <span className="sources-wordmark-visual" aria-hidden="true">
                <span className="sources-consonants">
                  <span className="sources-cons">S</span>
                  <span className="sources-gap sources-gap--ou">
                    <span className="sources-vowel sources-vowel--o">o</span>
                    <span className="sources-vowel sources-vowel--u">u</span>
                  </span>
                  <span className="sources-cons">R</span>
                  <span className="sources-gap sources-gap--rc" />
                  <span className="sources-cons">C</span>
                  <span className="sources-gap sources-gap--e">
                    <span className="sources-vowel sources-vowel--e">e</span>
                  </span>
                  <span className="sources-cons">S</span>
                </span>
                <span className="sources-bible">Bible</span>
              </span>
            </h1>
          </button>
        </div>

        <nav className="view-switcher" aria-label={t('app.nav.primary')}>
          <button
            type="button"
            className={`view-tab ${!campaignHubOpen && topSection === 'explore' ? 'is-active' : ''}`}
            onClick={() => handleSwitchSection('explore')}
            data-testid="nav-explore"
          >
            <Compass size={14} />
            <span>{t('app.nav.explore')}</span>
          </button>
          <button
            type="button"
            className={`view-tab ${!campaignHubOpen && topSection === 'sources' && !zoomedBook ? 'is-active' : ''}`}
            onClick={() => handleSwitchSection('sources')}
            data-testid="nav-sources"
          >
            <ScrollText size={14} />
            <span>{t('app.nav.sources')}</span>
          </button>
          <button
            type="button"
            className={`view-tab ${!campaignHubOpen && topSection === 'story' && !zoomedBook ? 'is-active' : ''}`}
            onClick={() => handleSwitchSection('story')}
            data-testid="nav-story"
          >
            <BookOpen size={14} />
            <span>{t('app.nav.story')}</span>
          </button>
          <button
            type="button"
            className={`view-tab ${campaignHubOpen ? 'is-active' : ''}`}
            onClick={() => {
              setIsTourActive(false);
              setIsOrientationOpen(false);
              setActiveManuscriptId(null);
              setCampaignHubTab('verify');
              setCampaignHighlightItemId(null);
              setCampaignHubOpen(true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            data-testid="web-nav-campaigns"
            title={
              campaignsAwaitingCount > 0
                ? t('app.nav.campaignsAwaiting', { count: campaignsAwaitingCount })
                : t('app.nav.campaignsOpen')
            }
          >
            <CheckCircle2 size={14} />
            <span>{t('app.nav.campaigns')}</span>
            {campaignsAwaitingCount > 0 && (
              <span className="view-tab-dot" aria-hidden="true" />
            )}
          </button>
        </nav>

        <div className="header-controls">
          <UnifiedSearchBox
            query={searchQuery}
            onChangeQuery={handleSearchChange}
            books={dataset.books}
            booksById={booksById}
            manuscripts={dataset.manuscripts}
            activeXRayLabel={
              activeHeatmapCounts
                ? concordanceState.activeLabel ||
                  debouncedConcordanceQuery ||
                  concordanceStrongsOverride ||
                  null
                : null
            }
            concordanceOpen={concordanceOpen}
            onCloseConcordance={() => setConcordanceOpen(false)}
            onReopenConcordance={() => setConcordanceOpen(true)}
            onClearXRay={handleClearXRay}
            onSelectBook={(bookId) => handleEnterBook(bookId)}
            onJumpToPassage={handleJumpToPassage}
            onSelectManuscript={(msId) => setActiveManuscriptId(msId)}
            onOpenConcordance={handleOpenUnifiedConcordance}
          />

          <div className="header-orient-group">
            <button
              type="button"
              className={`header-pill-btn ${isTourActive ? 'is-active' : ''}`}
              onClick={handleStartGuidedTour}
              data-testid="header-tour-btn"
              title={t('app.header.tourTitle')}
            >
              <Navigation size={13} />
              <span>{t('app.header.tour')}</span>
            </button>
          </div>
          <button
            type="button"
            className="header-feedback-btn"
            data-testid="header-feedback-btn"
            onClick={() =>
              requestOptionalLoginOnce('feedback', () =>
                setFeedbackOpenNonce((n) => n + 1),
              )
            }
            title={t('feedback.openTitle')}
            aria-label={t('feedback.openAria')}
          >
            <MessageSquarePlus size={14} aria-hidden="true" />
            <span>{lang === 'es' ? 'Comentarios' : 'Feedback'}</span>
          </button>
          <div className="lang-switcher" role="group" aria-label={t('app.lang.label')} data-testid="lang-switcher">
            {(['en', 'es'] as const).map((l) => (
              <button
                key={l}
                type="button"
                className={`lang-btn ${lang === l ? 'is-active' : ''}`}
                aria-pressed={lang === l}
                onClick={() => setLang(l)}
                lang={l}
                title={l === 'en' ? 'English' : 'Español'}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="header-account-cluster">
            <button
              type="button"
              className={`header-profile-pill${authSnapshot.authenticated ? ' is-authenticated' : ''}`}
              data-testid="web-profile-pill"
              onClick={() => {
                setProfileDrawerTab('journey');
                setProfileDrawerOpen(true);
              }}
              aria-label={
                authSnapshot.unreadNotifications > 0
                  ? `${lang === 'es' ? 'Perfil' : 'Profile'} (${authSnapshot.unreadNotifications} unread)`
                  : lang === 'es'
                    ? 'Perfil'
                    : 'Profile'
              }
              title={`${lang === 'es' ? 'Perfil' : 'Profile'} · Tier ${authSnapshot.engagement.tierLevel} ${authSnapshot.engagement.tierName} · ${authSnapshot.engagement.xp} XP`}
            >
              <User size={14} className="header-profile-pill-icon" aria-hidden="true" />
              <span className="header-profile-pill-label">
                {lang === 'es' ? 'Perfil' : 'Profile'}
              </span>
              {authSnapshot.unreadNotifications > 0 && (
                <span className="header-profile-unread-badge" data-testid="profile-unread-badge">
                  {authSnapshot.unreadNotifications > 99 ? '99+' : authSnapshot.unreadNotifications}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        {campaignHubOpen ? (
          <CampaignHub
            isOpen={campaignHubOpen}
            initialCampaignSlug={campaignSlug}
            initialTab={campaignHubTab}
            initialHighlightItemId={campaignHighlightItemId}
            hasExternalModalOpen={
              concordanceOpen ||
              showMethodologyModal ||
              isOrientationOpen ||
              Boolean(activeManuscriptId) ||
              Boolean(shareCardPayload) ||
              Boolean(codexReaderState) ||
              loginPromptState.isOpen ||
              profileDrawerOpen
            }
            onClose={() => {
              setCampaignHubOpen(false);
              setCampaignHighlightItemId(null);
            }}
            onExploreConcordance={(q) =>
              handleOpenXRayForStrongs(q.strongs || q.originalWord || '', q.gloss)
            }
            onNavigateDeepLink={(deepLink) => handleNavigateNotificationDeepLink(deepLink)}
            onCampaignUpdated={refreshCampaignAwaitingCount}
            onBeforeFirstFix={(proceed) => requestOptionalLoginOnce('fix_mapping', proceed)}
          />
        ) : zoomedBook ? (
          <section
            className="book-detail-page"
            aria-label={
              bookMode === 'overview'
                ? t('app.book.overviewAria', { book: zoomedBook.name })
                : t('app.book.readerAria', { book: zoomedBook.name })
            }
          >
            <div
              className="book-folio-hardcover"
              style={zoomedBookFolioStyle}
              data-testid="book-overview-folio"
            >
              {/* Cropped left-hand facing page continuing off to the left + open center spine binding */}
              <div className="book-folio-left-spread" aria-hidden="true">
                <div className="book-folio-left-page-ghost">
                  <div className="book-folio-left-running-head">
                    {zoomedBook.testament === 'OT' ? 'VETUS TESTAMENTUM' : 'NOVUM TESTAMENTUM'}
                  </div>
                  <div className="book-folio-left-lines">
                    <span style={{ width: '92%' }} />
                    <span style={{ width: '86%' }} />
                    <span style={{ width: '95%' }} />
                    <span style={{ width: '78%' }} />
                    <span style={{ width: '90%' }} />
                    <span style={{ width: '84%' }} />
                    <span style={{ width: '94%' }} />
                    <span style={{ width: '70%' }} />
                    <span style={{ width: '88%', marginTop: 18 }} />
                    <span style={{ width: '93%' }} />
                    <span style={{ width: '81%' }} />
                    <span style={{ width: '89%' }} />
                    <span style={{ width: '74%' }} />
                    <span style={{ width: '91%', marginTop: 18 }} />
                    <span style={{ width: '85%' }} />
                    <span style={{ width: '94%' }} />
                    <span style={{ width: '79%' }} />
                  </div>
                </div>
                <div className="book-folio-center-gutter">
                  <span className="book-folio-headband" />
                  <span className="book-folio-tailband" />
                </div>
              </div>

              {/* Open right-hand parchment page nestled inside the protruding top/right/bottom hardcover */}
              <div
                className={`book-folio-page ${
                  bookMode === 'read' && readVerse !== null ? 'is-verse-active' : ''
                }`}
              >
                {bookMode === 'read' ? (
                  <BookReadView
                    book={zoomedBook}
                    manuscripts={dataset.manuscripts}
                    manuscriptsById={manuscriptsById}
                    curatedVerses={versesByBookId[zoomedBook.id] ?? []}
                    chapter={selectedChapter}
                    activeVerse={readVerse}
                    activeInspectorTab={verseInspectorTab}
                    translationId={translationId}
                    initialWordParam={initialDeepLinkWord}
                    initialWordIndex={initialDeepLinkWordIndex}
                    initialWordQuery={initialWordQuery}
                    wordTargetNonce={wordTargetNonce}
                    isResolvingWordTarget={isResolvingConcordanceWord}
                    initialWitnessId={initialDeepLinkWitness}
                    initialManuscript={initialDeepLinkWitness}
                    autoHighlightReview={autoHighlightReview}
                    targetCommentatorId={targetCommentatorId}
                    crossRefOrigin={activeCrossRefOrigin}
                    crossRefDepth={crossRefStack.length}
                    xrayMatchContext={
                      xrayBookSession && xrayBookSession.bookId === zoomedBook.id
                        ? {
                            label: xrayBookSession.label,
                            currentIndex: xrayBookSession.currentIndex,
                            totalCount: xrayBookSession.hits.length,
                            wordMatchStatus: xrayBookSession.wordMatchStatus,
                            onPrev: () => handleStepXRayMatch(-1),
                            onNext: () => handleStepXRayMatch(1),
                            onBackToShelf: handleBackFromXRayToShelf,
                          }
                        : null
                    }
                    onVerseInspectChange={handleVerseInspectChange}
                    onChangeInspectorTab={(nextTab) => {
                      setVerseInspectorTab(nextTab);
                      if (nextTab !== 'witnesses') {
                        setTargetCommentatorId(null);
                        setCrossRefStack([]);
                      } else if (zoomedBookId && readVerse !== null) {
                        telemetry.trackWitnessAction(
                          'open_tab',
                          zoomedBookId,
                          selectedChapter,
                          readVerse,
                        );
                      }
                    }}
                    onOpenShareCard={(payload) => setShareCardPayload(payload)}
                    onChangeTranslation={handleChangeTranslation}
                    onSelectChapter={(ch) => {
                      clearPendingWordTarget();
                      setSelectedChapter(ch);
                      setReadVerse(null);
                      setVerseInspectorTab('scroll');
                      setTargetCommentatorId(null);
                      setCrossRefStack([]);
                      setXrayBookSession(null);
                      setInitialDeepLinkWord(null);
                      setInitialDeepLinkWitness(null);
                      setVerseWordParam(null);
                      setVerseWitnessId(null);
                    }}
                    onSelectVerse={(v, tabOverride) => {
                      clearPendingWordTarget();
                      setReadVerse(v);
                      setTargetCommentatorId(null);
                      setCrossRefStack([]);
                      if (v === null) {
                        setXrayBookSession(null);
                        setVerseInspectorTab('scroll');
                      } else if (tabOverride) {
                        setVerseInspectorTab(tabOverride);
                      }
                      setInitialDeepLinkWord(null);
                      setInitialDeepLinkWitness(null);
                      setVerseWordParam(null);
                      setVerseWitnessId(null);
                    }}
                    onSwitchToOverview={() => handleFlipBookMode('overview')}
                    onBackToCanon={handleReturnHome}
                    onSelectManuscript={(id) => setActiveManuscriptId(id)}
                    onSelectTradition={(tradition) => handleSelectTradition(tradition)}
                    onXRayStrongs={handleOpenXRayForStrongs}
                    onNavigateToCrossRef={handleNavigateToCrossRef}
                    onReturnFromCrossRef={handleReturnFromCrossRef}
                    spixDatasets={spixDatasets}
                    onOpenSpixDrawer={handleOpenSpixDrawer}
                    onBeforeFirstFix={(proceed) => requestOptionalLoginOnce('fix_mapping', proceed)}
                  />
                ) : (
                  <>
                    <div className="book-detail-topbar">
                      <button
                        type="button"
                        className="btn-archival"
                        onClick={handleReturnHome}
                        data-testid="overview-back-canon-btn"
                      >
                        <ArrowLeft size={15} />
                        <span>{t('app.backToCanon')}</span>
                      </button>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="book-read-cta-hero"
                          onClick={() => handleFlipBookMode('read')}
                          data-testid="overview-read-book-btn"
                        >
                          <BookOpen size={16} />
                          <span>{t('app.book.readCta', { book: zoomedBook.name })}</span>
                        </button>
                    {prevBook && (
                      <button
                        type="button"
                        className="btn-archival"
                        onClick={() => handleEnterBook(prevBook.id, true)}
                      >
                        <ArrowLeft size={14} />
                        <span>{prevBook.name}</span>
                      </button>
                    )}
                    {nextBook && (
                      <button
                        type="button"
                        className="btn-archival"
                        onClick={() => handleEnterBook(nextBook.id, true)}
                      >
                        <span>{nextBook.name}</span>
                        <ArrowRight size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {(() => {
                  const readableOverview = getLocalizedBookOverview(zoomedBook.id, lang);
                  const friendlyVariance = getLocalizedAssumptionLevel(
                    zoomedBook.textualAssumptionsSummary.assumptionLevel,
                    lang
                  );
                  const oldestMs = manuscriptsById[zoomedBook.oldestSourceManuscriptId] ?? null;

                  return (
                    <>
                      <div className="book-hero book-hero-accessible">
                        <div>
                          <div className="book-folio-title-row">
                            {zoomedBookGoldEmblemSvg && (
                              <div
                                className="book-folio-emblem"
                                aria-hidden="true"
                                dangerouslySetInnerHTML={{ __html: zoomedBookGoldEmblemSvg }}
                              />
                            )}
                            <div>
                              <div className="eyebrow">
                                {t('app.book.eyebrow', { order: zoomedBook.order })} ·{' '}
                                {zoomedBook.testament === 'OT' ? t('app.ot') : t('app.nt')} ·{' '}
                                {zoomedBook.category}
                              </div>
                              <h2 className="book-title-display" style={{ marginBottom: 0 }}>
                                {zoomedBook.name}
                              </h2>
                            </div>
                          </div>

                          {readableOverview && (
                            <div className="book-literary-badge" data-testid="overview-literary-type">
                              {readableOverview.literaryType}
                            </div>
                          )}

                          <p className="book-accessible-intro" data-testid="overview-about-text">
                            {readableOverview?.aboutTheBook ??
                              zoomedBook.textualAssumptionsSummary.summary}
                          </p>

                          <div className="book-quick-meta-row">
                            <span>
                              <strong>{zoomedBook.chapterCount}</strong>{' '}
                              {zoomedBook.chapterCount === 1 ? t('app.chapter') : t('app.chapters')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              <strong>{zoomedBook.verseCount.toLocaleString()}</strong> {t('app.verses')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              <strong>{zoomedBook.manuscriptIds.length}</strong>{' '}
                              {zoomedBook.manuscriptIds.length === 1 ? t('app.survivingCopy') : t('app.survivingCopies')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span title={friendlyVariance.hint}>
                              {t('app.copyAgreement')} <strong>{friendlyVariance.label}</strong>
                            </span>
                          </div>
                        </div>

                        <div className="stat-strip book-timeline-strip">
                          <div className="stat-card" data-testid="overview-estimated-written">
                            <div className="eyebrow">{t('app.estWritten')}</div>
                            <div className="stat-value stat-value-date">
                              {readableOverview?.estimatedWritten ??
                                (zoomedBook.testament === 'OT'
                                  ? t('app.estWritten.ot')
                                  : t('app.estWritten.nt'))}
                            </div>
                            <div className="stat-sub">
                              {t('app.estWritten.sub')}
                            </div>
                          </div>

                          <div className="stat-card" data-testid="overview-oldest-record">
                            <div className="eyebrow">{t('app.oldestRecord')}</div>
                            <div className="stat-value">
                              {zoomedBook.oldestSourceDateDisplay}
                            </div>
                            <div className="stat-sub">
                              ~{Math.round(zoomedBook.oldestSourceAgeYears).toLocaleString()} {t('app.yrsOld')}
                              {' · '}
                              {oldestMs ? (
                                <button
                                  type="button"
                                  className="inline-methodology-link"
                                  style={{ fontSize: 'inherit' }}
                                  onClick={() => setActiveManuscriptId(oldestMs.id)}
                                >
                                  {oldestMs.name}
                                </button>
                              ) : (
                                zoomedBook.oldestSourceManuscriptId
                              )}
                            </div>
                          </div>

                          <div className="stat-card">
                            <div className="eyebrow">{t('app.typicalCopy')}</div>
                            <div className="stat-value">
                              ~{Math.round(zoomedBook.medianOldestSourceAgeYears).toLocaleString()} {t('app.yrs')}
                            </div>
                            <div className="stat-sub">
                              {t('app.medianAcross', { count: zoomedBook.chapterCount })}{' '}
                              {zoomedBook.chapterCount === 1 ? t('app.chapter') : t('app.chapters')}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Lay-to-Scholar Bridge: Variance in Sources & What We Can Learn */}
                      {readableOverview && (
                        <div
                          className="archival-panel book-sources-story-panel"
                          data-testid="overview-sources-story"
                        >
                          <div className="book-sources-story-grid">
                            <div className="book-story-col">
                              <div className="eyebrow" style={{ marginBottom: 6 }}>
                                {t('app.howCompare')}
                              </div>
                              <p className="book-story-prose">{readableOverview.sourceVariance}</p>
                            </div>
                            <div className="book-story-col book-story-col-learn">
                              <div className="eyebrow" style={{ marginBottom: 6 }}>
                                {t('app.whatWeLearn')}
                              </div>
                              <p className="book-story-prose">{readableOverview.whatWeLearn}</p>
                            </div>
                          </div>

                          <details className="book-scholar-notes" data-testid="overview-scholar-notes">
                            <summary className="book-scholar-notes-summary">
                              {t('app.scholarNotes')}
                            </summary>
                            <p className="book-scholar-notes-body">
                              {zoomedBook.textualAssumptionsSummary.summary}
                            </p>
                          </details>

                          {(() => {
                            const storyExample = getStoryExampleForBook(zoomedBook.id);
                            const bookSpix = findSpixDatasetsForBook(zoomedBook.id, spixDatasets);
                            if (!storyExample && bookSpix.length === 0) return null;
                            return (
                              <div
                                className="book-overview-story-link-row"
                                style={{
                                  marginTop: 12,
                                  paddingTop: 10,
                                  borderTop: '1px solid var(--rule-hairline)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 10,
                                  flexWrap: 'wrap',
                                }}
                              >
                                <span style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                                  {storyExample ? (
                                    <>
                                      {t('app.featuredStory')} <strong>{storyExample.reference}</strong> —{' '}
                                      {storyExample.title}
                                    </>
                                  ) : (
                                    <>
                                      {t('app.wordAlign')} <strong>{bookSpix[0].witnessLabel}</strong> ({bookSpix[0].scopeLabel})
                                    </>
                                  )}
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                  {bookSpix.length > 0 && (
                                    <button
                                      type="button"
                                      className="inline-methodology-link"
                                      data-testid={`overview-spix-link-${zoomedBook.id}`}
                                      onClick={() => handleOpenSpixDrawer(bookSpix[0].id)}
                                    >
                                      <Layers size={12} />
                                      <span>{t('app.wordInkPolygons')}</span>
                                    </button>
                                  )}
                                  {storyExample && (
                                    <button
                                      type="button"
                                      className="inline-methodology-link"
                                      data-testid={`overview-story-link-${zoomedBook.id}`}
                                      onClick={() => handleSwitchSection('story', storyExample.id)}
                                    >
                                      <ScrollText size={12} />
                                      <span>{t('app.inspectPlate')}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </>
                  );
                })()}

                {/* 4-Stage Flow Diagram */}
                <div className="archival-panel book-flow-panel" id="book-flow-diagram">
                  <div style={{ marginBottom: 14 }}>
                    <h3 className="panel-heading">{t('app.reachedUs')}</h3>
                    <p className="panel-subtitle">
                      {t('app.reachedUs.sub')}
                    </p>
                  </div>
                  <BookFlowDiagram
                    book={zoomedBook}
                    manuscriptsById={manuscriptsById}
                    onSelectManuscript={(id) => setActiveManuscriptId(id)}
                  />
                </div>

                {/* Common Sources — Which Ancient Copies Translations Rely On & Languages */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                    gap: 20,
                  }}
                >
                  <div className="archival-panel">
                    <h3 className="panel-heading">{t('app.relyOn')}</h3>
                    <p className="panel-subtitle">
                      {t('app.relyOn.sub', { book: zoomedBook.name })}
                    </p>
                    <div className="breakdown-bar" style={{ marginTop: 14 }}>
                      {zoomedBook.sourcePercentages.map((item) => (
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
                    <div className="breakdown-list">
                      {zoomedBook.sourcePercentages.map((item) => {
                        const isTradition = item.tradition !== 'editorial_assumption';
                        return (
                          <div key={item.key} className="breakdown-row">
                            {isTradition ? (
                              <button
                                type="button"
                                className="breakdown-label-btn"
                                onClick={() => handleSelectTradition(item.tradition as ManuscriptTradition)}
                                title={t('app.learnAbout', { label: item.label })}
                              >
                                <span
                                  className="legend-swatch"
                                  style={{ backgroundColor: getTraditionColor(item.tradition) }}
                                />
                                <span>{item.label}</span>
                              </button>
                            ) : (
                              <span className="breakdown-label">
                                <span
                                  className="legend-swatch"
                                  style={{ backgroundColor: getTraditionColor(item.tradition) }}
                                />
                                <span>{item.label}</span>
                              </span>
                            )}
                            <span className="font-mono">{item.percentage}%</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="archival-panel">
                    <h3 className="panel-heading">{t('app.origLangs')}</h3>
                    <p className="panel-subtitle">
                      {t('app.origLangs.sub', { book: zoomedBook.name })}
                    </p>
                    <div className="breakdown-list" style={{ marginTop: 14 }}>
                      {zoomedBook.languages.map((lang) => (
                        <div key={lang.language} className="breakdown-row">
                          <span>{lang.language}</span>
                          <span className="font-mono">{lang.percentage}%</span>
                        </div>
                      ))}
                    </div>

                    {zoomedBook.witnessCoveragePercentages.length > 0 && (
                      <div
                        style={{
                          marginTop: 16,
                          paddingTop: 14,
                          borderTop: '1px solid var(--rule-hairline)',
                        }}
                      >
                        <div className="eyebrow" style={{ marginBottom: 8 }}>
                          {t('app.copiesAcross')}
                        </div>
                        <div className="breakdown-list" style={{ marginTop: 0 }}>
                          {zoomedBook.witnessCoveragePercentages.map((cov) => (
                            <div key={cov.key} className="breakdown-row">
                              <button
                                type="button"
                                className="breakdown-label-btn"
                                onClick={() => handleSelectTradition(cov.tradition)}
                                title={t('app.learnAbout', { label: cov.label })}
                              >
                                <span
                                  className="legend-swatch"
                                  style={{ backgroundColor: getTraditionColor(cov.tradition) }}
                                />
                                <span>{cov.label}</span>
                              </button>
                              <span className="font-mono">{cov.percentage}%</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom of Overview CTA — Turn Page to Read */}
                <div className="book-overview-bottom-cta">
                  <div>
                    <div className="eyebrow" style={{ marginBottom: 4 }}>
                      {t('app.readyToRead')}
                    </div>
                    <div className="font-serif" style={{ fontSize: '1.35rem', fontWeight: 600 }}>
                      {t('app.turnPage', { book: zoomedBook.name })} ({zoomedBook.chapterCount}{' '}
                      {zoomedBook.chapterCount === 1 ? t('app.chapter') : t('app.chapters')})
                    </div>
                  </div>
                  <button
                    type="button"
                    className="book-read-cta-hero"
                    onClick={() => handleFlipBookMode('read')}
                    data-testid="overview-bottom-read-book-btn"
                  >
                    <BookOpen size={16} />
                    <span>{t('app.book.readCta', { book: zoomedBook.name })}</span>
                  </button>
                </div>
              </>
                )}
              </div>
            </div>
          </section>
        ) : topSection === 'story' ? (
          <NarrativeHistoryView
            onStartExploring={() => handleSwitchSection('explore')}
            onStartTour={handleStartGuidedTour}
            onSelectBook={(bookId) => handleEnterBook(bookId)}
            initialExampleId={storyExampleId}
            onOpenLiveFolio={handleOpenStoryLiveFolio}
          />
        ) : topSection === 'sources' ? (
          <section className="table-page" aria-label={t('app.src.catalogAria')}>
            <div className="sources-page-header">
              <div>
                <div className="eyebrow">
                  {t('app.src.eyebrow', { count: filteredManuscripts.length })}
                </div>
                <h2 className="font-serif" style={{ margin: '4px 0 4px', fontSize: '2rem', fontWeight: 600 }}>
                  {t('app.src.title')}
                </h2>
                <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
                  {t('app.src.sub')}{' '}
                  <button
                    type="button"
                    className="inline-methodology-link"
                    onClick={() => setShowMethodologyModal(true)}
                  >
                    <Info size={12} />
                    <span>{t('app.methodology')}</span>
                  </button>
                </p>
              </div>

              <div className="sources-filter-row">
                <div className="inline-testament-strip" role="group" aria-label={t('app.filterTestament')}>
                  <button
                    type="button"
                    className={`inline-strip-btn ${testamentFilter === 'ALL' ? 'is-active' : ''}`}
                    onClick={() => setTestamentFilter('ALL')}
                  >
                    {t('app.all')}
                  </button>
                  <span className="inline-strip-sep" aria-hidden="true">·</span>
                  <button
                    type="button"
                    className={`inline-strip-btn ${testamentFilter === 'OT' ? 'is-active' : ''}`}
                    onClick={() => setTestamentFilter('OT')}
                  >
                    {t('app.ot')}
                  </button>
                  <span className="inline-strip-sep" aria-hidden="true">·</span>
                  <button
                    type="button"
                    className={`inline-strip-btn ${testamentFilter === 'NT' ? 'is-active' : ''}`}
                    onClick={() => setTestamentFilter('NT')}
                  >
                    {t('app.nt')}
                  </button>
                </div>

                <select
                  className="select-archival"
                  value={traditionFilter}
                  onChange={(e) =>
                    handleChangeTraditionFilter(e.target.value as ManuscriptTradition | 'ALL')
                  }
                  aria-label={t('app.filterTradition')}
                >
                  <option value="ALL">{t('app.allTraditions')}</option>
                  {TRADITION_OPTION_IDS.map((id) => (<option key={id} value={id}>{t(`app.trad.${id}`)}</option>))}
                </select>

                <button
                  type="button"
                  className="btn-archival"
                  data-testid="sources-open-spix-btn"
                  onClick={() => handleOpenSpixDrawer()}
                  title={t('app.wordInkFolios.title')}
                >
                  <Layers size={14} />
                  <span>{t('app.wordInkFolios')}</span>
                </button>
              </div>
            </div>

            {activeTraditionCollections.length > 0 && traditionFilter !== 'ALL' && (
              <div className="collection-chip-bar" role="group" aria-label={t('app.filterCollection')}>
                <div className="collection-chips-row">
                  <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
                    {t('app.collections')}
                  </span>
                  <button
                    type="button"
                    className={`collection-chip-btn ${selectedCollectionId === null ? 'is-active' : ''}`}
                    onClick={() => setSelectedCollectionId(null)}
                  >
                    {t('app.allOf', { label: localizeTradition(traditionFilter, lang) })}
                  </button>
                  {activeTraditionCollections.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      className={`collection-chip-btn ${
                        selectedCollectionId === col.id ? 'is-active' : ''
                      }`}
                      onClick={() =>
                        setSelectedCollectionId((prev) => (prev === col.id ? null : col.id))
                      }
                      title={`${col.era} — ${col.summary}`}
                    >
                      <span>{col.shortLabel}</span>
                    </button>
                  ))}
                </div>
                {activeFilterCollection && (
                  <p className="collection-chip-summary">
                    <strong>{activeFilterCollection.label}</strong> ({activeFilterCollection.era}):{' '}
                    {activeFilterCollection.summary}
                  </p>
                )}
              </div>
            )}

            {filteredManuscripts.length === 0 ? (
              <div className="archival-panel empty-state">
                {t('app.src.empty')}
              </div>
            ) : (
              <div className="manuscript-strip">
                {filteredManuscripts.map((ms) => {
                  const collection = getCollectionForManuscript(ms.id);
                  return (
                    <button
                      key={ms.id}
                      type="button"
                      className="manuscript-card"
                      onClick={() => setActiveManuscriptId(ms.id)}
                    >
                      {ms.imagePath ? (
                        <img src={assetUrl(ms.imagePath)} alt={ms.name} className="manuscript-thumb" />
                      ) : (
                        <div className="manuscript-thumb-placeholder">
                          <span className="siglum" style={{ marginBottom: 6 }}>
                            {ms.siglum}
                          </span>
                          <span style={{ fontSize: '0.78rem' }}>{ms.dateDisplay}</span>
                        </div>
                      )}
                      <div className="manuscript-card-body">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <span
                            className="eyebrow"
                            style={{ fontSize: '0.67rem', color: getTraditionColor(ms.tradition) }}
                          >
                            {localizeTradition(ms.tradition, lang)}
                          </span>
                          <span className="siglum" style={{ fontSize: '0.72rem' }}>
                            {ms.siglum}
                          </span>
                        </div>
                        <div className="font-serif" style={{ fontSize: '1.14rem', fontWeight: 600 }}>
                          {ms.name}
                        </div>
                        <div style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)' }}>
                          {ms.dateDisplay} · ~{ms.ageYears2026.toLocaleString()} {t('app.yrs')} · {ms.language}
                        </div>
                        {collection && (
                          <div style={{ marginTop: 2 }}>
                            <span className="flow-witness-collection-pill">{collection.shortLabel}</span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <div className="explore-workspace">
            {exploreMode === 'visual' ? (
              <section className="atlas-stage" aria-label={t('app.atlasAria')}>
                <ContinuousBibleStage
                  books={dataset.books}
                  manuscripts={dataset.manuscripts}
                  selectedBookId={selectedBookId}
                  selectedTradition={selectedTradition}
                  selectedCollectionId={selectedCollectionId}
                  searchQuery={shelfSearchQuery}
                  testamentFilter="ALL"
                  onSelectBook={(id) => {
                    setSelectedBookId(id);
                    if (id) {
                      trackMilestoneOnce('explore_3d_bible', { bookId: id });
                    }
                  }}
                  onSelectTradition={handleSelectTradition}
                  onSelectCollection={setSelectedCollectionId}
                  onOpenBook={handleEnterBook}
                  exploreMode={exploreMode}
                  onChangeExploreMode={setExploreMode}
                  paused={Boolean(bookTransition || codexReaderState)}
                  tourHighlightBookId={isTourActive && tourStepIndex === 0 ? 'isaiah' : null}
                  heatmapCounts={activeHeatmapCounts}
                  heatmapLabel={concordanceState.activeLabel || debouncedConcordanceQuery || null}
                  heatmapMode={concordanceMode}
                  onClearHeatmap={handleClearXRay}
                  onOpenXRayBook={handleOpenXRayBook}
                />
              </section>
            ) : (
              <section className="table-page" aria-label={t('app.table.aria')}>
                <div className="sources-page-header">
                  <div>
                    <div className="eyebrow">
                      {t('app.table.eyebrow', { shown: sortedTableBooks.length, total: dataset.books.length })}
                    </div>
                    <h2 className="font-serif" style={{ margin: '4px 0 4px', fontSize: '2rem', fontWeight: 600 }}>
                      {t('app.table.title')}
                    </h2>
                    <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
                      {t('app.table.sub')}{' '}
                      <button
                        type="button"
                        className="inline-methodology-link"
                        onClick={() => setShowMethodologyModal(true)}
                      >
                        <Info size={12} />
                        <span>{t('app.methodology')}</span>
                      </button>
                    </p>
                  </div>

                  <div className="sources-filter-row">
                    <div className="explore-mode-toggle" role="group" aria-label={t('app.exploreMode')}>
                      <button
                        type="button"
                        className="explore-mode-btn"
                        onClick={() => setExploreMode('visual')}
                        data-testid="explore-mode-visual"
                      >
                        <Compass size={13} />
                        <span>{t('app.visual')}</span>
                      </button>
                      <button
                        type="button"
                        className="explore-mode-btn is-active"
                        onClick={() => setExploreMode('table')}
                        data-testid="explore-mode-table"
                      >
                        <Table2 size={13} />
                        <span>{t('app.table')}</span>
                      </button>
                    </div>
                    {!isUsingCompiledDataset && (
                      <span className="siglum">{t('app.previewSeed', { count: dataset.books.length })}</span>
                    )}
                    <select
                      className="select-archival"
                      value={traditionFilter}
                      onChange={(e) =>
                        handleChangeTraditionFilter(e.target.value as ManuscriptTradition | 'ALL')
                      }
                      aria-label={t('app.filterTradition')}
                    >
                      <option value="ALL">{t('app.allTraditions')}</option>
                      {TRADITION_OPTION_IDS.map((id) => (<option key={id} value={id}>{t(`app.trad.${id}`)}</option>))}
                    </select>
                  </div>
                </div>

                {activeTraditionCollections.length > 0 && traditionFilter !== 'ALL' && (
                  <div className="collection-chip-bar" role="group" aria-label={t('app.filterCollection')}>
                    <div className="collection-chips-row">
                      <span className="eyebrow" style={{ fontSize: '0.67rem' }}>
                        {t('app.collections')}
                      </span>
                      <button
                        type="button"
                        className={`collection-chip-btn ${selectedCollectionId === null ? 'is-active' : ''}`}
                        onClick={() => setSelectedCollectionId(null)}
                      >
                        {t('app.allOf', { label: localizeTradition(traditionFilter, lang) })}
                      </button>
                      {activeTraditionCollections.map((col) => (
                        <button
                          key={col.id}
                          type="button"
                          className={`collection-chip-btn ${
                            selectedCollectionId === col.id ? 'is-active' : ''
                          }`}
                          onClick={() =>
                            setSelectedCollectionId((prev) => (prev === col.id ? null : col.id))
                          }
                          title={`${col.era} — ${col.summary}`}
                        >
                          <span>{col.shortLabel}</span>
                        </button>
                      ))}
                    </div>
                    {activeFilterCollection && (
                      <p className="collection-chip-summary">
                        <strong>{activeFilterCollection.label}</strong> ({activeFilterCollection.era}):{' '}
                        {activeFilterCollection.summary}
                      </p>
                    )}
                  </div>
                )}

                <div className="table-scroll">
                  <table className="analysis-table">
                    <thead>
                      <tr>
                        <th>
                          <button type="button" onClick={() => toggleSort('order')}>
                            # {sortField === 'order' ? (sortAsc ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th>
                          <button type="button" onClick={() => toggleSort('name')}>
                            {t('app.th.book')} {sortField === 'name' ? (sortAsc ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th>{t('app.th.testament')}</th>
                        <th>
                          <button type="button" onClick={() => toggleSort('chapterCount')}>
                            {t('app.th.ch')} {sortField === 'chapterCount' ? (sortAsc ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th>
                          <button type="button" onClick={() => toggleSort('oldestSourceAgeYears')}>
                            {t('app.th.oldest')} {sortField === 'oldestSourceAgeYears' ? (sortAsc ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th>
                          <button type="button" onClick={() => toggleSort('averageOldestSourceAgeYears')}>
                            {t('app.th.mean')} {sortField === 'averageOldestSourceAgeYears' ? (sortAsc ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th>
                          <button type="button" onClick={() => toggleSort('medianOldestSourceAgeYears')}>
                            {t('app.th.median')} {sortField === 'medianOldestSourceAgeYears' ? (sortAsc ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th>{t('app.th.languages')}</th>
                        <th style={{ minWidth: 165 }}>{t('app.th.basis')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedTableBooks.map((book) => (
                        <tr key={book.id} onClick={() => handleEnterBook(book.id)}>
                          <td className="font-mono" style={{ color: 'var(--ink-muted)' }}>
                            {book.order}
                          </td>
                          <td>
                            <div className="font-serif" style={{ fontSize: '1.1rem', fontWeight: 600 }}>
                              {book.name}
                            </div>
                          </td>
                          <td style={{ color: 'var(--ink-secondary)' }}>
                            {localizeTestament(book.testament, lang)} · {book.category}
                          </td>
                          <td className="font-mono">{book.chapterCount}</td>
                          <td>
                            <div className="font-mono">
                              {Math.round(book.oldestSourceAgeYears).toLocaleString()} {t('app.yrs')}
                            </div>
                            <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                              {book.oldestSourceDateDisplay}
                            </div>
                          </td>
                          <td className="font-mono">
                            {Math.round(book.averageOldestSourceAgeYears).toLocaleString()} {t('app.yrs')}
                          </td>
                          <td className="font-mono">
                            {Math.round(book.medianOldestSourceAgeYears).toLocaleString()} {t('app.yrs')}
                          </td>
                          <td style={{ fontSize: '0.82rem' }}>
                            {book.languages.map((l) => `${l.language} (${l.percentage}%)`).join(', ')}
                          </td>
                          <td>
                            <div className="breakdown-bar" style={{ height: 8 }}>
                              {book.sourcePercentages.map((item) => (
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
                            <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                              {book.sourcePercentages[0]?.label} {book.sourcePercentages[0]?.percentage}%
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <TraditionGuideDrawer
        tradition={selectedTradition}
        manuscripts={dataset.manuscripts}
        books={dataset.books}
        selectedCollectionId={selectedCollectionId}
        onSelectCollection={setSelectedCollectionId}
        onClose={() => handleSelectTradition(null)}
        onSelectManuscript={(id) => setActiveManuscriptId(id)}
        onSelectBook={(bookId) => handleEnterBook(bookId)}
      />

      <ManuscriptModal
        manuscript={activeManuscript}
        booksById={booksById}
        spixDatasets={spixDatasets}
        onOpenSpixDrawer={(datasetId) => handleOpenSpixDrawer(datasetId)}
        onClose={() => setActiveManuscriptId(null)}
        onSelectBook={(bookId) => handleEnterBook(bookId)}
        onOpenShareCard={(payload) => setShareCardPayload(payload)}
        onOpenCodexReader={handleOpenCodexFromSource}
        codexReaderOpen={Boolean(codexReaderState)}
      />

      {showMethodologyModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowMethodologyModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t('app.meth.aria')}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
              <div>
                <div className="eyebrow">{t('app.meth.eyebrow')}</div>
                <h2 className="font-serif" style={{ margin: '6px 0 0', fontSize: '1.9rem', fontWeight: 600 }}>
                  {t('app.meth.title')}
                </h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowMethodologyModal(false)}
                aria-label={t('app.meth.close')}
              >
                <X size={17} />
              </button>
            </div>

            <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div
                style={{
                  padding: '14px 16px',
                  background: 'var(--bg-parchment)',
                  border: '1px solid var(--rule-hairline)',
                  borderRadius: 'var(--radius-md)',
                }}
              >
                <div className="eyebrow" style={{ marginBottom: 6 }}>
                  {t('app.meth.computed', { year: dataset.metadata.referenceYear })}
                </div>
                <p style={{ margin: '0 0 8px', fontSize: '0.9rem' }}>
                  {dataset.metadata.ageFormulaDescription}
                </p>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                  {dataset.metadata.methodologyNotes.map((note, idx) => (
                    <li key={idx} style={{ marginBottom: 4 }}>
                      {note}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="eyebrow" style={{ marginBottom: 10 }}>
                  {t('app.meth.projects', { count: dataset.existingEfforts.length })}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {dataset.existingEfforts.map((effort) => (
                    <div
                      key={effort.id}
                      style={{
                        padding: '13px 15px',
                        border: '1px solid var(--rule-hairline)',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--bg-paper)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
                        <strong style={{ fontSize: '0.95rem' }}>{effort.name}</strong>
                        <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                          {effort.organization} · {effort.licenseOrAccess}
                        </span>
                      </div>
                      <p style={{ margin: '5px 0 4px', fontSize: '0.86rem' }}>{effort.focus}</p>
                      <p style={{ margin: '0 0 6px', fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
                        <strong>{t('app.meth.role')}</strong> {effort.howWeBuildOnIt}
                      </p>
                      <a href={effort.url} target="_blank" rel="noreferrer" style={{ fontSize: '0.82rem' }}>
                        {effort.url}
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {pageTurn && zoomedBook && (
        <BookPageTurnOverlay
          key={`${zoomedBook.id}-${pageTurn.direction}`}
          direction={pageTurn.direction}
          bookName={zoomedBook.name}
          onMidpoint={handlePageTurnMidpoint}
          onComplete={handlePageTurnComplete}
        />
      )}

      {transitionBook && bookTransition && (
        <BookOpeningTransition
          key={`${transitionBook.id}-${bookTransition.direction}`}
          book={transitionBook}
          direction={bookTransition.direction}
          onMidpoint={handleBookTransitionMidpoint}
          onComplete={handleBookTransitionComplete}
        />
      )}

      <WebOrientationOverlay
        key={`orient-${orientationSessionKey}`}
        isOpen={isOrientationOpen}
        onClose={handleCloseOrientation}
        onStartTour={handleStartGuidedTour}
      />

      <GuidedTour
        isActive={isTourActive}
        stepIndex={tourStepIndex}
        selectedBookId={selectedBookId}
        zoomedBookId={zoomedBookId}
        zoomedBookName={(zoomedBook ?? selectedBook)?.name ?? null}
        bookMode={bookMode}
        selectedChapter={selectedChapter}
        readVerse={readVerse}
        isAnimating={Boolean(bookTransition || pageTurn)}
        onStepChange={setTourStepIndex}
        onClose={() => setIsTourActive(false)}
        onSelectBook={(bookId) => setSelectedBookId(bookId)}
        onOpenBook={(bookId) => handleEnterBook(bookId)}
        onFlipToRead={() => handleFlipBookMode('read')}
        onFlipToOverview={() => handleFlipBookMode('overview')}
        onSelectChapter={(ch) => {
          clearPendingWordTarget();
          setSelectedChapter(ch);
          setReadVerse(null);
          setVerseInspectorTab('scroll');
          setTargetCommentatorId(null);
          setCrossRefStack([]);
          setInitialDeepLinkWord(null);
          setInitialDeepLinkWitness(null);
          setVerseWordParam(null);
          setVerseWitnessId(null);
        }}
        onOpenVerse={handleTourOpenVerse}
        onCloseVerse={() => {
          setReadVerse(null);
          setVerseInspectorTab('scroll');
          setTargetCommentatorId(null);
          setCrossRefStack([]);
        }}
        onReturnHome={handleReturnHome}
        onEnsureCanonView={commitReturnToCanon}
      />

      <ConcordanceDrawer
        isOpen={concordanceOpen}
        query={concordanceQuery}
        mode={concordanceMode}
        selectedStrongsOverride={concordanceStrongsOverride}
        bookFilter={concordanceBookFilter}
        testamentFilter={concordanceTestamentFilter}
        searchState={concordanceState}
        isReaderActive={Boolean(zoomedBookId)}
        onChangeQuery={(q) => {
          setConcordanceQuery(q);
          if (concordanceStrongsOverride && q !== concordanceStrongsOverride) {
            setConcordanceStrongsOverride(null);
          }
        }}
        onChangeMode={(m) => {
          setConcordanceMode(m);
          setConcordanceStrongsOverride(null);
        }}
        onSelectStrongs={(code, displayQuery) => {
          setConcordanceStrongsOverride(code);
          if (displayQuery) {
            setConcordanceQuery(displayQuery);
            setDebouncedConcordanceQuery(displayQuery);
          } else if (code) {
            setConcordanceQuery(code);
            setDebouncedConcordanceQuery(code);
          }
        }}
        onChangeBookFilter={(bookId) => setConcordanceBookFilter(bookId)}
        onChangeTestamentFilter={(t) => setConcordanceTestamentFilter(t)}
        onClearXRay={handleClearXRay}
        onJumpToVerse={handleJumpToConcordanceVerse}
        onShowShelfHeatmap={() => {
          setBookTransition(null);
          setPageTurn(null);
          setZoomedBookId(null);
          setBookMode('overview');
          setReadVerse(null);
          setVerseInspectorTab('scroll');
          setTargetCommentatorId(null);
          setCrossRefStack([]);
          setTopSection('explore');
          setExploreMode('visual');
          setConcordanceOpen(false);
        }}
        onClose={() => setConcordanceOpen(false)}
      />

      <ShareCardModal
        payload={shareCardPayload}
        onClose={() => setShareCardPayload(null)}
      />

      <ScripturePixelsDrawer
        isOpen={spixDrawer.isOpen}
        datasets={spixDatasets}
        activeDatasetId={spixDrawer.datasetId}
        initialChapter={spixDrawer.chapter ?? null}
        initialVerse={spixDrawer.verse ?? null}
        onChangeDataset={(datasetId) =>
          setSpixDrawer((prev) => ({ ...prev, datasetId, chapter: undefined, verse: undefined }))
        }
        onClose={() => setSpixDrawer((prev) => ({ ...prev, isOpen: false }))}
        onOpenVerseInStudy={(bookId, ch, v, msId, wParam) => {
          handleOpenStoryLiveFolio(bookId, ch, v, msId, wParam);
          setVerseInspectorTab('spix');
        }}
        onOpenManuscriptRecord={(msId) => setActiveManuscriptId(msId)}
      />

      <BboxFixToastTray />

      {codexReaderState && (
        <CodexReaderView
          isOpen={true}
          codexId={codexReaderState.codexId}
          initialFolio={codexReaderState.initialFolio}
          initialVerse={codexReaderState.initialVerse}
          originLabel={codexReaderState.originLabel}
          onClose={handleCloseCodexReader}
          onSwitchCodex={handleSwitchCodex}
          onJumpToEnglishVerse={handleJumpToVerseFromCodex}
          onOpenCampaign={handleOpenCampaignFromCodex}
          onOpenWordSearch={handleOpenWordSearchFromCodex}
        />
      )}

      <FeedbackComposer
        app="web"
        triggerPosition="web-default"
        hideTrigger={
          Boolean(codexReaderState) ||
          profileDrawerOpen ||
          loginPromptState.isOpen
        }
        hideTriggerOnMobile={campaignHubOpen || Boolean(codexReaderState)}
        onBeforeFirstFeedback={(proceed) => requestOptionalLoginOnce('feedback', proceed)}
        openRequestNonce={feedbackOpenNonce}
        context={{
          stage: codexReaderState
            ? 'codex_reader'
            : campaignHubOpen
              ? 'campaign_hub'
              : zoomedBook
                ? `book_${bookMode}`
                : `${topSection}:${exploreMode}`,
          screen: activeTelemetryScreen,
          bookId: zoomedBookId ?? selectedBookId,
          bookName: (zoomedBook ?? selectedBook)?.name ?? null,
          chapter: zoomedBookId && bookMode === 'read' ? selectedChapter : null,
          verse: zoomedBookId && bookMode === 'read' ? readVerse : null,
          sourceId: codexReaderState?.codexId ?? activeManuscriptId,
          sourceName: activeManuscript?.name ?? null,
        }}
      />

      <OptionalLoginPrompt
        isOpen={loginPromptState.isOpen}
        reason={loginPromptState.reason}
        onClose={handleCloseLoginPrompt}
        onContinueWithoutSignIn={handleContinueWithoutSignIn}
        onSignedIn={handleSignedInFromPrompt}
      />

      <EngagementProfileDrawer
        isOpen={profileDrawerOpen}
        initialTab={profileDrawerTab}
        onClose={() => setProfileDrawerOpen(false)}
        onRequestSignIn={() => {
          pendingLoginActionRef.current = null;
          setProfileDrawerOpen(false);
          setLoginPromptState({ isOpen: true, reason: 'manual' });
        }}
        onNavigateAction={handleNavigateAction}
        onNavigateDeepLink={(deepLink) => handleNavigateNotificationDeepLink(deepLink)}
        onOpenAppImprovements={(itemId) => {
          setProfileDrawerOpen(false);
          setCodexReaderState(null);
          setIsTourActive(false);
          setIsOrientationOpen(false);
          setActiveManuscriptId(null);
          setCampaignHubTab('improvements');
          setCampaignHighlightItemId(itemId ?? null);
          setCampaignHubOpen(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}

export default App;
