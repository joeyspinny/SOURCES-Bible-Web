import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Download,
  ExternalLink,
  Eye,
  Maximize2,
  Pencil,
  RotateCcw,
  Search,
  Sparkles,
  ThumbsDown,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import { getWordInsights, type WordInsightBundle } from '../data/wordInsights';
import { assetUrl } from '../utils/assetUrl';
import {
  approveCleanVerse,
  clampBoxPct,
  deriveScholarHandle,
  fetchCampaignDetail,
  fetchCampaignsList,
  fetchContributorProfile,
  getCampaignVoterUid,
  getEffectiveContributorName,
  getSpixPatchExportUrl,
  getStoredContributorName,
  markContributorPromptSeen,
  saveContributorProfile,
  submitCampaignVote,
  type BoxPct,
  type CampaignActivityItem,
  type CampaignDetailResponse,
  type CampaignLeaderboardEntry,
  type CampaignQueueMode,
  type CampaignSummary,
  type CampaignVerdict,
  type CampaignVerseGroup,
  type CampaignWordItem,
  type ContributorProfile,
} from '../utils/campaignApi';
import { formatManuscriptWordScript } from '../utils/wordValidationApi';
import { trackEngagementEvent } from '../utils/authEngagementApi';
import { ImprovementsFeedPanel } from './ImprovementsFeedPanel';
import '../styles/campaignHub.css';
import { useLanguage } from '../i18n';
import { localizeBookName } from '../i18n/bibleBooks';
import { useLocalizedInsights } from '../i18n/localizedData';

type TranslateFn = (key: string, vars?: Record<string, string | number>) => string;

export interface CampaignConcordanceQuery {
  strongs?: string;
  originalWord?: string;
  transliteration?: string;
  gloss?: string;
  sourceVerseRef?: string;
}

export type CampaignTab = 'verify' | 'verses' | 'stewards' | 'improvements';

export interface CampaignHubProps {
  isOpen?: boolean;
  initialCampaignSlug?: string;
  initialTab?: CampaignTab;
  initialHighlightItemId?: string | null;
  hasExternalModalOpen?: boolean;
  onClose: () => void;
  onExploreConcordance?: (query: CampaignConcordanceQuery) => void;
  onCampaignUpdated?: () => void;
  onBeforeFirstFix?: (proceed: () => void) => void;
  onNavigateDeepLink?: (deepLink: string) => void;
}

type VerseFilter = 'all' | 'needs-witness' | 'unverified';
type LeaderboardScope = 'campaign' | 'all-time';
type BoxVisualKind = 'confirmed' | 'user-validated' | 'proposed' | 'flagged' | 'ai';
type BoxDragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w';
type NeighborTone = 'confirmed' | 'proposed' | 'needs-eyes' | 'kraken';

interface ZoomState {
  zoom: number;
  panX: number;
  panY: number;
}

interface ToastState {
  id: number;
  tone: 'confirmed' | 'proposal' | 'flagged';
  text: string;
}

const DEFAULT_ZOOM: ZoomState = { zoom: 1, panX: 0, panY: 0 };

function isHebrewWord(item: CampaignWordItem): boolean {
  if (/hebrew|aramaic/i.test(item.language || '')) return true;
  return /[\u0590-\u05FF]/.test(item.ancientWord || item.origWord || '');
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function clampZoomPan(
  zoom: number,
  panX: number,
  panY: number,
  vpW: number,
  vpH: number,
): ZoomState {
  const z = clamp(zoom, 1, 5);
  if (z <= 1.01) return { zoom: 1, panX: 0, panY: 0 };
  const minX = Math.min(0, vpW * (1 - z));
  const minY = Math.min(0, vpH * (1 - z));
  return {
    zoom: Number(z.toFixed(3)),
    panX: clamp(panX, minX, 0),
    panY: clamp(panY, minY, 0),
  };
}

function unionBoxes(boxes: Array<BoxPct | null | undefined>): BoxPct | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    if (!b || b.w <= 0 || b.h <= 0) continue;
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w);
    maxY = Math.max(maxY, b.y + b.h);
  }
  if (!Number.isFinite(minX)) return null;
  return {
    x: minX,
    y: minY,
    w: Math.max(0.8, maxX - minX),
    h: Math.max(0.8, maxY - minY),
  };
}

function computeCampaignCrop(
  item: CampaignWordItem,
  focusBox: BoxPct,
  compareBox: BoxPct | null,
  viewMode: 'zoomed' | 'full',
  preferredAspect = 1.48,
): {
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  viewportAspect: number;
} {
  const imgAspect =
    item.imageWidth > 0 && item.imageHeight > 0
      ? item.imageWidth / item.imageHeight
      : 0.72;

  if (viewMode === 'full') {
    return {
      cropX: 0,
      cropY: 0,
      cropW: 100,
      cropH: 100,
      viewportAspect: clamp(imgAspect, 0.58, 2.2),
    };
  }

  const combined = unionBoxes([focusBox, compareBox]) ?? focusBox;
  const cropW = clamp(Math.max(combined.w + 18, 28), 24, 92);
  const targetAspect = clamp(preferredAspect, 0.72, 2.25);
  const naturalCropH = (cropW * imgAspect) / targetAspect;
  const minNeededH = Math.min(76, Math.max(combined.h + 10, 14));
  const cropH = clamp(Math.max(naturalCropH, minNeededH), 12, 96);
  const viewportAspect = clamp((cropW * imgAspect) / cropH, 0.72, 2.25);

  const cx = combined.x + combined.w / 2;
  const cy = combined.y + combined.h / 2;
  const cropX = clamp(cx - cropW / 2, 0, 100 - cropW);
  const cropY = clamp(cy - cropH / 2, 0, 100 - cropH);

  return { cropX, cropY, cropW, cropH, viewportAspect };
}

function computeZoomPreviewCrop(
  box: BoxPct,
  imageWidth: number,
  imageHeight: number,
  frameAspect = 138 / 58,
): {
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  guideLeftPct: number;
  guideTopPct: number;
  guideWidthPct: number;
  guideHeightPct: number;
} {
  const imgAspect = imageWidth > 0 && imageHeight > 0 ? imageWidth / imageHeight : 0.75;
  let cropW = clamp(Math.max(box.w * 1.55, box.w + 3.2, 6), 4, 96);
  let cropH = (cropW * imgAspect) / frameAspect;
  const minH = Math.max(box.h * 1.55, box.h + 1.4, 2.6);
  if (cropH < minH) {
    cropH = clamp(minH, 2.6, 96);
    cropW = clamp((cropH * frameAspect) / imgAspect, 4, 96);
  }
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const cropX = clamp(cx - cropW / 2, 0, 100 - cropW);
  const cropY = clamp(cy - cropH / 2, 0, 100 - cropH);

  return {
    cropX,
    cropY,
    cropW,
    cropH,
    guideLeftPct: ((box.x - cropX) / cropW) * 100,
    guideTopPct: ((box.y - cropY) / cropH) * 100,
    guideWidthPct: (box.w / cropW) * 100,
    guideHeightPct: (box.h / cropH) * 100,
  };
}

function resolveBoxVisualKind(item: CampaignWordItem, voterUid: string): BoxVisualKind {
  const isConfirmed =
    item.status === 'validated' &&
    (!item.validatedBy ||
      item.validatedBy === 'super_user' ||
      item.validatedBy === 'community_consensus');
  if (isConfirmed) return 'confirmed';
  if (item.status === 'proposed') {
    if (item.proposedByUid && item.proposedByUid === voterUid) {
      return 'user-validated';
    }
    return 'proposed';
  }
  if (item.userVerdict === 'yes' || item.userVerdict === 'fix') {
    return 'user-validated';
  }
  if (
    item.userVerdict === 'down' ||
    item.userVerdict === 'unreadable' ||
    item.flagged ||
    item.noVotes > 0 ||
    item.exceptionReason === 'illegible_scroll'
  ) {
    return 'flagged';
  }
  return 'ai';
}

function resolveNeighborTone(item: CampaignWordItem, voterUid: string): NeighborTone {
  const kind = resolveBoxVisualKind(item, voterUid);
  if (kind === 'confirmed' || kind === 'user-validated') return 'confirmed';
  if (kind === 'proposed') return 'proposed';
  if (
    kind === 'flagged' ||
    item.moeTier === 'tier2_needs_review' ||
    item.moeTier === 'tier3_approximate' ||
    item.moeTier === 'dss_cv_ocr'
  ) {
    return 'needs-eyes';
  }
  return 'kraken';
}

function getNeighborStatusLabel(item: CampaignWordItem, voterUid: string, t: TranslateFn): string {
  if (item.exceptionReason === 'illegible_scroll') return t('campaignHub.neighborHard');
  const tone = resolveNeighborTone(item, voterUid);
  if (tone === 'confirmed') return t('campaignHub.neighborConfirmed');
  if (tone === 'proposed') return t('campaignHub.neighborProposed');
  if (tone === 'needs-eyes') return t('campaignHub.neighborNeedsEyes');
  return 'Kraken CTC';
}

function getBoxClassName(kind: BoxVisualKind): string {
  switch (kind) {
    case 'confirmed':
      return 'is-box-confirmed';
    case 'user-validated':
      return 'is-box-user-validated';
    case 'proposed':
      return 'is-box-proposed';
    case 'flagged':
      return 'is-box-flagged';
    case 'ai':
    default:
      return 'is-box-ai';
  }
}

function getVerseChipClass(item: CampaignWordItem, voterUid: string): string {
  const kind = resolveBoxVisualKind(item, voterUid);
  if (kind === 'confirmed') return 'is-confirmed';
  if (kind === 'user-validated') return 'is-yours';
  if (kind === 'proposed') return 'is-proposed';
  if (kind === 'flagged') return 'is-flagged';
  if (
    item.moeTier === 'tier2_needs_review' ||
    item.moeTier === 'tier3_approximate' ||
    item.moeTier === 'dss_cv_ocr'
  ) {
    return 'is-exception';
  }
  if (item.moeTier === 'tier1_consensus') return 'is-neural';
  return 'is-ai';
}

function getCampaignCoverageMetrics(camp: CampaignSummary | null) {
  if (!camp || camp.totalWords <= 0) {
    return {
      total: 0,
      confirmed: 0,
      neuralAligned: 0,
      needsHuman: 0,
      confirmedPct: 0,
      neuralPct: 0,
      pctAlignedOrConfirmed: 0,
    };
  }
  const total = camp.totalWords;
  const confirmed = camp.confirmedWords ?? 0;
  const neuralAligned = camp.neuralAlignedWords ?? 0;
  const needsHuman =
    camp.needsHumanWords ?? Math.max(0, total - confirmed - neuralAligned);
  const confirmedPct = Math.min(100, Math.round((confirmed / total) * 1000) / 10);
  const neuralPct = Math.min(
    Math.max(0, 100 - confirmedPct),
    Math.round((neuralAligned / total) * 1000) / 10,
  );
  const pctAlignedOrConfirmed =
    camp.pctAlignedOrConfirmed ??
    Math.round(((confirmed + neuralAligned) / total) * 1000) / 10;

  return {
    total,
    confirmed,
    neuralAligned,
    needsHuman,
    confirmedPct,
    neuralPct,
    pctAlignedOrConfirmed,
  };
}

function getCampaignFocusPill(camp: CampaignSummary, t: TranslateFn): string {
  const exceptions = camp.exceptionQueueCount ?? camp.needsHumanWords ?? 0;
  if (camp.slug === 'community-second-witness') {
    return camp.awaitingSecondWitnessCount > 0
      ? t('campaignHub.awaitingShort', { n: camp.awaitingSecondWitnessCount })
      : (camp.seasonTag || 'Community 2nd Witness');
  }
  if (camp.slug === 'finish-jonah') {
    return exceptions > 0
      ? t('campaignHub.pillJonahEx', { n: exceptions })
      : t('campaignHub.pillJonah');
  }
  if (camp.slug === 'finish-1john') {
    return exceptions > 0
      ? t('campaignHub.pill1JohnEx', { n: exceptions })
      : t('campaignHub.pill1John');
  }
  if (camp.slug === 'dss-isaiah') {
    return t('campaignHub.pillDssIsaiah');
  }
  return camp.seasonTag;
}

function getVerseCoverageMetrics(v: CampaignVerseGroup) {
  const totalCount = Math.max(0, v.totalCount || v.words.length);
  const confirmedCount = Math.max(0, v.confirmedCount || 0);
  const inferredNeural = v.words.filter(
    (w) =>
      w.status !== 'validated' &&
      w.status !== 'proposed' &&
      !w.flagged &&
      w.moeTier === 'tier1_consensus',
  ).length;
  const neuralAlignedCount = Math.max(
    0,
    v.neuralAlignedCount ?? v.neuralAlignedWords ?? inferredNeural,
  );
  const inferredNeedsHuman = v.words.filter(
    (w) =>
      w.status !== 'validated' &&
      (w.flagged ||
        w.moeTier === 'tier2_needs_review' ||
        w.moeTier === 'tier3_approximate' ||
        w.moeTier === 'dss_cv_ocr'),
  ).length;
  const needsHumanCount = Math.max(
    0,
    v.needsHumanCount ??
      v.needsHumanWords ??
      (inferredNeedsHuman > 0
        ? inferredNeedsHuman
        : Math.max(0, totalCount - confirmedCount - neuralAlignedCount)),
  );
  const confirmedPct =
    totalCount > 0 ? Math.min(100, Math.round((confirmedCount / totalCount) * 1000) / 10) : 0;
  const neuralPct =
    totalCount > 0
      ? Math.min(
          Math.max(0, 100 - confirmedPct),
          Math.round((neuralAlignedCount / totalCount) * 1000) / 10,
        )
      : 0;

  const hasMoeTiers = v.words.some((w) => Boolean(w.moeTier));
  const unvotedCleanWords = v.words.filter(
    (w) =>
      w.status !== 'validated' &&
      w.status !== 'proposed' &&
      !w.flagged &&
      !w.userVerdict &&
      (hasMoeTiers ? w.moeTier === 'tier1_consensus' : true),
  );

  return {
    totalCount,
    confirmedCount,
    neuralAlignedCount,
    needsHumanCount,
    confirmedPct,
    neuralPct,
    unvotedCleanWords,
  };
}

function buildDiagnosticBadge(item: CampaignWordItem, t: TranslateFn): {
  label: string;
  tone: 'warning' | 'dss' | 'clean' | 'verified';
} | null {
  const tier = item.moeTier ?? null;
  const reason = (item.exceptionReason || '').trim();
  const conf =
    typeof item.neuralConfidence === 'number' && Number.isFinite(item.neuralConfidence)
      ? item.neuralConfidence
      : null;
  const confStr = conf !== null ? conf.toFixed(2) : null;

  if (
    item.status === 'validated' &&
    (tier === 'hand_verified' ||
      item.validatedBy === 'community_consensus' ||
      item.validatedBy === 'super_user')
  ) {
    return {
      label: confStr ? t('campaignHub.diagHumanVerifiedConf', { conf: confStr }) : t('campaignHub.diagHumanVerified'),
      tone: 'verified',
    };
  }

  if (reason === 'illegible_scroll') {
    return { label: t('campaignHub.diagHard'), tone: 'warning' };
  }

  if (tier === 'dss_cv_ocr') {
    const detail = reason && !/^dead sea scroll/i.test(reason) ? ` (${reason})` : '';
    return {
      label: t('campaignHub.diagDssOcrDetail', { detail }),
      tone: 'dss',
    };
  }

  if (tier === 'tier3_approximate' || tier === 'tier2_needs_review') {
    if (/line[- ]?split|column/i.test(reason)) {
      return { label: `✂ ${reason}`, tone: 'warning' };
    }
    if (/nomen|nomina|sacr/i.test(reason)) {
      return { label: `✦ ${reason}`, tone: 'warning' };
    }
    if (reason) {
      const hasNum = /\d+\.\d+/.test(reason);
      const suffix = !hasNum && /conf/i.test(reason) && confStr ? ` (${confStr})` : '';
      return { label: `⚠ ${reason}${suffix}`, tone: 'warning' };
    }
    return {
      label: confStr ? t('campaignHub.diagLowConf', { conf: confStr }) : t('campaignHub.diagNeedsReview'),
      tone: 'warning',
    };
  }

  if (tier === 'tier1_consensus') {
    return {
      label: confStr ? t('campaignHub.diagCleanKrakenConf', { conf: confStr }) : t('campaignHub.diagCleanKraken'),
      tone: 'clean',
    };
  }

  if (reason) {
    return { label: `⚠ ${reason}`, tone: 'warning' };
  }

  if (item.manuscriptId === '1qisa-a') {
    return {
      label: t('campaignHub.diagDssOcr'),
      tone: 'dss',
    };
  }

  if (confStr) {
    return { label: t('campaignHub.diagCleanKrakenConf', { conf: confStr }), tone: 'clean' };
  }

  return null;
}

function buildCompactMobileStatus(
  item: CampaignWordItem,
  boxKind: BoxVisualKind,
  isForeignProposal: boolean,
  isProposingFix: boolean,
  diagnosticBadge: { label: string; tone: 'warning' | 'dss' | 'clean' | 'verified' } | null,
  t: TranslateFn,
): { label: string; tone: 'proposed' | 'confirmed' | 'flagged' | 'warning' | 'dss' | 'clean' } {
  if (isProposingFix) {
    return { label: t('campaignHub.mobileDragHint'), tone: 'proposed' };
  }
  if (boxKind === 'confirmed') {
    const who = item.confirmedByNames?.[0];
    return { label: who ? t('campaignHub.mobileConfirmedBy', { who }) : t('campaignHub.mobileConfirmed'), tone: 'confirmed' };
  }
  if (isForeignProposal) {
    return { label: t('campaignHub.mobileProposalBy', { who: item.proposedByName || t('campaignHub.steward') }), tone: 'proposed' };
  }
  if (item.status === 'proposed') {
    return { label: t('campaignHub.mobileYourProposal'), tone: 'proposed' };
  }
  if (item.exceptionReason === 'illegible_scroll') {
    return { label: t('campaignHub.diagHard'), tone: 'flagged' };
  }
  if (boxKind === 'flagged') {
    return { label: t('campaignHub.mobileFlagged'), tone: 'flagged' };
  }
  if (diagnosticBadge) {
    const short = diagnosticBadge.label
      .replace(t('campaignHub.diagDssOcrRaw'), t('campaignHub.diagDssOcrShort'))
      .replace(t('campaignHub.diagLowConfRaw'), t('campaignHub.diagLowConfShort'))
      .replace(t('campaignHub.diagCleanKrakenRaw'), 'Kraken CTC');
    return {
      label: short,
      tone: diagnosticBadge.tone === 'verified' ? 'confirmed' : diagnosticBadge.tone,
    };
  }
  return { label: t('campaignHub.mobileNeedsEyes'), tone: 'warning' };
}

function formatRelativeTime(ts: number, t: TranslateFn): string {
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return t('campaignHub.timeJustNow');
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return t('campaignHub.timeMinAgo', { n: diffMin });
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return t('campaignHub.timeHrAgo', { n: diffHr });
  const diffDay = Math.floor(diffHr / 24);
  return t('campaignHub.timeDayAgo', { n: diffDay });
}

function renderHighlightedEnglishVerse(
  fullVerse: string,
  targetPhrase?: string | null,
  gloss?: string | null,
): React.ReactNode {
  if (!fullVerse) return null;
  const candidates = [targetPhrase, gloss]
    .map((s) => (s || '').trim())
    .filter((s) => s.length >= 2);

  for (const cand of candidates) {
    const escaped = cand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b(${escaped})\\b`, 'i');
    const match = re.exec(fullVerse);
    if (match && match.index !== undefined) {
      const idx = match.index;
      const len = match[0].length;
      return (
        <>
          {fullVerse.slice(0, idx)}
          <mark className="ch-eng-highlight">{fullVerse.slice(idx, idx + len)}</mark>
          {fullVerse.slice(idx + len)}
        </>
      );
    }
  }
  return fullVerse;
}

function buildInsightChipLabel(bundle: WordInsightBundle | null, t: TranslateFn): string | null {
  if (!bundle) return null;
  const primaryNote = bundle.scribalNotes[0];
  if (primaryNote?.category === 'nomina-sacra') {
    const form = primaryNote.highlightForms?.[0];
    return form ? `Nomina Sacra ${form}` : 'Nomina Sacra';
  }
  if (primaryNote?.category === 'tetragrammaton') {
    return t('campaignHub.insightTetragrammaton');
  }
  if (bundle.wordFamily) {
    return t('campaignHub.insightWordFamily', { title: bundle.wordFamily.title });
  }
  if (primaryNote?.category === 'manuscript-script') {
    return primaryNote.title.split('·')[0].slice(0, 32);
  }
  return primaryNote?.title ?? null;
}

export const CampaignHub: React.FC<CampaignHubProps> = ({
  isOpen = true,
  initialCampaignSlug = 'community-second-witness',
  initialTab,
  initialHighlightItemId = null,
  hasExternalModalOpen = false,
  onClose,
  onExploreConcordance,
  onCampaignUpdated,
  onBeforeFirstFix,
  onNavigateDeepLink,
}) => {
  const { t, lang } = useLanguage();
  const insightsEs = useLocalizedInsights();
  const voterUid = useMemo(() => getCampaignVoterUid(), []);
  const scholarHandle = useMemo(() => deriveScholarHandle(voterUid), [voterUid]);

  const [displayName, setDisplayName] = useState<string>(() => getEffectiveContributorName());
  const [hasCustomName, setHasCustomName] = useState<boolean>(() =>
    Boolean(getStoredContributorName()),
  );
  const [inlineNameDraft, setInlineNameDraft] = useState<string>(
    () => getStoredContributorName() ?? '',
  );

  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false,
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const [activeSlug, setActiveSlug] = useState<string>(initialCampaignSlug);
  useEffect(() => {
    if (initialCampaignSlug) {
      setActiveSlug(initialCampaignSlug);
    }
  }, [initialCampaignSlug]);

  const [activeTab, setActiveTab] = useState<CampaignTab>(() =>
    initialHighlightItemId ? 'improvements' : (initialTab ?? 'verify'),
  );
  useEffect(() => {
    if (!isOpen) return;
    if (initialHighlightItemId) {
      setActiveTab('improvements');
    } else if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab, initialHighlightItemId]);
  const [queueMode, setQueueMode] = useState<CampaignQueueMode>('exceptions');
  const [queueSwitching, setQueueSwitching] = useState<boolean>(false);
  const [verseFilter, setVerseFilter] = useState<VerseFilter>('all');
  const [leaderboardScope, setLeaderboardScope] = useState<LeaderboardScope>('campaign');
  const [approvingVerseKey, setApprovingVerseKey] = useState<string | null>(null);

  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [globalActivity, setGlobalActivity] = useState<CampaignActivityItem[]>([]);
  const [globalLeaderboardFallback, setGlobalLeaderboardFallback] = useState<
    CampaignLeaderboardEntry[]
  >([]);
  const [detail, setDetail] = useState<CampaignDetailResponse | null>(null);
  const loadedSlugRef = useRef<string | null>(null);
  const [myProfile, setMyProfile] = useState<ContributorProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [queueCursor, setQueueCursor] = useState<number>(0);
  const [focusedWordKey, setFocusedWordKey] = useState<string | null>(null);
  const [skippedKeys, setSkippedKeys] = useState<Record<string, true>>({});
  const [compareAiBox, setCompareAiBox] = useState<boolean>(false);
  const [folioViewMode, setFolioViewMode] = useState<'zoomed' | 'full'>('zoomed');
  const [showNeighborBoxes, setShowNeighborBoxes] = useState<boolean>(true);
  const [peekWordKey, setPeekWordKey] = useState<string | null>(null);
  const [flagMenuOpen, setFlagMenuOpen] = useState<boolean>(false);
  const [flagMenuStyle, setFlagMenuStyle] = useState<React.CSSProperties | null>(null);

  const [isProposingFix, setIsProposingFix] = useState<boolean>(false);
  const [draftBox, setDraftBox] = useState<BoxPct | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [switcherOpen, setSwitcherOpen] = useState<boolean>(false);
  const [identityOpen, setIdentityOpen] = useState<boolean>(false);
  const [identityDraft, setIdentityDraft] = useState<string>(
    () => getStoredContributorName() ?? '',
  );
  const [identitySaving, setIdentitySaving] = useState<boolean>(false);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [insightOpen, setInsightOpen] = useState<boolean>(false);

  const [zoomState, setZoomState] = useState<ZoomState>(DEFAULT_ZOOM);
  const zoomStateRef = useRef<ZoomState>(DEFAULT_ZOOM);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const flagBtnRef = useRef<HTMLButtonElement | null>(null);
  const flagMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileRibbonRef = useRef<HTMLDivElement | null>(null);
  const desktopRibbonRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number } | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const suppressNextClickUntilRef = useRef<number>(0);
  const gestureRef = useRef<{
    mode: 'pinch' | 'pan';
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    pinchStartDist: number;
    pinchStartZoom: number;
    pinchStartPanX: number;
    pinchStartPanY: number;
    pinchStartMidX: number;
    pinchStartMidY: number;
  } | null>(null);
  const boxDragRef = useRef<{
    pointerId: number;
    mode: BoxDragMode;
    startX: number;
    startY: number;
    startBox: BoxPct;
    preDragSnapshot: BoxPct;
    stageW: number;
    stageH: number;
    moved: boolean;
  } | null>(null);

  const updateZoomState = useCallback((next: ZoomState) => {
    zoomStateRef.current = next;
    setZoomState(next);
  }, []);

  const applyZoomAroundPoint = useCallback(
    (nextZoomRaw: number, clientX?: number, clientY?: number) => {
      const vpEl = viewportRef.current;
      const rect = vpEl?.getBoundingClientRect();
      const vpW = rect?.width || 480;
      const vpH = rect?.height || 320;
      const cur = zoomStateRef.current;
      const nextZoom = clamp(nextZoomRaw, 1, 5);
      if (nextZoom <= 1.02) {
        updateZoomState(DEFAULT_ZOOM);
        return;
      }
      const anchorX =
        clientX !== undefined && rect ? clamp(clientX - rect.left, 0, vpW) : vpW / 2;
      const anchorY =
        clientY !== undefined && rect ? clamp(clientY - rect.top, 0, vpH) : vpH / 2;
      const lx = (anchorX - cur.panX) / cur.zoom;
      const ly = (anchorY - cur.panY) / cur.zoom;
      const nextPanX = anchorX - lx * nextZoom;
      const nextPanY = anchorY - ly * nextZoom;
      updateZoomState(clampZoomPan(nextZoom, nextPanX, nextPanY, vpW, vpH));
    },
    [updateZoomState],
  );

  const loadCampaignData = useCallback(
    async (slug: string, opts?: { silent?: boolean; mode?: CampaignQueueMode }) => {
      const targetMode = opts?.mode ?? queueMode;
      const isSameSlugSilent = Boolean(opts?.silent);
      if (!isSameSlugSilent) {
        setLoading(true);
      } else {
        setQueueSwitching(true);
      }
      setLoadError(null);
      try {
        const [listRes, detailRes, profileRes] = await Promise.all([
          fetchCampaignsList(),
          fetchCampaignDetail(slug, voterUid, targetMode, 80),
          fetchContributorProfile(voterUid).catch(() => null),
        ]);
        if (Array.isArray(listRes.campaigns)) {
          setCampaigns(listRes.campaigns.filter((c) => c.slug !== 'advent-nativity'));
        }
        if (Array.isArray(listRes.activity)) {
          setGlobalActivity(listRes.activity);
        }
        if (Array.isArray(listRes.leaderboard)) {
          setGlobalLeaderboardFallback(listRes.leaderboard);
        }
        setDetail(detailRes);
        loadedSlugRef.current = slug;
        if (profileRes) {
          setMyProfile(profileRes);
          if (profileRes.displayName && getStoredContributorName()) {
            setDisplayName(profileRes.displayName);
          }
        }
      } catch (err) {
        if (!isSameSlugSilent) {
          setLoadError(
            err instanceof Error ? err.message : t('campaignHub.errLoadLedger'),
          );
        }
      } finally {
        if (!isSameSlugSilent) {
          setLoading(false);
        }
        setQueueSwitching(false);
      }
    },
    [queueMode, voterUid],
  );

  useEffect(() => {
    if (!isOpen) return;
    const silent = loadedSlugRef.current === activeSlug;
    void loadCampaignData(activeSlug, { silent, mode: queueMode });
  }, [activeSlug, isOpen, loadCampaignData, queueMode]);

  // Layered Escape key handling (ux-auditor P9)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || hasExternalModalOpen) return;
      e.preventDefault();
      if (flagMenuOpen) {
        setFlagMenuOpen(false);
        return;
      }
      if (insightOpen) {
        setInsightOpen(false);
        return;
      }
      if (switcherOpen) {
        setSwitcherOpen(false);
        return;
      }
      if (identityOpen) {
        setIdentityOpen(false);
        return;
      }
      if (isProposingFix) {
        setIsProposingFix(false);
        setDraftBox(null);
        return;
      }
      if (peekWordKey) {
        setPeekWordKey(null);
        return;
      }
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    flagMenuOpen,
    hasExternalModalOpen,
    identityOpen,
    insightOpen,
    isOpen,
    isProposingFix,
    onClose,
    peekWordKey,
    switcherOpen,
  ]);

  // Outside-click dismissal for the Flag menu
  useEffect(() => {
    if (!flagMenuOpen) return;
    const onPointerDownOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (flagMenuRef.current?.contains(target) || flagBtnRef.current?.contains(target)) {
        return;
      }
      setFlagMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDownOutside, true);
    return () => window.removeEventListener('pointerdown', onPointerDownOutside, true);
  }, [flagMenuOpen]);

  const activeCampaign = useMemo<CampaignSummary | null>(() => {
    if (detail?.campaign) return detail.campaign;
    return campaigns.find((c) => c.slug === activeSlug) ?? campaigns[0] ?? null;
  }, [activeSlug, campaigns, detail]);

  const visibleQueue = useMemo(() => {
    const rawQueue = detail?.queue ?? [];
    const raw =
      rawQueue.length > 0
        ? rawQueue
        : (detail?.verses ?? []).flatMap((v) =>
            v.words.filter((w) => w.status === 'proposed' || w.needsSecondWitness),
          );
    const unskipped = raw.filter((w) => !skippedKeys[w.wordKey]);
    return unskipped.length > 0 ? unskipped : raw;
  }, [detail, skippedKeys]);

  const allVerseWordsByKey = useMemo(() => {
    const map = new Map<string, CampaignWordItem>();
    for (const v of detail?.verses ?? []) {
      for (const w of v.words) {
        map.set(w.wordKey, w);
      }
    }
    for (const q of detail?.queue ?? []) {
      if (!map.has(q.wordKey)) map.set(q.wordKey, q);
    }
    return map;
  }, [detail]);

  const activeItem = useMemo<CampaignWordItem | null>(() => {
    if (focusedWordKey) {
      const found = allVerseWordsByKey.get(focusedWordKey);
      if (found) return found;
    }
    if (visibleQueue.length === 0) return null;
    const safeIdx = Math.max(0, Math.min(visibleQueue.length - 1, queueCursor));
    return visibleQueue[safeIdx] ?? null;
  }, [allVerseWordsByKey, focusedWordKey, queueCursor, visibleQueue]);

  useEffect(() => {
    setPeekWordKey(null);
    setFlagMenuOpen(false);
  }, [activeItem?.wordKey]);

  useEffect(() => {
    updateZoomState(DEFAULT_ZOOM);
    setIsProposingFix(false);
    setDraftBox(null);
    setCompareAiBox(false);
    setInsightOpen(false);
    setFlagMenuOpen(false);
    activePointersRef.current.clear();
    gestureRef.current = null;
    boxDragRef.current = null;
  }, [activeItem?.wordKey, folioViewMode, updateZoomState]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Non-passive wheel/touchmove + window pointer listeners for zoom, pan, and box drag
  useEffect(() => {
    if (!isOpen || activeTab !== 'verify') return;

    const onWindowPointerMove = (e: PointerEvent) => {
      if (boxDragRef.current && boxDragRef.current.pointerId === e.pointerId) {
        const drag = boxDragRef.current;
        const dxPx = e.clientX - drag.startX;
        const dyPx = e.clientY - drag.startY;
        if (Math.hypot(dxPx, dyPx) > 2) {
          drag.moved = true;
          suppressNextClickUntilRef.current = performance.now() + 350;
        }
        const dxPct = (dxPx / Math.max(20, drag.stageW)) * 100;
        const dyPct = (dyPx / Math.max(20, drag.stageH)) * 100;
        const sb = drag.startBox;
        let next: BoxPct = { ...sb };
        const minSize = 0.35;

        if (drag.mode === 'move') {
          next.x = clamp(sb.x + dxPct, 0, 100 - sb.w);
          next.y = clamp(sb.y + dyPct, 0, 100 - sb.h);
        } else {
          let left = sb.x;
          let top = sb.y;
          let right = sb.x + sb.w;
          let bottom = sb.y + sb.h;
          if (drag.mode === 'nw' || drag.mode === 'sw' || drag.mode === 'w') {
            left = clamp(sb.x + dxPct, 0, right - minSize);
          }
          if (drag.mode === 'ne' || drag.mode === 'se' || drag.mode === 'e') {
            right = clamp(sb.x + sb.w + dxPct, left + minSize, 100);
          }
          if (drag.mode === 'nw' || drag.mode === 'ne' || drag.mode === 'n') {
            top = clamp(sb.y + dyPct, 0, bottom - minSize);
          }
          if (drag.mode === 'sw' || drag.mode === 'se' || drag.mode === 's') {
            bottom = clamp(sb.y + sb.h + dyPct, top + minSize, 100);
          }
          next = {
            x: left,
            y: top,
            w: right - left,
            h: bottom - top,
          };
        }
        setDraftBox(clampBoxPct(next, 0.35));
        return;
      }

      const ptrMap = activePointersRef.current;
      if (!ptrMap.has(e.pointerId)) return;
      ptrMap.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const sess = gestureRef.current;
      const vpEl = viewportRef.current;
      if (!sess || !vpEl) return;
      const rect = vpEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      if (sess.mode === 'pinch' && ptrMap.size >= 2) {
        const pts = Array.from(ptrMap.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
        const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
        const nextZoom = clamp(
          sess.pinchStartZoom * (dist / Math.max(10, sess.pinchStartDist)),
          1,
          5,
        );
        const lx = (sess.pinchStartMidX - sess.pinchStartPanX) / sess.pinchStartZoom;
        const ly = (sess.pinchStartMidY - sess.pinchStartPanY) / sess.pinchStartZoom;
        const nextPanX = midX - lx * nextZoom;
        const nextPanY = midY - ly * nextZoom;
        suppressNextClickUntilRef.current = performance.now() + 450;
        updateZoomState(clampZoomPan(nextZoom, nextPanX, nextPanY, rect.width, rect.height));
      } else if (sess.mode === 'pan' && ptrMap.size === 1) {
        const dx = e.clientX - sess.startX;
        const dy = e.clientY - sess.startY;
        if (Math.hypot(dx, dy) > 4) {
          suppressNextClickUntilRef.current = performance.now() + 400;
        }
        const cur = zoomStateRef.current;
        updateZoomState(
          clampZoomPan(
            cur.zoom,
            sess.startPanX + dx,
            sess.startPanY + dy,
            rect.width,
            rect.height,
          ),
        );
      }
    };

    const onWindowPointerUp = (e: PointerEvent) => {
      if (boxDragRef.current && boxDragRef.current.pointerId === e.pointerId) {
        boxDragRef.current = null;
      }
      const ptrMap = activePointersRef.current;
      if (!ptrMap.has(e.pointerId)) return;
      ptrMap.delete(e.pointerId);
      if (ptrMap.size === 0) {
        gestureRef.current = null;
        return;
      }
      if (ptrMap.size === 1 && gestureRef.current?.mode === 'pinch') {
        const [rem] = Array.from(ptrMap.values());
        const cur = zoomStateRef.current;
        if (cur.zoom > 1.02) {
          gestureRef.current = {
            ...gestureRef.current,
            mode: 'pan',
            startX: rem.x,
            startY: rem.y,
            startPanX: cur.panX,
            startPanY: cur.panY,
          };
        } else {
          gestureRef.current = null;
        }
      }
    };

    const vpEl = viewportRef.current;
    const onWheel = (e: WheelEvent) => {
      if (!vpEl) return;
      const cur = zoomStateRef.current;
      const shouldZoom =
        e.ctrlKey || isProposingFix || e.deltaY < 0 || cur.zoom > 1.02;
      if (!shouldZoom) return;
      e.preventDefault();
      e.stopPropagation();
      const factor = Math.exp(-e.deltaY * 0.0055);
      applyZoomAroundPoint(cur.zoom * factor, e.clientX, e.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      const cur = zoomStateRef.current;
      if (
        e.touches.length >= 2 ||
        activePointersRef.current.size >= 2 ||
        cur.zoom > 1.02 ||
        isProposingFix
      ) {
        if (e.cancelable) e.preventDefault();
      }
    };

    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);
    vpEl?.addEventListener('wheel', onWheel, { passive: false });
    vpEl?.addEventListener('touchmove', onTouchMove, { passive: false });

    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      vpEl?.removeEventListener('wheel', onWheel);
      vpEl?.removeEventListener('touchmove', onTouchMove);
    };
  }, [activeItem?.wordKey, activeTab, applyZoomAroundPoint, isOpen, isProposingFix, updateZoomState]);

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (
      (e.target as HTMLElement | null)?.closest(
        '.ch-zoom-controls, .ch-folio-toggle, .ch-neighbors-toggle',
      )
    ) {
      return;
    }
    const ptrMap = activePointersRef.current;
    ptrMap.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (ptrMap.size === 2) {
      if (boxDragRef.current) {
        const snapshot = boxDragRef.current.preDragSnapshot;
        boxDragRef.current = null;
        setDraftBox(snapshot);
      }
      suppressNextClickUntilRef.current = performance.now() + 450;
      const pts = Array.from(ptrMap.values());
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const rect = viewportRef.current?.getBoundingClientRect();
      const cur = zoomStateRef.current;
      gestureRef.current = {
        mode: 'pinch',
        startX: 0,
        startY: 0,
        startPanX: cur.panX,
        startPanY: cur.panY,
        pinchStartDist: dist,
        pinchStartZoom: cur.zoom,
        pinchStartPanX: cur.panX,
        pinchStartPanY: cur.panY,
        pinchStartMidX: (pts[0].x + pts[1].x) / 2 - (rect?.left ?? 0),
        pinchStartMidY: (pts[0].y + pts[1].y) / 2 - (rect?.top ?? 0),
      };
      return;
    }

    if (ptrMap.size === 1) {
      if (boxDragRef.current) return;
      const cur = zoomStateRef.current;
      if (cur.zoom > 1.02) {
        gestureRef.current = {
          mode: 'pan',
          startX: e.clientX,
          startY: e.clientY,
          startPanX: cur.panX,
          startPanY: cur.panY,
          pinchStartDist: 0,
          pinchStartZoom: cur.zoom,
          pinchStartPanX: cur.panX,
          pinchStartPanY: cur.panY,
          pinchStartMidX: 0,
          pinchStartMidY: 0,
        };
      }
    }
  };

  const startBoxDrag = (e: React.PointerEvent<HTMLElement>, mode: BoxDragMode) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!draftBox || boxDragRef.current) return;
    if (activePointersRef.current.size >= 1) {
      return;
    }
    e.preventDefault();
    const stageRect = stageRef.current?.getBoundingClientRect();
    if (!stageRect || !stageRect.width || !stageRect.height) return;
    boxDragRef.current = {
      pointerId: e.pointerId,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startBox: { ...draftBox },
      preDragSnapshot: { ...draftBox },
      stageW: stageRect.width,
      stageH: stageRect.height,
      moved: false,
    };
  };

  const handleSaveInlineName = async (rawName: string) => {
    const res = await saveContributorProfile(rawName, activeSlug);
    if (res.displayName && res.displayName.length >= 2) {
      setDisplayName(res.displayName);
      setHasCustomName(true);
      setIdentityOpen(false);
      setIdentityError(null);
      if (res.profile) setMyProfile(res.profile);
      void loadCampaignData(activeSlug, { silent: true, mode: queueMode });
    } else if (res.error) {
      setIdentityError(res.error);
    }
  };

  const handleSkipInlineName = () => {
    markContributorPromptSeen();
    setDisplayName(scholarHandle);
    setHasCustomName(false);
  };

  const handleVote = async (verdict: CampaignVerdict, proposedBox?: BoxPct | null) => {
    if (!activeItem || submitting) return;
    setFlagMenuOpen(false);
    setSubmitting(true);
    const targetItem = activeItem;
    const isSecondWitnessOnProposal =
      verdict === 'yes' &&
      targetItem.status === 'proposed' &&
      targetItem.proposedByUid !== voterUid;
    const proposerName = targetItem.proposedByName || t('campaignHub.fellowSteward');
    const wordScript = formatManuscriptWordScript(
      targetItem.ancientWord || targetItem.origWord,
      targetItem.manuscriptId,
      targetItem.language,
    );
    const refLabel = `${localizeBookName(targetItem.bookId || targetItem.bookName, lang)} ${targetItem.chapter}:${targetItem.verse}`;

    try {
      const res = await submitCampaignVote({
        wordKey: targetItem.wordKey,
        verdict,
        proposedBoxPct: proposedBox ?? null,
        contributorName: displayName,
        voterUid,
        campaignSlug: activeCampaign?.slug ?? activeSlug,
      });

      if (res.contributor) {
        setMyProfile(res.contributor);
      }

      if (verdict === 'fix') {
        void trackEngagementEvent('propose_mapping_fix', {
          source: 'campaign_hub',
          wordKey: targetItem.wordKey,
          campaignSlug: activeCampaign?.slug ?? activeSlug,
        });
        setToast({
          id: Date.now(),
          tone: 'proposal',
          text: t('campaignHub.toastProposalLive'),
        });
      } else if (verdict === 'down') {
        void trackEngagementEvent('validate_word', {
          source: 'campaign_hub',
          verdict: 'down',
          wordKey: targetItem.wordKey,
          campaignSlug: activeCampaign?.slug ?? activeSlug,
        });
        setToast({
          id: Date.now(),
          tone: 'flagged',
          text: t('campaignHub.toastFlagged', { ref: refLabel, word: wordScript }),
        });
      } else if (verdict === 'unreadable') {
        void trackEngagementEvent('validate_word', {
          source: 'campaign_hub',
          verdict: 'unreadable',
          wordKey: targetItem.wordKey,
          campaignSlug: activeCampaign?.slug ?? activeSlug,
        });
        setSkippedKeys((prev) => ({ ...prev, [targetItem.wordKey]: true }));
        setToast({
          id: Date.now(),
          tone: 'flagged',
          text: t('campaignHub.toastUnreadable', { ref: refLabel, word: wordScript }),
        });
      } else if (res.promoted || isSecondWitnessOnProposal) {
        void trackEngagementEvent('validate_word', {
          source: 'campaign_hub',
          wordKey: targetItem.wordKey,
          campaignSlug: activeCampaign?.slug ?? activeSlug,
        });
        const partner =
          res.confirmedByNames?.find(
            (n) => n.toLowerCase() !== displayName.toLowerCase(),
          ) || proposerName;
        setToast({
          id: Date.now(),
          tone: 'confirmed',
          text: t('campaignHub.toastConfirmed2nd', { partner, ref: refLabel, word: wordScript }),
        });
      } else {
        void trackEngagementEvent('validate_word', {
          source: 'campaign_hub',
          wordKey: targetItem.wordKey,
          campaignSlug: activeCampaign?.slug ?? activeSlug,
        });
        setToast({
          id: Date.now(),
          tone: 'confirmed',
          text: t('campaignHub.toastWitness1st', { ref: refLabel, word: wordScript }),
        });
      }

      setIsProposingFix(false);
      setDraftBox(null);
      setPeekWordKey(null);
      setFocusedWordKey(null);
      setQueueCursor(0);
      await loadCampaignData(activeSlug, { silent: true, mode: queueMode });
      onCampaignUpdated?.();
    } catch (err) {
      setToast({
        id: Date.now(),
        tone: 'flagged',
        text: err instanceof Error ? err.message : t('campaignHub.errSaveVerify'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveCleanVerse = async (v: CampaignVerseGroup) => {
    const firstWord = v.words[0];
    const manuscriptId = firstWord?.manuscriptId;
    if (!manuscriptId) return;
    const verseKey = `${v.bookId}-${v.chapter}-${v.verse}-${manuscriptId}`;
    if (approvingVerseKey === verseKey) return;
    setApprovingVerseKey(verseKey);

    try {
      const res = await approveCleanVerse({
        bookId: v.bookId,
        chapter: v.chapter,
        verse: v.verse,
        manuscriptId,
        voterUid,
        contributorName: displayName,
        campaignSlug: activeCampaign?.slug ?? activeSlug,
      });

      if (res.contributor) {
        setMyProfile(res.contributor);
      }

      if (res.approvedCount > 0) {
        void trackEngagementEvent('approve_clean_verse', {
          source: 'campaign_hub',
          bookId: v.bookId,
          chapter: v.chapter,
          verse: v.verse,
          count: res.approvedCount,
        });
        setToast({
          id: Date.now(),
          tone: 'confirmed',
          text: res.promotedCount > 0
            ? t('campaignHub.toastApprovePromoted', { count: res.approvedCount, ref: v.ref, promoted: res.promotedCount })
            : t('campaignHub.toastApproveClean', { count: res.approvedCount, ref: v.ref }),
        });
      } else {
        setToast({
          id: Date.now(),
          tone: 'confirmed',
          text: t('campaignHub.toastAlreadyWitnessed', { ref: v.ref }),
        });
      }

      await loadCampaignData(activeSlug, { silent: true, mode: queueMode });
      onCampaignUpdated?.();
    } catch (err) {
      setToast({
        id: Date.now(),
        tone: 'flagged',
        text: err instanceof Error ? err.message : t('campaignHub.errApproveVerse'),
      });
    } finally {
      setApprovingVerseKey(null);
    }
  };

  const handleSkipItem = () => {
    if (!activeItem) return;
    if (focusedWordKey) {
      setFocusedWordKey(null);
      setQueueCursor(0);
      return;
    }
    setSkippedKeys((prev) => ({ ...prev, [activeItem.wordKey]: true }));
    setQueueCursor(0);
  };

  useEffect(() => {
    if (!isOpen || activeTab !== 'verify') return;
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize((prev) =>
          prev && Math.abs(prev.w - rect.width) < 2 && Math.abs(prev.h - rect.height) < 2
            ? prev
            : { w: rect.width, h: rect.height },
        );
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen, activeTab, activeItem?.wordKey]);

  const activeDisplayBox = useMemo<BoxPct | null>(() => {
    if (!activeItem) return null;
    return activeItem.displayBoxPct ?? activeItem.latestProposalBoxPct ?? activeItem.aiBoxPct;
  }, [activeItem]);

  const verseSiblingWords = useMemo<CampaignWordItem[]>(() => {
    if (!activeItem) return [];
    const verses = detail?.verses ?? [];
    const exactVerse = verses.find(
      (v) =>
        v.bookId === activeItem.bookId &&
        v.chapter === activeItem.chapter &&
        v.verse === activeItem.verse,
    );
    const rawWords = exactVerse?.words ?? [];
    const sameMsWords = rawWords.filter(
      (w) => !w.manuscriptId || w.manuscriptId === activeItem.manuscriptId,
    );
    const pool = sameMsWords.length > 0 ? sameMsWords : rawWords;
    const byKey = new Map<string, CampaignWordItem>();
    for (const w of pool) {
      byKey.set(w.wordKey, w);
    }
    byKey.set(activeItem.wordKey, activeItem);
    return Array.from(byKey.values()).sort((a, b) => a.wordIdx - b.wordIdx);
  }, [activeItem, detail?.verses]);

  const neighborOverlayWords = useMemo(() => {
    if (!activeItem || !showNeighborBoxes) return [];
    return verseSiblingWords.filter((w) => {
      if (w.wordKey === activeItem.wordKey) return false;
      if (w.imagePath !== activeItem.imagePath) return false;
      const box =
        w.displayBoxPct ??
        w.effectiveBoxPct ??
        w.latestProposalBoxPct ??
        w.validatedBoxPct ??
        w.aiBoxPct;
      return Boolean(box && box.w > 0 && box.h > 0);
    });
  }, [activeItem, showNeighborBoxes, verseSiblingWords]);

  const peekedWord = useMemo<CampaignWordItem | null>(() => {
    if (!peekWordKey || !activeItem || peekWordKey === activeItem.wordKey) return null;
    return verseSiblingWords.find((w) => w.wordKey === peekWordKey) ?? null;
  }, [activeItem, peekWordKey, verseSiblingWords]);

  const peekedBox = useMemo<BoxPct | null>(() => {
    if (!peekedWord) return null;
    return (
      peekedWord.displayBoxPct ??
      peekedWord.effectiveBoxPct ??
      peekedWord.latestProposalBoxPct ??
      peekedWord.validatedBoxPct ??
      peekedWord.aiBoxPct ??
      null
    );
  }, [peekedWord]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'verify') return;
    const container = isMobile ? mobileRibbonRef.current : desktopRibbonRef.current;
    if (!container || !activeItem?.wordKey) return;
    const targetEl = container.querySelector<HTMLElement>('[data-is-target="true"]');
    if (!targetEl) return;
    const cRect = container.getBoundingClientRect();
    const tRect = targetEl.getBoundingClientRect();
    if (cRect.width > 0 && tRect.width > 0) {
      const delta = tRect.left + tRect.width / 2 - (cRect.left + cRect.width / 2);
      container.scrollLeft += delta;
    }
  }, [activeItem?.wordKey, activeTab, isMobile, isOpen, verseSiblingWords.length]);

  const preferredAspect =
    isMobile && viewportSize && viewportSize.h > 0
      ? clamp(viewportSize.w / viewportSize.h, 0.72, 2.25)
      : 1.48;

  const cropCompareBox = useMemo<BoxPct | null>(() => {
    if (isProposingFix) return null;
    const boxes: Array<BoxPct | null | undefined> = [];
    if (compareAiBox && activeItem?.aiBoxPct) boxes.push(activeItem.aiBoxPct);
    if (peekedBox && peekedWord?.imagePath === activeItem?.imagePath) boxes.push(peekedBox);
    return boxes.length > 0 ? unionBoxes(boxes) : null;
  }, [
    activeItem?.aiBoxPct,
    activeItem?.imagePath,
    compareAiBox,
    isProposingFix,
    peekedBox,
    peekedWord?.imagePath,
  ]);

  const crop = useMemo(() => {
    if (!activeItem || !activeDisplayBox) return null;
    return computeCampaignCrop(
      activeItem,
      activeDisplayBox,
      cropCompareBox,
      folioViewMode,
      preferredAspect,
    );
  }, [activeDisplayBox, activeItem, cropCompareBox, folioViewMode, preferredAspect]);

  const aspectFrameStyle = useMemo<React.CSSProperties>(() => {
    if (!isMobile || !viewportSize || !crop || viewportSize.h <= 0) {
      return { inset: 0 };
    }
    const vpAspect = viewportSize.w / viewportSize.h;
    const targetAspect = crop.viewportAspect;
    if (Math.abs(vpAspect - targetAspect) / Math.max(0.1, targetAspect) < 0.025) {
      return { inset: 0 };
    }
    if (vpAspect > targetAspect) {
      const wPct = clamp((targetAspect / vpAspect) * 100, 15, 100);
      return {
        top: 0,
        bottom: 0,
        left: `${(100 - wPct) / 2}%`,
        width: `${wPct}%`,
      };
    }
    const hPct = clamp((vpAspect / targetAspect) * 100, 15, 100);
    return {
      left: 0,
      right: 0,
      top: `${(100 - hPct) / 2}%`,
      height: `${hPct}%`,
    };
  }, [crop, isMobile, viewportSize]);

  const previewGeometry = useMemo(() => {
    if (!activeItem) return null;
    const box = (isProposingFix && draftBox) || activeDisplayBox;
    if (!box) return null;
    return computeZoomPreviewCrop(
      box,
      activeItem.imageWidth,
      activeItem.imageHeight,
      isMobile ? 44 / 24 : 138 / 58,
    );
  }, [activeDisplayBox, activeItem, draftBox, isMobile, isProposingFix]);

  const wordInsights = useMemo<WordInsightBundle | null>(() => {
    if (!activeItem) return null;
    const raw = getWordInsights({
      originalWord: activeItem.origWord,
      ancientWord: activeItem.ancientWord,
      gloss: activeItem.gloss,
      manuscriptId: activeItem.manuscriptId,
      language: activeItem.language,
    });
    if (!raw || lang !== 'es' || !insightsEs) return raw;
    return {
      ...raw,
      scribalNotes: raw.scribalNotes.map((note) => {
        const esNote = insightsEs.wordInsights.scribalNotes[note.id];
        if (!esNote) return note;
        return {
          ...note,
          badge: esNote.badge || note.badge,
          title: esNote.title || note.title,
          body: esNote.body || note.body,
          highlightForms: esNote.highlightForms ?? note.highlightForms,
        };
      }),
      wordFamily: raw.wordFamily
        ? (() => {
            const esFam = insightsEs.wordInsights.wordFamilies[raw.wordFamily.id];
            if (!esFam) return raw.wordFamily;
            return {
              ...raw.wordFamily,
              title: esFam.title || raw.wordFamily.title,
              badge: esFam.badge || raw.wordFamily.badge,
              summary: esFam.summary || raw.wordFamily.summary,
              relatedWords: raw.wordFamily.relatedWords.map((rw) => {
                const esRw = esFam.relatedWords?.[rw.strongs];
                if (!esRw) return rw;
                return {
                  ...rw,
                  englishLabel: esRw.englishLabel || rw.englishLabel,
                  nuance: esRw.nuance || rw.nuance,
                };
              }),
            };
          })()
        : null,
    };
  }, [activeItem, lang, insightsEs]);

  const insightChipLabel = useMemo(
    () => buildInsightChipLabel(wordInsights, t),
    [wordInsights],
  );

  const diagnosticBadge = useMemo(
    () => (activeItem ? buildDiagnosticBadge(activeItem, t) : null),
    [activeItem],
  );

  const filteredVerses = useMemo(() => {
    const all = detail?.verses ?? [];
    if (verseFilter === 'needs-witness') {
      return all.filter((v) => v.proposedCount > 0 || v.flaggedCount > 0);
    }
    if (verseFilter === 'unverified') {
      return all.filter((v) => v.confirmedCount < v.totalCount);
    }
    return all;
  }, [detail, verseFilter]);

  const leaderboardRows = useMemo<CampaignLeaderboardEntry[]>(() => {
    if (leaderboardScope === 'campaign') {
      return detail?.leaderboard ?? [];
    }
    return detail?.globalLeaderboard ?? globalLeaderboardFallback;
  }, [detail, globalLeaderboardFallback, leaderboardScope]);

  const activityRows = useMemo<CampaignActivityItem[]>(() => {
    if (detail?.recentActivity && detail.recentActivity.length > 0) {
      return detail.recentActivity;
    }
    return globalActivity;
  }, [detail, globalActivity]);

  if (!isOpen) return null;

  const portalRoot = typeof document !== 'undefined' ? document.body : null;
  const activeBoxKind = activeItem ? resolveBoxVisualKind(activeItem, voterUid) : 'ai';
  const coverage = getCampaignCoverageMetrics(activeCampaign);
  const awaitingSecondCount = activeCampaign?.awaitingSecondWitnessCount ?? 0;
  const exceptionQueueCount =
    detail?.exceptionQueueCount ??
    activeCampaign?.exceptionQueueCount ??
    activeCampaign?.needsHumanWords ??
    (queueMode === 'exceptions' ? visibleQueue.length : coverage.needsHuman);
  const allQueueCount =
    detail?.allQueueCount ??
    activeCampaign?.allQueueCount ??
    Math.max(0, coverage.total - coverage.confirmed);

  const isForeignProposal = Boolean(
    activeItem &&
      activeItem.status === 'proposed' &&
      activeItem.proposedByUid !== voterUid,
  );
  const canCompareAi = Boolean(
    activeItem &&
      activeItem.status === 'proposed' &&
      activeItem.aiBoxPct &&
      activeDisplayBox &&
      (Math.abs(activeItem.aiBoxPct.x - activeDisplayBox.x) > 0.2 ||
        Math.abs(activeItem.aiBoxPct.y - activeDisplayBox.y) > 0.2),
  );

  const primaryNote = wordInsights?.scribalNotes[0] ?? null;
  const mobileStatus = activeItem
    ? buildCompactMobileStatus(
        activeItem,
        activeBoxKind,
        isForeignProposal,
        isProposingFix,
        diagnosticBadge,
        t,
      )
    : null;
  const isVerifyWorkspaceActive = Boolean(
    activeTab === 'verify' && detail && activeItem && crop && activeDisplayBox,
  );

  const renderCoverageSummaryCard = (compact = false) => (
    <section
      className={`ch-coverage-summary-card${compact ? ' is-compact' : ''}`}
      data-testid={compact ? 'ch-stewards-coverage-summary' : 'ch-coverage-summary'}
    >
      <div className="ch-coverage-summary-top">
        <div className="ch-coverage-summary-titles">
          <span className="ch-coverage-summary-name">
            {activeCampaign?.title || t('campaignHub.defaultTitle')}
          </span>
          {activeCampaign && (
            <span className="ch-season-tag">{getCampaignFocusPill(activeCampaign, t)}</span>
          )}
        </div>
        <span className="ch-hero-progress-label" data-testid="ch-hero-progress-label">
          {activeCampaign
            ? t('campaignHub.coverageSummary', { pct: coverage.pctAlignedOrConfirmed, confirmed: coverage.confirmed, total: coverage.total })
            : t('campaignHub.loadingProgress')}
        </span>
      </div>

      <div className="ch-progress-track">
        <div
          className="ch-progress-fill-confirmed"
          style={{ width: `${Math.min(100, coverage.confirmedPct)}%` }}
        />
        <div
          className="ch-progress-fill-neural"
          style={{
            width: `${Math.min(Math.max(0, 100 - coverage.confirmedPct), coverage.neuralPct)}%`,
          }}
        />
      </div>

      <div className="ch-hero-metrics-line">
        <div className="ch-hero-legend-row" data-testid="ch-coverage-legend">
          <span className="ch-legend-item">
            <span className="ch-legend-dot is-confirmed" aria-hidden="true" />
            <span>{coverage.confirmed} Human Confirmed</span>
          </span>
          <span className="ch-legend-item">
            <span className="ch-legend-dot is-neural" aria-hidden="true" />
            <span>{coverage.neuralAligned} Neural-Aligned (Kraken CTC)</span>
          </span>
          <span className="ch-legend-item">
            <span className="ch-legend-dot is-needs-eyes" aria-hidden="true" />
            <span>{coverage.needsHuman} Needs Human Eyes</span>
          </span>
        </div>

        <div className="ch-coverage-summary-actions">
          <button
            type="button"
            className="ch-awaiting-pill"
            data-testid="ch-awaiting-pill"
            onClick={() => {
              setFocusedWordKey(null);
              setQueueCursor(0);
              setQueueMode('exceptions');
              setActiveTab('verify');
            }}
          >
            <span className="ch-awaiting-dot" aria-hidden="true" />
            <span>
              {awaitingSecondCount === 1
                ? t('campaignHub.awaitingOne', { n: awaitingSecondCount })
                : t('campaignHub.awaitingMany', { n: awaitingSecondCount })}
            </span>
          </button>

          <span className="ch-contrib-stat">
            <Users size={12} aria-hidden="true" />
            <span>{t('campaignHub.stewardsCount', { n: activeCampaign?.contributorCount ?? 0 })}</span>
          </span>
        </div>
      </div>
    </section>
  );

  const renderModeToggle = (compact = false) => (
    <div
      className={`ch-verify-mode-bar${compact ? ' is-compact' : ''}`}
      data-testid="ch-verify-mode-bar"
    >
      {!compact && queueSwitching && (
        <span className="ch-verify-mode-status">{t('campaignHub.updating')}</span>
      )}
      <div className="ch-seg-toggle" role="group" aria-label={t('campaignHub.queueModeAria')}>
        <button
          type="button"
          className={`ch-seg-btn${queueMode === 'exceptions' ? ' is-active' : ''}`}
          data-testid="ch-mode-exceptions"
          onClick={() => {
            if (queueMode === 'exceptions') return;
            setFocusedWordKey(null);
            setQueueCursor(0);
            setSkippedKeys({});
            setQueueMode('exceptions');
          }}
        >
          {compact ? t('campaignHub.modeEyesCompact', { n: exceptionQueueCount }) : t('campaignHub.modeEyesFull', { n: exceptionQueueCount })}
        </button>
        <button
          type="button"
          className={`ch-seg-btn${queueMode === 'all' ? ' is-active' : ''}`}
          data-testid="ch-mode-all"
          onClick={() => {
            if (queueMode === 'all') return;
            setFocusedWordKey(null);
            setQueueCursor(0);
            setSkippedKeys({});
            setQueueMode('all');
          }}
        >
          {compact ? t('campaignHub.modeAllCompact', { n: allQueueCount }) : t('campaignHub.modeAllFull', { n: allQueueCount })}
        </button>
      </div>
    </div>
  );

  const openOrToggleFlagMenu = () => {
    if (flagMenuOpen) {
      setFlagMenuOpen(false);
      return;
    }
    const rect = flagBtnRef.current?.getBoundingClientRect();
    if (rect && typeof window !== 'undefined') {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const menuWidth = Math.min(310, vw - 16);
      const left = clamp(
        rect.left + rect.width / 2 - menuWidth / 2,
        8,
        Math.max(8, vw - menuWidth - 8),
      );
      const openAbove = rect.top >= 170;
      setFlagMenuStyle(
        openAbove
          ? {
              position: 'fixed',
              left: `${Math.round(left)}px`,
              bottom: `${Math.round(vh - rect.top + 8)}px`,
              width: `${Math.round(menuWidth)}px`,
              zIndex: 110,
            }
          : {
              position: 'fixed',
              left: `${Math.round(left)}px`,
              top: `${Math.round(rect.bottom + 8)}px`,
              width: `${Math.round(menuWidth)}px`,
              zIndex: 110,
            },
      );
    } else {
      setFlagMenuStyle(null);
    }
    setFlagMenuOpen(true);
  };

  const renderVerseRibbon = (compact: boolean) => {
    if (!activeItem || verseSiblingWords.length === 0) return null;
    const isHeb = isHebrewWord(activeItem);
    return (
      <div
        ref={compact ? mobileRibbonRef : desktopRibbonRef}
        className={`ch-verse-ribbon${compact ? ' is-mobile' : ' is-desktop'}`}
        data-testid="ch-verse-ribbon"
        dir={isHeb ? 'rtl' : 'ltr'}
        aria-label={t('campaignHub.wordSeqAria')}
      >
        {verseSiblingWords.map((w) => {
          const isTarget = w.wordKey === activeItem.wordKey;
          const isPeeked = peekWordKey === w.wordKey && !isTarget;
          const tone = resolveNeighborTone(w, voterUid);
          const script = formatManuscriptWordScript(
            w.ancientWord || w.origWord,
            w.manuscriptId,
            w.language,
          );
          return (
            <button
              key={w.wordKey}
              type="button"
              className={`ch-ribbon-pill is-${tone}${isTarget ? ' is-target' : ''}${
                isPeeked ? ' is-peeked' : ''
              }`}
              data-testid="ch-ribbon-word"
              data-is-target={isTarget ? 'true' : undefined}
              data-word-key={w.wordKey}
              aria-pressed={isTarget || isPeeked}
              title={w.gloss ? `${script} — ${w.gloss}` : script}
              onClick={() => {
                if (isTarget) {
                  setPeekWordKey(null);
                  return;
                }
                setPeekWordKey((prev) => (prev === w.wordKey ? null : w.wordKey));
              }}
            >
              <span className={`ch-ribbon-dot is-${tone}`} aria-hidden="true" />
              {isHeb ? (
                <bdi dir="rtl" lang="he" className="ch-ribbon-script is-hebrew">
                  {script}
                </bdi>
              ) : (
                <span className="ch-ribbon-script is-greek">{script}</span>
              )}
              {!compact && w.gloss && (
                <span className="ch-ribbon-gloss">{w.gloss}</span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  const renderManuscriptViewport = () => {
    if (!activeItem || !crop || !activeDisplayBox) return null;
    return (
      <div
        ref={viewportRef}
        className={`ch-manuscript-viewport${
          zoomState.zoom > 1.02 ? ' is-zoomed' : ''
        }${isProposingFix ? ' is-editing' : ''}`}
        data-testid="ch-manuscript-viewport"
        data-zoom-level={zoomState.zoom.toFixed(2)}
        data-validation-state={activeBoxKind}
        style={isMobile ? undefined : { aspectRatio: String(crop.viewportAspect) }}
        onPointerDown={handleViewportPointerDown}
      >
        <div
          className="ch-zoom-layer"
          style={{
            transform: `translate3d(${zoomState.panX}px, ${zoomState.panY}px, 0) scale(${zoomState.zoom})`,
          }}
        >
          <div className="ch-aspect-frame" style={aspectFrameStyle}>
            <div
              ref={stageRef}
              className="ch-pixel-stage"
              style={{
                width: `${(100 / crop.cropW) * 100}%`,
                height: `${(100 / crop.cropH) * 100}%`,
                left: `${(-crop.cropX / crop.cropW) * 100}%`,
                top: `${(-crop.cropY / crop.cropH) * 100}%`,
              }}
            >
              <img
                src={assetUrl(activeItem.imagePath)}
                alt={`${activeItem.manuscriptName} · ${localizeBookName(activeItem.bookId || activeItem.bookName, lang)} ${activeItem.chapter}:${activeItem.verse}`}
                className="ch-pixel-img"
                draggable={false}
              />

              {/* Surrounding verse words on the same folio/image (visible in both Verify and Fix Box modes) */}
              {neighborOverlayWords.map((nw) => {
                const nBox =
                  nw.displayBoxPct ??
                  nw.effectiveBoxPct ??
                  nw.latestProposalBoxPct ??
                  nw.validatedBoxPct ??
                  nw.aiBoxPct;
                if (!nBox) return null;
                const tone = resolveNeighborTone(nw, voterUid);
                const isPeeked = !isProposingFix && peekWordKey === nw.wordKey;
                const nScript = formatManuscriptWordScript(
                  nw.ancientWord || nw.origWord,
                  nw.manuscriptId,
                  nw.language,
                );
                const labelBelow = nBox.y < crop.cropY + 8;
                return (
                  <div
                    key={nw.wordKey}
                    className={`ch-neighbor-box is-${tone}${isPeeked ? ' is-peeked' : ''}${
                      isProposingFix ? ' is-in-edit' : ''
                    }`}
                    data-testid="ch-neighbor-box"
                    data-word-key={nw.wordKey}
                    data-neighbor-tone={tone}
                    style={{
                      left: `${nBox.x}%`,
                      top: `${nBox.y}%`,
                      width: `${nBox.w}%`,
                      height: `${nBox.h}%`,
                    }}
                    onClick={
                      isProposingFix
                        ? undefined
                        : (e) => {
                            e.stopPropagation();
                            if (suppressNextClickUntilRef.current > performance.now()) return;
                            setPeekWordKey((prev) =>
                              prev === nw.wordKey ? null : nw.wordKey,
                            );
                          }
                    }
                  >
                    {isPeeked && (
                      <span
                        className={`ch-neighbor-peek-label${labelBelow ? ' is-below' : ''}`}
                        data-testid="ch-neighbor-peek-label"
                      >
                        <span>{nScript}</span>
                        {nw.gloss && <span className="ch-neighbor-peek-gloss">· “{nw.gloss}”</span>}
                      </span>
                    )}
                  </div>
                );
              })}

              {!isProposingFix && (
                <>
                  {compareAiBox && activeItem.aiBoxPct && (
                    <div
                      className="ch-box-ai-compare"
                      data-testid="ch-ai-compare-box"
                      style={{
                        left: `${activeItem.aiBoxPct.x}%`,
                        top: `${activeItem.aiBoxPct.y}%`,
                        width: `${activeItem.aiBoxPct.w}%`,
                        height: `${activeItem.aiBoxPct.h}%`,
                      }}
                    >
                      <span className="ch-box-ai-compare-tag">{t('campaignHub.aiTag')}</span>
                    </div>
                  )}

                  <div
                    className={`ch-word-box ${getBoxClassName(activeBoxKind)}`}
                    data-testid="ch-active-word-box"
                    data-box-state={activeBoxKind}
                    style={{
                      left: `${activeDisplayBox.x}%`,
                      top: `${activeDisplayBox.y}%`,
                      width: `${activeDisplayBox.w}%`,
                      height: `${activeDisplayBox.h}%`,
                    }}
                  />
                </>
              )}

              {isProposingFix && draftBox && (
                <div
                  className="ch-edit-overlay"
                  data-testid="ch-edit-overlay"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (
                      boxDragRef.current ||
                      suppressNextClickUntilRef.current > performance.now()
                    ) {
                      return;
                    }
                    const rect = stageRef.current?.getBoundingClientRect();
                    if (!rect || !rect.width || !rect.height) return;
                    const fullX = ((e.clientX - rect.left) / rect.width) * 100;
                    const fullY = ((e.clientY - rect.top) / rect.height) * 100;
                    setDraftBox((prev) =>
                      prev
                        ? clampBoxPct(
                            {
                              x: fullX - prev.w / 2,
                              y: fullY - prev.h / 2,
                              w: prev.w,
                              h: prev.h,
                            },
                            0.35,
                          )
                        : prev,
                    );
                  }}
                >
                  <div
                    className="ch-edit-box"
                    data-testid="ch-edit-box"
                    style={{
                      left: `${draftBox.x}%`,
                      top: `${draftBox.y}%`,
                      width: `${draftBox.w}%`,
                      height: `${draftBox.h}%`,
                    }}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => {
                      if (
                        (e.target as HTMLElement | null)?.closest(
                          '.ch-edit-corner, .ch-edit-edge',
                        )
                      ) {
                        return;
                      }
                      startBoxDrag(e, 'move');
                    }}
                  >
                    <div
                      className="ch-edit-edge is-n"
                      data-testid="ch-edit-edge-n"
                      onPointerDown={(e) => startBoxDrag(e, 'n')}
                    />
                    <div
                      className="ch-edit-edge is-s"
                      data-testid="ch-edit-edge-s"
                      onPointerDown={(e) => startBoxDrag(e, 's')}
                    />
                    <div
                      className="ch-edit-edge is-e"
                      data-testid="ch-edit-edge-e"
                      onPointerDown={(e) => startBoxDrag(e, 'e')}
                    />
                    <div
                      className="ch-edit-edge is-w"
                      data-testid="ch-edit-edge-w"
                      onPointerDown={(e) => startBoxDrag(e, 'w')}
                    />
                    <div
                      className="ch-edit-corner is-nw"
                      data-testid="ch-edit-corner-nw"
                      onPointerDown={(e) => startBoxDrag(e, 'nw')}
                    />
                    <div
                      className="ch-edit-corner is-ne"
                      data-testid="ch-edit-corner-ne"
                      onPointerDown={(e) => startBoxDrag(e, 'ne')}
                    />
                    <div
                      className="ch-edit-corner is-sw"
                      data-testid="ch-edit-corner-sw"
                      onPointerDown={(e) => startBoxDrag(e, 'sw')}
                    />
                    <div
                      className="ch-edit-corner is-se"
                      data-testid="ch-edit-corner-se"
                      onPointerDown={(e) => startBoxDrag(e, 'se')}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Floating Zoom Controls (− | Reset | +) */}
        <div className="ch-zoom-hud">
          <div
            className="ch-zoom-controls"
            data-testid="ch-zoom-controls"
            role="group"
            aria-label={t('campaignHub.zoomControlsAria')}
          >
            <button
              type="button"
              className="ch-zoom-btn"
              data-testid="ch-zoom-out-btn"
              aria-label={t('campaignHub.zoomOut')}
              disabled={zoomState.zoom <= 1.02}
              onClick={(e) => {
                e.stopPropagation();
                const next = zoomState.zoom / 1.35;
                applyZoomAroundPoint(next <= 1.08 ? 1 : next);
              }}
            >
              −
            </button>
            <button
              type="button"
              className="ch-zoom-readout"
              data-testid="ch-zoom-reset-btn"
              onClick={(e) => {
                e.stopPropagation();
                if (zoomState.zoom <= 1.02) return;
                updateZoomState(DEFAULT_ZOOM);
              }}
            >
              {zoomState.zoom > 1.02 ? t('campaignHub.zoomReset', { z: zoomState.zoom.toFixed(1) }) : '1.0×'}
            </button>
            <button
              type="button"
              className="ch-zoom-btn"
              data-testid="ch-zoom-in-btn"
              aria-label={t('campaignHub.zoomIn')}
              disabled={zoomState.zoom >= 4.95}
              onClick={(e) => {
                e.stopPropagation();
                applyZoomAroundPoint(zoomState.zoom * 1.38);
              }}
            >
              +
            </button>
          </div>
        </div>

        <div className="ch-canvas-hud-right">
          <button
            type="button"
            className={`ch-neighbors-toggle${showNeighborBoxes ? ' is-active' : ''}`}
            data-testid="ch-neighbors-toggle"
            aria-pressed={showNeighborBoxes}
            onClick={(e) => {
              e.stopPropagation();
              setShowNeighborBoxes((prev) => {
                if (prev) setPeekWordKey(null);
                return !prev;
              });
            }}
          >
            <Eye size={11} aria-hidden="true" />
            <span>{t('campaignHub.words')}</span>
          </button>

          <button
            type="button"
            className="ch-folio-toggle"
            data-testid="ch-folio-mode-btn"
            onClick={(e) => {
              e.stopPropagation();
              setFolioViewMode((m) => (m === 'zoomed' ? 'full' : 'zoomed'));
            }}
          >
            {folioViewMode === 'zoomed' ? (
              <>
                <Maximize2 size={11} aria-hidden="true" />
                <span>{t('campaignHub.fullFolio')}</span>
              </>
            ) : (
              <>
                <ZoomIn size={11} aria-hidden="true" />
                <span>{t('campaignHub.focus')}</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  const renderActionDock = (compactLabels: boolean) => {
    if (!activeDisplayBox) return null;
    return (
      <div
        className={`ch-action-dock${compactLabels ? ' is-mobile-pinned' : ''}`}
        data-testid="ch-action-dock"
      >
        {isProposingFix ? (
          <>
            <button
              type="button"
              className="ch-dock-btn ch-dock-btn--proposal-save"
              data-testid="ch-save-proposal-btn"
              disabled={submitting}
              onClick={() => void handleVote('fix', draftBox)}
            >
              <Check size={14} aria-hidden="true" />
              <span>
                {submitting ? t('campaignHub.saving') : compactLabels ? t('campaignHub.saveFix') : t('campaignHub.saveProposal')}
              </span>
            </button>
            <button
              type="button"
              className="ch-dock-btn"
              data-testid="ch-reset-proposal-btn"
              disabled={submitting}
              onClick={() => {
                setDraftBox(clampBoxPct(activeDisplayBox, 0.35));
                updateZoomState(DEFAULT_ZOOM);
              }}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{t('campaignHub.reset')}</span>
            </button>
            <button
              type="button"
              className="ch-dock-btn ch-dock-btn--skip"
              data-testid="ch-cancel-proposal-btn"
              disabled={submitting}
              onClick={() => {
                setIsProposingFix(false);
                setDraftBox(null);
              }}
            >{
              t('campaignHub.cancel')
            }</button>
          </>
        ) : isForeignProposal ? (
          <>
            <button
              type="button"
              className="ch-dock-btn ch-dock-btn--primary"
              data-testid="ch-confirm-proposal-btn"
              disabled={submitting}
              onClick={() => void handleVote('yes')}
            >
              <Check size={14} aria-hidden="true" />
              <span>{compactLabels ? t('campaignHub.confirm2nd') : t('campaignHub.confirm2ndWitness')}</span>
            </button>
            <button
              ref={flagBtnRef}
              type="button"
              className={`ch-dock-btn ch-dock-btn--flag${flagMenuOpen ? ' is-open' : ''}`}
              data-testid="ch-flag-btn"
              disabled={submitting}
              aria-label={t('campaignHub.flagAria')}
              aria-expanded={flagMenuOpen}
              aria-haspopup="menu"
              onClick={openOrToggleFlagMenu}
            >
              <ThumbsDown size={13} aria-hidden="true" />
              <span>{t('campaignHub.flag')}</span>
            </button>
            <button
              type="button"
              className="ch-dock-btn ch-dock-btn--fix"
              data-testid="ch-adjust-proposal-btn"
              disabled={submitting}
              onClick={() => {
                const openFixEditor = () => {
                  setFlagMenuOpen(false);
                  setPeekWordKey(null);
                  setDraftBox(clampBoxPct(activeDisplayBox, 0.35));
                  setIsProposingFix(true);
                };
                if (onBeforeFirstFix) {
                  onBeforeFirstFix(openFixEditor);
                } else {
                  openFixEditor();
                }
              }}
            >
              <Pencil size={13} aria-hidden="true" />
              <span>{compactLabels ? t('campaignHub.adjust') : t('campaignHub.adjustProposal')}</span>
            </button>
            <button
              type="button"
              className="ch-dock-btn ch-dock-btn--skip"
              data-testid="ch-skip-btn"
              disabled={submitting}
              onClick={handleSkipItem}
            >{
              t('campaignHub.skip')
            }</button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="ch-dock-btn ch-dock-btn--primary"
              data-testid="ch-accurate-btn"
              disabled={submitting}
              onClick={() => void handleVote('yes')}
            >
              <Check size={14} aria-hidden="true" />
              <span>{compactLabels ? t('campaignHub.accurate') : t('campaignHub.boxAccurate')}</span>
            </button>
            <button
              ref={flagBtnRef}
              type="button"
              className={`ch-dock-btn ch-dock-btn--flag${flagMenuOpen ? ' is-open' : ''}`}
              data-testid="ch-flag-btn"
              disabled={submitting}
              aria-label={t('campaignHub.flagAria')}
              aria-expanded={flagMenuOpen}
              aria-haspopup="menu"
              onClick={openOrToggleFlagMenu}
            >
              <ThumbsDown size={13} aria-hidden="true" />
              <span>{t('campaignHub.flag')}</span>
            </button>
            <button
              type="button"
              className="ch-dock-btn ch-dock-btn--fix"
              data-testid="ch-propose-fix-btn"
              disabled={submitting}
              onClick={() => {
                const openFixEditor = () => {
                  setFlagMenuOpen(false);
                  setPeekWordKey(null);
                  setDraftBox(clampBoxPct(activeDisplayBox, 0.35));
                  setIsProposingFix(true);
                };
                if (onBeforeFirstFix) {
                  onBeforeFirstFix(openFixEditor);
                } else {
                  openFixEditor();
                }
              }}
            >
              <Pencil size={13} aria-hidden="true" />
              <span>{compactLabels ? t('campaignHub.fix') : t('campaignHub.proposeFix')}</span>
            </button>
            <button
              type="button"
              className="ch-dock-btn ch-dock-btn--skip"
              data-testid="ch-skip-btn"
              disabled={submitting}
              onClick={handleSkipItem}
            >
              Skip
            </button>
          </>
        )}
      </div>
    );
  };

  return (
    <section
      className={`ch-shell${isVerifyWorkspaceActive ? ' is-verify-active' : ''}`}
      data-testid="campaign-hub"
      aria-label={t('campaignHub.hubAria')}
    >
      {/* 1. Slim Unified Campaign Header + 3px Bottom 3-Layer Hairline Progress */}
      <header className="ch-header" data-testid="ch-header">
        <div className="ch-header-inner">
          <div className="ch-header-left">
            <button
              type="button"
              className="ch-header-btn ch-back-btn"
              data-testid="ch-back-btn"
              onClick={onClose}
              aria-label={t('campaignHub.backToBible')}
            >
              <ChevronLeft size={15} aria-hidden="true" />
              <span className="ch-back-label">{t('campaignHub.bible')}</span>
            </button>

            <button
              type="button"
              className="ch-header-btn ch-campaign-pill"
              data-testid="ch-campaign-switcher-btn"
              onClick={() => setSwitcherOpen(true)}
              aria-label={t('campaignHub.switchCampaign')}
            >
              <span className="ch-campaign-pill-label">
                {activeCampaign?.title || t('campaignHub.defaultTitle')}
              </span>
              {activeCampaign && (
                <span className="ch-campaign-pill-pct">
                  · {Math.round(coverage.pctAlignedOrConfirmed)}%
                </span>
              )}
              <ChevronDown size={13} aria-hidden="true" />
            </button>

            {activeCampaign && (
              <span className="ch-season-tag ch-desktop-only">
                {getCampaignFocusPill(activeCampaign, t)}
              </span>
            )}
          </div>

          <div className="ch-header-right">
            {awaitingSecondCount > 0 && (
              <button
                type="button"
                className="ch-awaiting-pill ch-desktop-only"
                onClick={() => {
                  setFocusedWordKey(null);
                  setQueueCursor(0);
                  setQueueMode('exceptions');
                  setActiveTab('verify');
                }}
              >
                <span className="ch-awaiting-dot" aria-hidden="true" />
                <span>{t('campaignHub.awaitingShort', { n: awaitingSecondCount })}</span>
              </button>
            )}

            <span className="ch-contrib-stat ch-desktop-only">
              <Users size={12} aria-hidden="true" />
              <span>{activeCampaign?.contributorCount ?? 0} stewards</span>
            </span>

            <button
              type="button"
              className="ch-header-btn ch-identity-pill"
              data-testid="ch-identity-btn"
              onClick={() => {
                setIdentityDraft(getStoredContributorName() ?? '');
                setIdentityError(null);
                setIdentityOpen(true);
              }}
              aria-label={t('campaignHub.editNameAria')}
            >
              <span className="ch-identity-pill-name">{displayName}</span>
              <Pencil size={11} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          className="ch-header-progress-track"
          data-testid="ch-hero-progress-track"
          role="progressbar"
          aria-valuenow={Math.round(coverage.pctAlignedOrConfirmed)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t('campaignHub.coverageAria')}
        >
          <div
            className="ch-progress-fill-confirmed"
            style={{ width: `${Math.min(100, coverage.confirmedPct)}%` }}
          />
          <div
            className="ch-progress-fill-neural"
            style={{
              width: `${Math.min(Math.max(0, 100 - coverage.confirmedPct), coverage.neuralPct)}%`,
            }}
          />
        </div>
      </header>

      {/* 2. Compact Single-Row Tabs Strip */}
      <div className="ch-tabs-strip">
        <div className="ch-tabs-inner">
          <nav className="ch-tabs" data-testid="ch-tabs" aria-label={t('campaignHub.viewsAria')}>
            <button
              type="button"
              className={`ch-tab-btn${activeTab === 'verify' ? ' is-active' : ''}`}
              data-testid="ch-tab-verify"
              onClick={() => setActiveTab('verify')}
            >
              <span>{t('campaignHub.tabVerify')}</span>
              {(queueMode === 'exceptions' ? exceptionQueueCount : allQueueCount) > 0 && (
                <span className="ch-tab-count">
                  {queueMode === 'exceptions' ? exceptionQueueCount : allQueueCount}
                </span>
              )}
            </button>

            <button
              type="button"
              className={`ch-tab-btn${activeTab === 'verses' ? ' is-active' : ''}`}
              data-testid="ch-tab-verses"
              onClick={() => setActiveTab('verses')}
            >
              <span>{t('campaignHub.tabVerses')}</span>
              {detail?.verses && <span className="ch-tab-count">{detail.verses.length}</span>}
            </button>

            <button
              type="button"
              className={`ch-tab-btn${activeTab === 'stewards' ? ' is-active' : ''}`}
              data-testid="ch-tab-stewards"
              onClick={() => setActiveTab('stewards')}
            >
              <span>{t('campaignHub.tabStewards')}</span>
            </button>

            <button
              type="button"
              className={`ch-tab-btn${activeTab === 'improvements' ? ' is-active' : ''}`}
              data-testid="ch-tab-improvements"
              onClick={() => setActiveTab('improvements')}
            >
              <span>{t('campaignHub.tabImprovements')}</span>
            </button>
          </nav>

          {!isMobile && activeTab === 'verify' && detail && renderModeToggle(false)}
        </div>
      </div>

      {/* Main Content */}
      <main className={`ch-main${isVerifyWorkspaceActive ? ' is-verify-active' : ''}`}>
        {toast && (
          <div
            className={`ch-toast${
              toast.tone === 'proposal'
                ? ' is-proposal'
                : toast.tone === 'flagged'
                  ? ' is-flagged'
                  : ''
            }${isMobile && isVerifyWorkspaceActive ? ' is-floating' : ''}`}
            role="status"
            data-testid="ch-toast"
          >
            <div className="ch-toast-body">
              <span>{toast.text}</span>
              {!hasCustomName && (
                <button
                  type="button"
                  className="ch-toast-name-link"
                  data-testid="ch-toast-set-name-btn"
                  onClick={() => {
                    setIdentityDraft('');
                    setIdentityError(null);
                    setIdentityOpen(true);
                  }}
                >
                  {t('campaignHub.savedAsSetName', { name: displayName })}
                </button>
              )}
            </div>
            <button
              type="button"
              className="ch-toast-close"
              onClick={() => setToast(null)}
              aria-label={t('campaignHub.dismiss')}
            >
              <X size={14} />
            </button>
          </div>
        )}

        {activeTab !== 'improvements' && loading && !detail ? (
          <div className="ch-empty-queue-card">
            <h2 className="ch-empty-queue-title">{t('campaignHub.opening')}</h2>
            <p className="ch-empty-queue-body">
              {t('campaignHub.loadingBody')}
            </p>
          </div>
        ) : activeTab !== 'improvements' && loadError && !detail ? (
          <div className="ch-empty-queue-card">
            <h2 className="ch-empty-queue-title">{t('campaignHub.connPaused')}</h2>
            <p className="ch-empty-queue-body">{loadError}</p>
            <button
              type="button"
              className="ch-dock-btn ch-dock-btn--fix"
              onClick={() => void loadCampaignData(activeSlug, { mode: queueMode })}
            >{
              t('campaignHub.retry')
            }</button>
          </div>
        ) : null}

        {/* ================= TAB 1: VERIFY ================= */}
        {activeTab === 'verify' && detail && (
          <>
            {!activeItem || !crop || !activeDisplayBox ? (
              <div className="ch-empty-queue-card" data-testid="ch-empty-queue">
                <h2 className="ch-empty-queue-title">
                  {queueMode === 'exceptions'
                    ? t('campaignHub.allExceptions')
                    : t('campaignHub.allQueued')}
                </h2>
                <p className="ch-empty-queue-body">
                  {queueMode === 'exceptions'
                    ? t('campaignHub.emptyExceptionsBody', { name: displayName, campaign: activeCampaign?.title ?? "" })
                    : t('campaignHub.emptyAllBody', { name: displayName, campaign: activeCampaign?.title ?? "" })}
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                  {queueMode === 'exceptions' && allQueueCount > 0 && (
                    <button
                      type="button"
                      className="ch-dock-btn ch-dock-btn--primary"
                      onClick={() => {
                        setFocusedWordKey(null);
                        setQueueCursor(0);
                        setQueueMode('all');
                      }}
                    >
                      {t('campaignHub.reviewAllWords', { n: allQueueCount })}
                    </button>
                  )}
                  <button
                    type="button"
                    className="ch-dock-btn ch-dock-btn--fix"
                    onClick={() => setActiveTab('verses')}
                  >{
                    t('campaignHub.browseVerses')
                  }</button>
                  <button
                    type="button"
                    className="ch-dock-btn"
                    onClick={() => setSwitcherOpen(true)}
                  >{
                    t('campaignHub.switchCampaignBtn')
                  }</button>
                </div>
              </div>
            ) : isMobile ? (
              /* ---- NORMAL-MOBILE ZERO-SCROLL VERIFY WORKSPACE (ZONES A–D) ---- */
              <div className="ch-verify-mobile-viewport" data-testid="ch-verify-mobile">
                {/* Zone A: Single-line Status Pill + Compact Mode Toggle */}
                <div className="ch-verify-zone-a">
                  <div className="ch-zone-a-left">
                    {mobileStatus && (
                      <span
                        className={`ch-zone-a-pill is-${mobileStatus.tone}`}
                        data-testid="ch-context-banner"
                        title={mobileStatus.label}
                      >
                        {mobileStatus.label}
                      </span>
                    )}
                    {canCompareAi && !isProposingFix && (
                      <button
                        type="button"
                        className={`ch-compare-btn is-compact${compareAiBox ? ' is-active' : ''}`}
                        data-testid="ch-compare-ai-btn"
                        onClick={() => setCompareAiBox((prev) => !prev)}
                      >
                        <Eye size={11} aria-hidden="true" />
                        <span>{t('campaignHub.aiTag')}</span>
                      </button>
                    )}
                  </div>
                  {renderModeToggle(true)}
                </div>

                {/* Zone B: Flexible Manuscript Canvas */}
                {renderManuscriptViewport()}

                {/* Zone C: Compact Ref + Target/Peek/Edit Row + Interactive Verse Word-Ribbon (<= 92px) */}
                <div className="ch-verse-card is-mobile-compact" data-testid="ch-verse-header">
                  {/* Row 1: Ref + Insight + Verse button */}
                  <div className="ch-mobile-ref-line">
                    <span className="ch-verse-ref" data-testid="ch-verse-ref">
                      {localizeBookName(activeItem.bookId || activeItem.bookName, lang)} {activeItem.chapter}:{activeItem.verse} ·{' '}
                      {activeItem.manuscriptName}
                    </span>
                    <div className="ch-mobile-ref-actions">
                      {wordInsights && (
                        <button
                          type="button"
                          className="ch-insight-chip is-compact"
                          data-testid="ch-insight-chip"
                          onClick={() => setInsightOpen(true)}
                        >
                          <Sparkles size={10} aria-hidden="true" />
                          <span>{t('campaignHub.insight')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="ch-mobile-verse-btn"
                        data-testid="ch-mobile-verse-trigger"
                        onClick={() => setInsightOpen(true)}
                        aria-label={t('campaignHub.openInsightAria')}
                      >
                        <span>{t('campaignHub.verse')}</span>
                        <span className="ch-mobile-verse-more" aria-hidden="true">
                          ›
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Row 2: Fix Mode Hint+Escape OR Peeked Neighbor OR Target Word+Mini Preview */}
                  {isProposingFix ? (
                    <div className="ch-mobile-edit-row">
                      <span className="ch-mobile-edit-hint">
                        {t('campaignHub.dragBoxHandles')}{' '}
                        {formatManuscriptWordScript(
                          activeItem.ancientWord || activeItem.origWord,
                          activeItem.manuscriptId,
                          activeItem.language,
                        )}
                      </span>
                      <button
                        type="button"
                        className="ch-edit-unreadable-btn"
                        data-testid="ch-edit-unreadable-btn"
                        disabled={submitting}
                        onClick={() => void handleVote('unreadable')}
                      >{
                        t('campaignHub.tooHardBtn')
                      }</button>
                    </div>
                  ) : peekedWord ? (
                    <div className="ch-mobile-peek-row" data-testid="ch-peek-bar">
                      <div className="ch-peek-info">
                        {isHebrewWord(peekedWord) ? (
                          <bdi dir="rtl" lang="he" className="ch-peek-script is-hebrew">
                            {peekedWord.ancientWord || peekedWord.origWord}
                          </bdi>
                        ) : (
                          <span className="ch-peek-script is-greek">
                            {formatManuscriptWordScript(
                              peekedWord.ancientWord || peekedWord.origWord,
                              peekedWord.manuscriptId,
                              peekedWord.language,
                            )}
                          </span>
                        )}
                        {peekedWord.gloss && (
                          <span className="ch-peek-gloss">“{peekedWord.gloss}”</span>
                        )}
                        <span
                          className={`ch-peek-status is-${resolveNeighborTone(peekedWord, voterUid)}`}
                        >
                          {getNeighborStatusLabel(peekedWord, voterUid, t)}
                        </span>
                      </div>
                      <div className="ch-peek-actions">
                        <button
                          type="button"
                          className="ch-peek-btn"
                          data-testid="ch-peek-back-btn"
                          onClick={() => setPeekWordKey(null)}
                        >
                          ← Target
                        </button>
                        <button
                          type="button"
                          className="ch-peek-btn is-primary"
                          data-testid="ch-peek-verify-btn"
                          onClick={() => {
                            setFocusedWordKey(peekedWord.wordKey);
                            setPeekWordKey(null);
                          }}
                        >{
                          t('campaignHub.verifyThis')
                        }</button>
                      </div>
                    </div>
                  ) : (
                    <div className="ch-mobile-word-row">
                      <div className="ch-target-script-group is-mobile">
                        {isHebrewWord(activeItem) ? (
                          <bdi dir="rtl" lang="he" className="ch-target-script is-hebrew">
                            {activeItem.ancientWord || activeItem.origWord}
                          </bdi>
                        ) : (
                          <span className="ch-target-script is-greek">
                            {formatManuscriptWordScript(
                              activeItem.ancientWord || activeItem.origWord,
                              activeItem.manuscriptId,
                              activeItem.language,
                            )}
                          </span>
                        )}
                        {activeItem.translit && (
                          <span className="ch-target-translit">{activeItem.translit}</span>
                        )}
                        {activeItem.gloss && (
                          <span className="ch-target-gloss">“{activeItem.gloss}”</span>
                        )}
                      </div>

                      {previewGeometry && (
                        <button
                          type="button"
                          className="ch-mobile-preview-btn"
                          onClick={() => setInsightOpen(true)}
                          aria-label={t('campaignHub.openPreviewAria')}
                        >
                          <div className="ch-preview-frame is-mini-ribbon" aria-hidden="true">
                            <div
                              className="ch-preview-stage"
                              style={{
                                width: `${(100 / previewGeometry.cropW) * 100}%`,
                                height: `${(100 / previewGeometry.cropH) * 100}%`,
                                left: `${(-previewGeometry.cropX / previewGeometry.cropW) * 100}%`,
                                top: `${(-previewGeometry.cropY / previewGeometry.cropH) * 100}%`,
                              }}
                            >
                              <img
                                src={assetUrl(activeItem.imagePath)}
                                alt=""
                                className="ch-pixel-img"
                                draggable={false}
                              />
                            </div>
                            <div
                              className="ch-preview-box-guide"
                              style={{
                                left: `${previewGeometry.guideLeftPct}%`,
                                top: `${previewGeometry.guideTopPct}%`,
                                width: `${previewGeometry.guideWidthPct}%`,
                                height: `${previewGeometry.guideHeightPct}%`,
                              }}
                            />
                          </div>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Row 3: Interactive Single-Row Verse Word-Ribbon */}
                  {renderVerseRibbon(true)}
                </div>

                {/* Zone D: Pinned Bottom Action Dock */}
                {renderActionDock(true)}
              </div>
            ) : (
              /* ---- DESKTOP 2-COLUMN WORKSPACE (>= 768px / >= 1024px) ---- */
              <div className="ch-verify-grid">
                {/* Left Column: Context Banner + Large Interactive Manuscript Scan */}
                <div className="ch-verify-canvas-col">
                  <div
                    className={`ch-context-banner is-${
                      activeBoxKind === 'confirmed'
                        ? 'confirmed'
                        : activeItem.status === 'proposed'
                          ? 'proposed'
                          : activeBoxKind === 'flagged'
                            ? 'flagged'
                            : activeItem.status === 'pending_consensus'
                              ? 'pending_consensus'
                              : 'ai'
                    }`}
                    data-testid="ch-context-banner"
                  >
                    <span className="ch-context-banner-text">
                      {activeBoxKind === 'confirmed' ? (
                        <>
                          {t('campaignHub.confirmedBy', { names: activeItem.confirmedByNames?.length ? activeItem.confirmedByNames.join(' & ') : t('campaignHub.consensus') })}
                        </>
                      ) : isForeignProposal ? (
                        <>
                          {t('campaignHub.proposedByBanner', { name: activeItem.proposedByName || t('campaignHub.fellowSteward') })}
                        </>
                      ) : activeItem.status === 'proposed' ? (
                        <>{t('campaignHub.bProposalLive')}</>
                      ) : activeItem.status === 'pending_consensus' && activeItem.yesVotes >= 1 ? (
                        <>{t('campaignHub.bOneWitness')}</>
                      ) : activeItem.exceptionReason === 'illegible_scroll' ? (
                        <>{t('campaignHub.bHard')}</>
                      ) : activeBoxKind === 'flagged' ? (
                        <>{t('campaignHub.bFlagged')}</>
                      ) : activeItem.moeTier === 'dss_cv_ocr' ? (
                        <>{t('campaignHub.bDss')}</>
                      ) : activeItem.moeTier === 'tier1_consensus' ? (
                        <>{t('campaignHub.bKraken')}</>
                      ) : (
                        <>{t('campaignHub.bNeeds')}</>
                      )}
                    </span>

                    {canCompareAi && !isProposingFix && (
                      <button
                        type="button"
                        className={`ch-compare-btn${compareAiBox ? ' is-active' : ''}`}
                        data-testid="ch-compare-ai-btn"
                        onClick={() => setCompareAiBox((prev) => !prev)}
                      >
                        <Eye size={12} aria-hidden="true" />
                        <span>{compareAiBox ? t('campaignHub.hideAi') : t('campaignHub.compareAi')}</span>
                      </button>
                    )}
                  </div>

                  {renderManuscriptViewport()}
                </div>

                {/* Right Column: Verse, Target Word, Verse Word-Ribbon, Diagnostic Pill, 2.2× Preview, 0-Shift Action Dock & Inline Insights */}
                <div className="ch-verify-info-col">
                  <div className="ch-verse-card" data-testid="ch-verse-header">
                    <div className="ch-verse-meta-row">
                      <span className="ch-verse-ref" data-testid="ch-verse-ref">
                        {localizeBookName(activeItem.bookId || activeItem.bookName, lang)} {activeItem.chapter}:{activeItem.verse} ·{' '}
                        {activeItem.manuscriptName}
                      </span>
                      <span className="ch-verse-folio">
                        {activeItem.folio}
                        {activeItem.dateDisplay ? ` · ${activeItem.dateDisplay}` : ''}
                      </span>
                    </div>

                    <p className="ch-english-verse">
                      {renderHighlightedEnglishVerse(
                        activeItem.fullVerseEn,
                        activeItem.englishPhrase,
                        activeItem.gloss,
                      )}
                    </p>

                    {diagnosticBadge && (
                      <div className="ch-diagnostic-row">
                        <span
                          className={`ch-exception-badge is-${diagnosticBadge.tone}`}
                          data-testid="ch-exception-badge"
                        >
                          {diagnosticBadge.label}
                        </span>
                      </div>
                    )}

                    <div className="ch-target-row">
                      <div className="ch-target-script-group">
                        {isHebrewWord(activeItem) ? (
                          <bdi dir="rtl" lang="he" className="ch-target-script is-hebrew">
                            {activeItem.ancientWord || activeItem.origWord}
                          </bdi>
                        ) : (
                          <span className="ch-target-script is-greek">
                            {formatManuscriptWordScript(
                              activeItem.ancientWord || activeItem.origWord,
                              activeItem.manuscriptId,
                              activeItem.language,
                            )}
                          </span>
                        )}
                        {activeItem.translit && (
                          <span className="ch-target-translit">{activeItem.translit}</span>
                        )}
                        {activeItem.gloss && (
                          <span className="ch-target-gloss">“{activeItem.gloss}”</span>
                        )}
                      </div>

                      {wordInsights && insightChipLabel && (
                        <button
                          type="button"
                          className="ch-insight-chip"
                          data-testid="ch-insight-chip"
                          onClick={() => setInsightOpen(true)}
                        >
                          <Sparkles size={11} aria-hidden="true" />
                          <span>{insightChipLabel}</span>
                        </button>
                      )}
                    </div>

                    {verseSiblingWords.length > 0 && (
                      <div className="ch-desktop-ribbon-section">
                        <div className="ch-ribbon-head">
                          {peekedWord ? (
                            <div className="ch-desktop-peek-bar" data-testid="ch-peek-bar">
                              <div className="ch-peek-info">
                                {isHebrewWord(peekedWord) ? (
                                  <bdi dir="rtl" lang="he" className="ch-peek-script is-hebrew">
                                    {peekedWord.ancientWord || peekedWord.origWord}
                                  </bdi>
                                ) : (
                                  <span className="ch-peek-script is-greek">
                                    {formatManuscriptWordScript(
                                      peekedWord.ancientWord || peekedWord.origWord,
                                      peekedWord.manuscriptId,
                                      peekedWord.language,
                                    )}
                                  </span>
                                )}
                                {peekedWord.gloss && (
                                  <span className="ch-peek-gloss">“{peekedWord.gloss}”</span>
                                )}
                                <span
                                  className={`ch-peek-status is-${resolveNeighborTone(
                                    peekedWord,
                                    voterUid,
                                  )}`}
                                >
                                  {getNeighborStatusLabel(peekedWord, voterUid, t)}
                                </span>
                              </div>
                              <div className="ch-peek-actions">
                                <button
                                  type="button"
                                  className="ch-peek-btn"
                                  data-testid="ch-peek-back-btn"
                                  onClick={() => setPeekWordKey(null)}
                                >
                                  ← Target
                                </button>
                                <button
                                  type="button"
                                  className="ch-peek-btn is-primary"
                                  data-testid="ch-peek-verify-btn"
                                  onClick={() => {
                                    setFocusedWordKey(peekedWord.wordKey);
                                    setPeekWordKey(null);
                                  }}
                                >{
                                  t('campaignHub.verifyThis')
                                }</button>
                              </div>
                            </div>
                          ) : (
                            <span className="ch-ribbon-kicker">
                              {t('campaignHub.verseWordsKicker', { n: verseSiblingWords.length })}
                            </span>
                          )}
                        </div>
                        {renderVerseRibbon(false)}
                      </div>
                    )}
                  </div>

                  {/* Live 2.2x Zoomed Word Preview */}
                  {previewGeometry && (
                    <div className="ch-preview-strip" data-testid="ch-zoom-preview">
                      <div className="ch-preview-frame" aria-hidden="true">
                        <div
                          className="ch-preview-stage"
                          style={{
                            width: `${(100 / previewGeometry.cropW) * 100}%`,
                            height: `${(100 / previewGeometry.cropH) * 100}%`,
                            left: `${(-previewGeometry.cropX / previewGeometry.cropW) * 100}%`,
                            top: `${(-previewGeometry.cropY / previewGeometry.cropH) * 100}%`,
                          }}
                        >
                          <img
                            src={assetUrl(activeItem.imagePath)}
                            alt=""
                            className="ch-pixel-img"
                            draggable={false}
                          />
                        </div>
                        <div
                          className="ch-preview-box-guide"
                          style={{
                            left: `${previewGeometry.guideLeftPct}%`,
                            top: `${previewGeometry.guideTopPct}%`,
                            width: `${previewGeometry.guideWidthPct}%`,
                            height: `${previewGeometry.guideHeightPct}%`,
                          }}
                        />
                      </div>
                      <div className="ch-preview-meta">
                        <div className="ch-preview-meta-head">
                          <span className="ch-preview-kicker">{t('campaignHub.preview')}</span>
                          {isProposingFix && (
                            <button
                              type="button"
                              className="ch-edit-unreadable-btn"
                              data-testid="ch-edit-unreadable-btn"
                              disabled={submitting}
                              onClick={() => void handleVote('unreadable')}
                            >{
                              t('campaignHub.tooHardBtn')
                            }</button>
                          )}
                        </div>
                        <span className="ch-preview-caption">
                          {isProposingFix
                            ? t('campaignHub.dragHint')
                            : isForeignProposal
                              ? t('campaignHub.previewForeignBox', { name: activeItem.proposedByName || t('campaignHub.proposedWord') })
                              : t('campaignHub.zoomHint')}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Dignified Action Dock (0.0px layout shift) */}
                  {renderActionDock(false)}

                  {/* Inline Word & Scribal Insight Card with Concordance Search Chips */}
                  {wordInsights && (primaryNote || wordInsights.wordFamily) && (
                    <div className="ch-inline-insight-card" data-testid="ch-inline-insight-card">
                      {primaryNote && (
                        <>
                          <div className="ch-inline-insight-head">
                            <span className="ch-insight-note-badge">{primaryNote.badge}</span>
                            {wordInsights.scribalNotes.length > 1 && (
                              <button
                                type="button"
                                className="ch-inline-insight-more"
                                onClick={() => setInsightOpen(true)}
                              >
                                {t('campaignHub.allNotes', { n: wordInsights.scribalNotes.length })}
                              </button>
                            )}
                          </div>
                          <h3 className="ch-insight-note-title">{primaryNote.title}</h3>
                          <p className="ch-insight-note-body">{primaryNote.body}</p>
                        </>
                      )}

                      {wordInsights.wordFamily && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <span className="ch-insight-note-badge">
                            {wordInsights.wordFamily.badge} · {wordInsights.wordFamily.title}
                          </span>
                          <div className="ch-related-chips">
                            {wordInsights.wordFamily.relatedWords.slice(0, 6).map((rw) => (
                              <button
                                key={rw.strongs}
                                type="button"
                                className="ch-related-chip"
                                data-testid="ch-related-word-chip"
                                onClick={() => {
                                  onExploreConcordance?.({
                                    strongs: rw.strongs,
                                    originalWord: rw.lemma,
                                    transliteration: rw.translit,
                                    gloss: rw.englishLabel,
                                    sourceVerseRef: `${localizeBookName(activeItem.bookId || activeItem.bookName, lang)} ${activeItem.chapter}:${activeItem.verse}`,
                                  });
                                }}
                              >
                                <strong>{rw.lemma}</strong>
                                <span>{rw.translit}</span>
                                <span style={{ opacity: 0.72 }}>· {rw.englishLabel}</span>
                                {onExploreConcordance && <Search size={11} aria-hidden="true" />}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* ================= TAB 2: VERSES ================= */}
        {activeTab === 'verses' && detail && (
          <div className="ch-verses-wrap" data-testid="ch-verses-board">
            {renderCoverageSummaryCard(false)}

            <div className="ch-filter-row" role="group" aria-label={t('campaignHub.filterAria')}>
              <button
                type="button"
                className={`ch-filter-pill${verseFilter === 'all' ? ' is-active' : ''}`}
                onClick={() => setVerseFilter('all')}
              >
                {t('campaignHub.allVersesFilter', { n: detail.verses.length })}
              </button>
              <button
                type="button"
                className={`ch-filter-pill${verseFilter === 'needs-witness' ? ' is-active' : ''}`}
                onClick={() => setVerseFilter('needs-witness')}
              >{
                t('campaignHub.awaiting2ndFilter')
              }</button>
              <button
                type="button"
                className={`ch-filter-pill${verseFilter === 'unverified' ? ' is-active' : ''}`}
                onClick={() => setVerseFilter('unverified')}
              >{
                t('campaignHub.inProgressFilter')
              }</button>
            </div>

            {filteredVerses.map((v) => {
              const vm = getVerseCoverageMetrics(v);
              const firstMsId = v.words[0]?.manuscriptId ?? '';
              const verseKey = `${v.bookId}-${v.chapter}-${v.verse}-${firstMsId}`;
              const isApproving = approvingVerseKey === verseKey;
              const allCleanWitnessed = vm.neuralAlignedCount > 0 && vm.unvotedCleanWords.length === 0;

              const jumpToVerse = () => {
                const target =
                  v.words.find((w) => w.status === 'proposed') ??
                  v.words.find((w) => w.status !== 'validated') ??
                  v.words[0];
                if (!target) return;
                setFocusedWordKey(target.wordKey);
                setActiveTab('verify');
              };

              return (
                <article
                  key={`${v.bookId}-${v.chapter}-${v.verse}`}
                  className="ch-verse-board-card"
                  data-testid="ch-verse-card"
                >
                  <button
                    type="button"
                    className="ch-verse-board-head"
                    onClick={jumpToVerse}
                  >
                    <span className="ch-verse-board-title">{v.ref}</span>
                    <span className="ch-verse-board-stats">
                      <span>
                        {t('campaignHub.verseStats', { confirmed: vm.confirmedCount, neural: vm.neuralAlignedCount, exceptions: vm.needsHumanCount })}
                      </span>
                      {v.proposedCount > 0 && (
                        <span style={{ color: '#0369a1' }}>· {t('campaignHub.verseProposedCount', { n: v.proposedCount })}</span>
                      )}
                    </span>
                  </button>

                  <div className="ch-progress-track">
                    <div
                      className="ch-progress-fill-confirmed"
                      style={{ width: `${Math.min(100, vm.confirmedPct)}%` }}
                    />
                    <div
                      className="ch-progress-fill-neural"
                      style={{
                        width: `${Math.min(Math.max(0, 100 - vm.confirmedPct), vm.neuralPct)}%`,
                      }}
                    />
                  </div>

                  {v.fullVerseEn && <p className="ch-verse-board-en">{v.fullVerseEn}</p>}

                  {vm.neuralAlignedCount > 0 && (
                    <div className="ch-verse-batch-row">
                      <button
                        type="button"
                        className="ch-approve-verse-btn"
                        data-testid="ch-approve-verse-btn"
                        disabled={isApproving || allCleanWitnessed}
                        onClick={() => void handleApproveCleanVerse(v)}
                      >
                        <span>
                          {isApproving
                            ? t('campaignHub.approving')
                            : allCleanWitnessed
                              ? t('campaignHub.cleanWordsWitnessed')
                              : t('campaignHub.approveCleanVerse')}
                        </span>
                      </button>
                      <span className="ch-verse-batch-hint">
                        {vm.unvotedCleanWords.length > 0
                          ? t('campaignHub.cleanKrakenWords', { n: vm.unvotedCleanWords.length })
                          : t('campaignHub.cleanKrakenWords', { n: vm.neuralAlignedCount })}
                      </span>
                    </div>
                  )}

                  <div className="ch-verse-word-chips">
                    {v.words.map((w) => {
                      const chipScript = formatManuscriptWordScript(
                        w.ancientWord || w.origWord,
                        w.manuscriptId,
                        w.language,
                      );
                      return (
                        <button
                          key={w.wordKey}
                          type="button"
                          className={`ch-word-chip ${getVerseChipClass(w, voterUid)}`}
                          data-testid="ch-verse-word-chip"
                          aria-label={`${chipScript} — ${w.gloss} (${w.displayState})`}
                          onClick={() => {
                            setFocusedWordKey(w.wordKey);
                            setActiveTab('verify');
                          }}
                        >
                          {isHebrewWord(w) ? (
                            <bdi dir="rtl" lang="he">
                              {chipScript}
                            </bdi>
                          ) : (
                            <span>{chipScript}</span>
                          )}
                          {w.gloss && <span className="ch-word-chip-gloss">{w.gloss}</span>}
                        </button>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* ================= TAB 3: STEWARDS ================= */}
        {activeTab === 'stewards' && (
          <div className="ch-stewards-wrap" data-testid="ch-stewards-board">
            {renderCoverageSummaryCard(true)}

            {/* Zero-Auth Contributor Identity Card */}
            <section className="ch-card" data-testid="ch-stewards-identity-card">
              <div className="ch-card-head">
                <h2 className="ch-card-title">{t('campaignHub.nameTitle')}</h2>
                <span className="ch-season-tag">{t('campaignHub.zeroAuth')}</span>
              </div>
              <form
                style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSaveInlineName(inlineNameDraft || displayName);
                }}
              >
                <input
                  type="text"
                  className="ch-inline-name-input"
                  style={{ maxWidth: 280 }}
                  placeholder={t('campaignHub.inlineNamePlaceholder', { name: displayName })}
                  maxLength={32}
                  value={inlineNameDraft}
                  onChange={(e) => setInlineNameDraft(e.target.value)}
                />
                <button
                  type="submit"
                  className="ch-inline-name-save"
                  disabled={inlineNameDraft.trim().length < 2}
                >{
                  t('campaignHub.updateName')
                }</button>
                <span style={{ fontSize: '0.78rem', color: 'var(--ch-ink-muted)' }}>
                  {t('campaignHub.signedAs', { name: displayName })}
                </span>
              </form>
            </section>

            {/* Leaderboard */}
            <section className="ch-card" data-testid="ch-leaderboard">
              <div className="ch-card-head">
                <h2 className="ch-card-title">{t('campaignHub.leaderboard')}</h2>
                <div className="ch-seg-toggle" role="group" aria-label={t('campaignHub.lbScope')}>
                  <button
                    type="button"
                    className={`ch-seg-btn${leaderboardScope === 'campaign' ? ' is-active' : ''}`}
                    onClick={() => setLeaderboardScope('campaign')}
                  >{
                    t('campaignHub.thisCampaign')
                  }</button>
                  <button
                    type="button"
                    className={`ch-seg-btn${leaderboardScope === 'all-time' ? ' is-active' : ''}`}
                    onClick={() => setLeaderboardScope('all-time')}
                  >{
                    t('campaignHub.allTime')
                  }</button>
                </div>
              </div>

              {leaderboardRows.length === 0 ? (
                <p className="ch-empty-queue-body" style={{ textAlign: 'left' }}>
                  {t('campaignHub.noStewardContribs')}
                </p>
              ) : (
                <table className="ch-lb-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t('campaignHub.steward')}</th>
                      <th className="is-num">{t('campaignHub.confirmed')}</th>
                      <th className="is-num">{t('campaignHub.proposals')}</th>
                      <th className="is-num">{t('campaignHub.total')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboardRows.map((row) => {
                      const isYou = row.voterUid === voterUid;
                      const confirmed =
                        leaderboardScope === 'campaign'
                          ? (row.campaignConfirmations ?? row.confirmationsCount)
                          : row.confirmationsCount;
                      const proposals =
                        leaderboardScope === 'campaign'
                          ? (row.campaignProposals ?? row.proposalsCount)
                          : row.proposalsCount;
                      const total =
                        leaderboardScope === 'campaign'
                          ? (row.campaignVerifications ?? row.verificationsCount)
                          : row.verificationsCount;
                      return (
                        <tr key={row.voterUid} className={`ch-lb-row${isYou ? ' is-you' : ''}`}>
                          <td>{row.rank}</td>
                          <td>
                            <span>{row.displayName}</span>
                            {isYou && <span className="ch-you-badge">{t('campaignHub.you')}</span>}
                          </td>
                          <td className="is-num">{confirmed}</td>
                          <td className="is-num">{proposals}</td>
                          <td className="is-num">{total}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {myProfile && !leaderboardRows.some((r) => r.voterUid === voterUid) && (
                <div
                  style={{
                    fontSize: '0.78rem',
                    color: 'var(--ch-ink-muted)',
                    paddingTop: 6,
                    borderTop: '1px solid var(--ch-border)',
                  }}
                >
                  {t('campaignHub.yourLedgerStats', { name: displayName, total: myProfile.verificationsCount, confirmed: myProfile.confirmationsCount, proposals: myProfile.proposalsCount })}
                </div>
              )}
            </section>

            {/* Live Witness Ledger */}
            <section className="ch-card" data-testid="ch-activity-feed">
              <div className="ch-card-head">
                <h2 className="ch-card-title">{t('campaignHub.liveLedger')}</h2>
                <span className="ch-season-tag">{t('campaignHub.recent')}</span>
              </div>

              {activityRows.length === 0 ? (
                <p className="ch-empty-queue-body" style={{ textAlign: 'left' }}>
                  {t('campaignHub.noActivityYet')}
                </p>
              ) : (
                <div className="ch-activity-list">
                  {activityRows.slice(0, 12).map((act) => (
                    <div key={act.id} className="ch-activity-item">
                      <span>{act.message}</span>
                      <span className="ch-activity-time">
                        {formatRelativeTime(act.createdAt, t)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Open-Science CC0-1.0 Scripture Pixels Archive Card */}
            <section className="ch-card ch-spix-card" data-testid="ch-spix-export-card">
              <div className="ch-card-head">
                <h2 className="ch-card-title">{t('campaignHub.archive')}</h2>
                <span className="ch-season-tag">CC0-1.0 · .spix.json</span>
              </div>
              <p className="ch-spix-body">
                {t('campaignHub.archiveBody')}
              </p>
              <div className="ch-spix-actions">
                <a
                  href={getSpixPatchExportUrl(activeCampaign?.slug)}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="ch-spix-btn ch-spix-btn--primary"
                  data-testid="ch-spix-download-link"
                >
                  <Download size={14} aria-hidden="true" />
                  <span>{t('campaignHub.download')}</span>
                </a>
                <a
                  href="https://github.com/joeyspinny/scripture-pixels"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ch-spix-btn"
                  data-testid="ch-spix-repo-link"
                >
                  <span>joeyspinny/scripture-pixels</span>
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              </div>
            </section>
          </div>
        )}

        {/* ================= TAB 4: APP IMPROVEMENTS ================= */}
        {activeTab === 'improvements' && (
          <div className="ch-improvements-wrap" data-testid="ch-improvements-board">
            <ImprovementsFeedPanel
              isActive={isOpen && activeTab === 'improvements'}
              variant="embedded"
              highlightItemId={initialHighlightItemId}
              onNavigateDeepLink={onNavigateDeepLink}
            />
          </div>
        )}
      </main>

      {/* ================= PORTALED CAMPAIGN SWITCHER SHEET ================= */}
      {switcherOpen &&
        portalRoot &&
        createPortal(
          <div
            className="ch-modal-backdrop"
            data-testid="ch-campaign-switcher-sheet"
            onClick={() => setSwitcherOpen(false)}
          >
            <div
              className="ch-modal-sheet"
              role="dialog"
              aria-modal="true"
              aria-label={t('campaignHub.chooseAria')}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ch-modal-head">
                <h2 className="ch-modal-title">{t('campaignHub.campaigns')}</h2>
                <button
                  type="button"
                  className="ch-modal-close"
                  onClick={() => setSwitcherOpen(false)}
                  aria-label={t('campaignHub.closeSwitcher')}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="ch-hero-legend-row ch-switcher-legend">
                <span className="ch-legend-item">
                  <span className="ch-legend-dot is-confirmed" aria-hidden="true" />
                  <span>{t('campaignHub.legendHuman')}</span>
                </span>
                <span className="ch-legend-item">
                  <span className="ch-legend-dot is-neural" aria-hidden="true" />
                  <span>{t('campaignHub.legendNeural')}</span>
                </span>
                <span className="ch-legend-item">
                  <span className="ch-legend-dot is-needs-eyes" aria-hidden="true" />
                  <span>{t('campaignHub.legendNeeds')}</span>
                </span>
              </div>

              {campaigns.map((camp) => {
                const isSelected = camp.slug === activeSlug;
                const cCov = getCampaignCoverageMetrics(camp);
                return (
                  <button
                    key={camp.slug}
                    type="button"
                    className={`ch-switcher-item${isSelected ? ' is-selected' : ''}`}
                    data-testid={`ch-switch-${camp.slug}`}
                    onClick={() => {
                      setActiveSlug(camp.slug);
                      setQueueMode('exceptions');
                      setFocusedWordKey(null);
                      setQueueCursor(0);
                      setSkippedKeys({});
                      setSwitcherOpen(false);
                    }}
                  >
                    <div className="ch-switcher-top">
                      <span className="ch-season-tag">{getCampaignFocusPill(camp, t)}</span>
                      <span className="ch-switcher-pct">
                        {t('campaignHub.switcherPct', { pct: cCov.pctAlignedOrConfirmed, confirmed: cCov.confirmed, total: cCov.total })}
                      </span>
                    </div>
                    <span className="ch-switcher-name">{camp.title}</span>
                    <div className="ch-progress-track">
                      <div
                        className="ch-progress-fill-confirmed"
                        style={{ width: `${Math.min(100, cCov.confirmedPct)}%` }}
                      />
                      <div
                        className="ch-progress-fill-neural"
                        style={{
                          width: `${Math.min(Math.max(0, 100 - cCov.confirmedPct), cCov.neuralPct)}%`,
                        }}
                      />
                    </div>
                    <p className="ch-switcher-desc">
                      {t('campaignHub.switcherDesc', { confirmed: cCov.confirmed, neural: cCov.neuralAligned, needs: cCov.needsHuman, stewards: camp.contributorCount })}
                      {camp.awaitingSecondWitnessCount > 0
                        ? t('campaignHub.switcherAwaiting', { n: camp.awaitingSecondWitnessCount })
                        : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>,
          portalRoot,
        )}

      {/* ================= PORTALED CONTRIBUTOR IDENTITY SHEET ================= */}
      {identityOpen &&
        portalRoot &&
        createPortal(
          <div
            className="ch-modal-backdrop"
            data-testid="ch-identity-sheet"
            onClick={() => setIdentityOpen(false)}
          >
            <form
              className="ch-modal-sheet"
              role="dialog"
              aria-modal="true"
              aria-label={t('campaignHub.nameAria')}
              onClick={(e) => e.stopPropagation()}
              onSubmit={async (e) => {
                e.preventDefault();
                setIdentitySaving(true);
                await handleSaveInlineName(identityDraft);
                setIdentitySaving(false);
              }}
            >
              <div className="ch-modal-head">
                <h2 className="ch-modal-title">{t('campaignHub.nameTitle')}</h2>
                <button
                  type="button"
                  className="ch-modal-close"
                  onClick={() => setIdentityOpen(false)}
                  aria-label={t('campaignHub.closeName')}
                >
                  <X size={16} />
                </button>
              </div>

              <p className="ch-switcher-desc" style={{ fontSize: '0.82rem' }}>
                {t('campaignHub.nameModalDesc')}
              </p>

              <input
                type="text"
                className="ch-inline-name-input"
                data-testid="ch-identity-input"
                style={{ maxWidth: '100%', height: 38, borderRadius: 10 }}
                placeholder={t('campaignHub.nameModalPlaceholder', { handle: scholarHandle })}
                maxLength={32}
                value={identityDraft}
                onChange={(e) => {
                  setIdentityDraft(e.target.value);
                  if (identityError) setIdentityError(null);
                }}
                autoFocus
              />

              {identityError && (
                <div style={{ fontSize: '0.78rem', color: '#b91c1c' }}>{identityError}</div>
              )}

              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                {!hasCustomName && (
                  <button
                    type="button"
                    className="ch-dock-btn ch-dock-btn--skip"
                    onClick={() => {
                      handleSkipInlineName();
                      setIdentityOpen(false);
                    }}
                  >
                    {t('campaignHub.useHandle', { handle: scholarHandle })}
                  </button>
                )}
                <button
                  type="button"
                  className="ch-dock-btn"
                  onClick={() => setIdentityOpen(false)}
                >{
                  t('campaignHub.cancel')
                }</button>
                <button
                  type="submit"
                  className="ch-dock-btn ch-dock-btn--primary"
                  data-testid="ch-identity-save-btn"
                  style={{ flex: '0 0 auto', padding: '0 16px' }}
                  disabled={identitySaving || identityDraft.trim().length < 2}
                >
                  {identitySaving ? t('campaignHub.saving') : t('campaignHub.saveName')}
                </button>
              </div>
            </form>
          </div>,
          portalRoot,
        )}

      {/* ================= PORTALED VERSE & SCRIBAL INSIGHT SHEET ================= */}
      {insightOpen &&
        activeItem &&
        portalRoot &&
        createPortal(
          <div
            className="ch-modal-backdrop"
            data-testid="ch-insight-popover"
            onClick={() => setInsightOpen(false)}
          >
            <div
              className="ch-modal-sheet"
              role="dialog"
              aria-modal="true"
              aria-label={t('campaignHub.insightAria')}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ch-modal-head">
                <h2 className="ch-modal-title">{t('campaignHub.insightTitle')}</h2>
                <button
                  type="button"
                  className="ch-modal-close"
                  onClick={() => setInsightOpen(false)}
                  aria-label={t('campaignHub.closeInsight')}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="ch-verse-card">
                <div className="ch-verse-meta-row">
                  <span className="ch-verse-ref">
                    {localizeBookName(activeItem.bookId || activeItem.bookName, lang)} {activeItem.chapter}:{activeItem.verse} ·{' '}
                    {activeItem.manuscriptName}
                  </span>
                  <span className="ch-verse-folio">
                    {activeItem.folio}
                    {activeItem.dateDisplay ? ` · ${activeItem.dateDisplay}` : ''}
                  </span>
                </div>

                <p className="ch-english-verse">
                  {renderHighlightedEnglishVerse(
                    activeItem.fullVerseEn,
                    activeItem.englishPhrase,
                    activeItem.gloss,
                  )}
                </p>

                {diagnosticBadge && (
                  <div className="ch-diagnostic-row">
                    <span className={`ch-exception-badge is-${diagnosticBadge.tone}`}>
                      {diagnosticBadge.label}
                    </span>
                  </div>
                )}

                <div className="ch-target-row">
                  <div className="ch-target-script-group">
                    {isHebrewWord(activeItem) ? (
                      <bdi dir="rtl" lang="he" className="ch-target-script is-hebrew">
                        {activeItem.ancientWord || activeItem.origWord}
                      </bdi>
                    ) : (
                      <span className="ch-target-script is-greek">
                        {formatManuscriptWordScript(
                          activeItem.ancientWord || activeItem.origWord,
                          activeItem.manuscriptId,
                          activeItem.language,
                        )}
                      </span>
                    )}
                    {activeItem.translit && (
                      <span className="ch-target-translit">{activeItem.translit}</span>
                    )}
                    {activeItem.gloss && (
                      <span className="ch-target-gloss">“{activeItem.gloss}”</span>
                    )}
                  </div>
                </div>
              </div>

              {wordInsights?.scribalNotes.map((note) => (
                <div key={note.id} className="ch-insight-note-block">
                  <span className="ch-insight-note-badge">{note.badge}</span>
                  <h3 className="ch-insight-note-title">{note.title}</h3>
                  <p className="ch-insight-note-body">{note.body}</p>
                </div>
              ))}

              {wordInsights?.wordFamily && (
                <div className="ch-insight-note-block">
                  <span className="ch-insight-note-badge">
                    {wordInsights.wordFamily.badge}
                  </span>
                  <h3 className="ch-insight-note-title">{wordInsights.wordFamily.title}</h3>
                  <p className="ch-insight-note-body">{wordInsights.wordFamily.summary}</p>
                  <div className="ch-related-chips">
                    {wordInsights.wordFamily.relatedWords.map((rw) => (
                      <button
                        key={rw.strongs}
                        type="button"
                        className="ch-related-chip"
                        onClick={() => {
                          setInsightOpen(false);
                          onExploreConcordance?.({
                            strongs: rw.strongs,
                            originalWord: rw.lemma,
                            transliteration: rw.translit,
                            gloss: rw.englishLabel,
                            sourceVerseRef: `${localizeBookName(activeItem.bookId || activeItem.bookName, lang)} ${activeItem.chapter}:${activeItem.verse}`,
                          });
                        }}
                      >
                        <strong>{rw.lemma}</strong>
                        <span>{rw.translit}</span>
                        <span style={{ opacity: 0.72 }}>· {rw.englishLabel}</span>
                        {onExploreConcordance && <Search size={11} aria-hidden="true" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>,
          portalRoot,
        )}

      {/* ================= PORTALED 2-OPTION FLAG MENU ================= */}
      {flagMenuOpen &&
        activeItem &&
        portalRoot &&
        createPortal(
          <div
            ref={flagMenuRef}
            className="ch-flag-menu"
            data-testid="ch-flag-menu"
            role="menu"
            aria-label={t('campaignHub.flagOptions')}
            style={
              flagMenuStyle ?? {
                position: 'fixed',
                left: '50%',
                bottom: '76px',
                transform: 'translateX(-50%)',
                width: 'min(310px, calc(100vw - 16px))',
                zIndex: 110,
              }
            }
          >
            <button
              type="button"
              className="ch-flag-option"
              data-testid="ch-flag-misplaced"
              role="menuitem"
              disabled={submitting}
              onClick={() => void handleVote('down')}
            >
              <span className="ch-flag-option-title">{t('campaignHub.misplaced')}</span>
              <span className="ch-flag-option-sub">
                {t('campaignHub.misplacedSub')}
              </span>
            </button>
            <button
              type="button"
              className="ch-flag-option"
              data-testid="ch-flag-unreadable"
              role="menuitem"
              disabled={submitting}
              onClick={() => void handleVote('unreadable')}
            >
              <span className="ch-flag-option-title">{t('campaignHub.tooHard')}</span>
              <span className="ch-flag-option-sub">
                {t('campaignHub.tooHardSub')}
              </span>
            </button>
          </div>,
          portalRoot,
        )}
    </section>
  );
};

export default CampaignHub;
