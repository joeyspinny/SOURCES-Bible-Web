import {
  DEFAULT_OPS_URL,
  resolveOpsEndpoint,
} from './telemetry';
import {
  getEffectiveContributorName,
  getStoredContributorName,
  sanitizeContributorName,
  setStoredContributorName,
} from './campaignApi';
import { getOrCreateVoterUid } from './wordValidationApi';

export const AUTH_TOKEN_STORAGE_KEY = 'sb_auth_token_v1';
export const FIRST_ACTION_LOGIN_PROMPTED_KEY = 'sb_first_action_login_prompted_v1';
const AUTH_ENGAGEMENT_CACHE_KEY = 'sb_auth_engagement_cache_v1';
const NOTIFICATIONS_CACHE_KEY = 'sb_notifications_cache_v1';
const LEADERBOARD_CACHE_KEY = 'sb_leaderboard_cache_v1';
const IMPROVEMENTS_FEED_CACHE_KEY = 'sb_improvements_feed_cache_v1';
const IMPROVEMENTS_LIKES_LOCAL_KEY = 'sb_improvements_likes_local_v1';

export type AuthProviderId = 'google' | 'github' | 'email';

export interface AuthProvidersStatus {
  google: boolean;
  github: boolean;
  magicLink: boolean;
}

export interface AuthProvidersResponse {
  ok: boolean;
  providers: AuthProvidersStatus;
  nativeCallbackScheme: string;
  authOptional: boolean;
}

export interface AuthUser {
  id: string;
  provider: AuthProviderId | string;
  email: string | null;
  displayName: string;
  avatarUrl: string | null;
  showOnLeaderboard: boolean;
  xp: number;
  tierLevel: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface EngagementTierDef {
  level: 1 | 2 | 3 | 4 | 5;
  id: 'explorer' | 'witness' | 'scribe' | 'steward' | 'co_creator';
  name: string;
  minXp: number;
  tagline: string;
  unlockSummary: string;
}

export const ENGAGEMENT_TIERS: EngagementTierDef[] = [
  {
    level: 1,
    id: 'explorer',
    name: 'Explorer',
    minXp: 0,
    tagline: 'Entering the living manuscript archive',
    unlockSummary: 'Explore the 3D Bible, open manuscripts & codices, search, and read.',
  },
  {
    level: 2,
    id: 'witness',
    name: 'Witness',
    minXp: 100,
    tagline: 'Confirming word alignments across ancient leaves',
    unlockSummary: '100+ XP or 2+ word mapping validations in Campaign Hub or Inspector.',
  },
  {
    level: 3,
    id: 'scribe',
    name: 'Scribe',
    minXp: 250,
    tagline: 'Refining alignments & sharing thoughtful notes',
    unlockSummary: '250+ XP or 1+ proposed mapping fix or product feedback note.',
  },
  {
    level: 4,
    id: 'steward',
    name: 'Steward',
    minXp: 500,
    tagline: 'Sustaining trusted scholarly consensus',
    unlockSummary: '500+ XP or 2+ community-accepted mapping fixes.',
  },
  {
    level: 5,
    id: 'co_creator',
    name: 'Co-Creator',
    minXp: 900,
    tagline: 'Shaping the archive & product together',
    unlockSummary: '900+ XP or 1+ accepted mapping fix AND 1+ product feedback acted on.',
  },
];

export type EngagementEventKey =
  | 'explore_3d_bible'
  | 'open_manuscript'
  | 'open_codex_reader'
  | 'tap_original_word'
  | 'run_unified_search'
  | 'read_5_minutes'
  | 'validate_word'
  | 'approve_clean_verse'
  | 'propose_mapping_fix'
  | 'submit_feedback'
  | 'mapping_accepted'
  | 'feedback_acted_on'
  | 'download_offline_pack';

export interface EngagementMilestone {
  key: string;
  label: string;
  description: string;
  xp: number;
  completed: boolean;
  count: number;
  actionKey?: string;
}

export interface EngagementCounts {
  explorations: number;
  validations: number;
  proposedFixes: number;
  acceptedFixes: number;
  feedbackSubmitted: number;
  feedbackActedOn: number;
}

export interface EngagementProfile {
  actorUid: string;
  userId: string | null;
  displayName: string;
  showOnLeaderboard: boolean;
  xp: number;
  tierLevel: 1 | 2 | 3 | 4 | 5;
  tierName: string;
  tier: EngagementTierDef;
  nextTier: EngagementTierDef | null;
  progressPct: number;
  xpToNextTier: number;
  counts: EngagementCounts;
  milestones: EngagementMilestone[];
  unreadNotifications: number;
  rank: number | null;
}

export interface LeaderboardEntry {
  rank: number;
  actorUid: string;
  userId: string | null;
  displayName: string;
  avatarUrl: string | null;
  xp: number;
  tierLevel: 1 | 2 | 3 | 4 | 5;
  tierName: string;
  acceptedFixesCount: number;
  feedbackActedOnCount: number;
  validationsCount: number;
  isSelf?: boolean;
  isAnonymous?: boolean;
  showOnLeaderboard?: boolean;
}

export interface LeaderboardResponse {
  ok: boolean;
  entries: LeaderboardEntry[];
  self: LeaderboardEntry & { showOnLeaderboard: boolean };
  totalOptedIn: number;
  totalParticipants?: number;
  offline?: boolean;
}

export type NotificationKind =
  | 'mapping_accepted'
  | 'feedback_acted_on'
  | 'tier_up'
  | 'system';

export interface EngagementNotification {
  id: string;
  kind: NotificationKind | string;
  title: string;
  body: string;
  deepLink: string | null;
  relatedId: string | null;
  xpAwarded: number;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  ok: boolean;
  unreadCount: number;
  notifications: EngagementNotification[];
  offline?: boolean;
}

export interface AuthMeResponse {
  ok: boolean;
  authenticated: boolean;
  user: AuthUser | null;
  engagement: EngagementProfile;
  offline?: boolean;
}

export interface MagicLinkResponse {
  ok: boolean;
  sent?: boolean;
  email?: string;
  error?: string;
  message?: string;
}

export interface AuthProfileUpdateResponse {
  ok: boolean;
  user: AuthUser | null;
  engagement: EngagementProfile;
  error?: string;
}

export interface AuthEngagementSnapshot {
  initialized: boolean;
  loading: boolean;
  offline: boolean;
  authenticated: boolean;
  user: AuthUser | null;
  engagement: EngagementProfile;
  providers: AuthProvidersStatus;
  unreadNotifications: number;
  lastSyncedAt: number | null;
}

export type ImprovementFeedFilter = 'all' | 'app' | 'mappings' | 'needs_review' | 'product';

export type ImprovementFeedSort = 'newest' | 'most_liked' | 'needs_review';

export type ImprovementFeedKind =
  | 'mapping_proposed'
  | 'mapping_shipped'
  | 'feedback_shipped'
  | 'pull_request'
  | 'app_commit'
  | 'app_release';

export interface ImprovementFeedStats {
  mappingsVerified: number;
  mappingsProposed: number;
  feedbackShipped: number;
  pullRequestsShipped: number;
  totalAppChanges: number;
  totalLikes: number;
}

export interface ImprovementFeedItem {
  id: string;
  kind: ImprovementFeedKind | string;
  category: 'mapping' | 'app';
  title: string;
  summary: string;
  book?: string | null;
  chapter?: number | null;
  verse?: number | null;
  verseRef?: string | null;
  manuscript?: string | null;
  manuscriptId?: string | null;
  manuscriptName?: string | null;
  wordText?: string | null;
  campaignId?: string | null;
  needsSecondWitness: boolean;
  deepLink: string | null;
  reviewDeepLink: string | null;
  itemDeepLink?: string | null;
  githubUrl?: string | null;
  prNumber?: number | null;
  commitSha?: string | null;
  repoName?: string | null;
  authorName: string | null;
  authorIsPublic: boolean;
  authorTier?: string | null;
  authorTierName?: string | null;
  likeCount: number;
  likedByMe: boolean;
  createdAt: string;
}

export interface ImprovementFeedResponse {
  ok: boolean;
  stats: ImprovementFeedStats;
  nextReviewDeepLink: string;
  highlightedItemId?: string | null;
  items: ImprovementFeedItem[];
  offline?: boolean;
}

export interface ImprovementLikeResponse {
  ok: boolean;
  itemId: string;
  liked: boolean;
  likeCount: number;
  isItemNeedingReview: boolean;
  suggestedReviewDeepLink: string | null;
  offline?: boolean;
}

const DEFAULT_MILESTONE_DEFS: Array<{
  key: EngagementEventKey;
  label: string;
  description: string;
  xp: number;
  actionKey: string;
}> = [
  {
    key: 'explore_3d_bible',
    label: 'Explore the 3D Bible library',
    description: 'Rotate or open a canonical book in the 3D gallery',
    xp: 15,
    actionKey: 'explore_3d_bible',
  },
  {
    key: 'open_codex_reader',
    label: 'Open an ancient manuscript or codex',
    description: 'Inspect Vaticanus, Sinaiticus, Leningrad, or a Dead Sea Scroll',
    xp: 15,
    actionKey: 'open_codex_reader',
  },
  {
    key: 'tap_original_word',
    label: 'Tap an original Greek or Hebrew word',
    description: 'View lexicon, pronunciation, and manuscript alignment',
    xp: 15,
    actionKey: 'tap_original_word',
  },
  {
    key: 'validate_word',
    label: 'Validate a manuscript word box',
    description: 'Confirm or review an alignment in Campaign Hub or Inspector',
    xp: 15,
    actionKey: 'validate_word',
  },
  {
    key: 'propose_mapping_fix',
    label: 'Suggest a mapping fix',
    description: 'Adjust a misaligned word bounding box on a manuscript leaf',
    xp: 30,
    actionKey: 'propose_mapping_fix',
  },
  {
    key: 'submit_feedback',
    label: 'Share product or source feedback',
    description: 'Send a note or annotated screenshot to improve the archive',
    xp: 20,
    actionKey: 'submit_feedback',
  },
];

const ONE_TIME_MILESTONE_XP: Record<string, number> = {
  explore_3d_bible: 15,
  open_manuscript: 15,
  open_codex_reader: 15,
  tap_original_word: 15,
  run_unified_search: 15,
  read_5_minutes: 25,
  download_offline_pack: 30,
};

const REPEATABLE_EVENT_XP: Record<string, number> = {
  validate_word: 15,
  approve_clean_verse: 25,
  propose_mapping_fix: 30,
  submit_feedback: 20,
  mapping_accepted: 50,
  feedback_acted_on: 100,
};

function getOpsBaseUrl(): string {
  return (resolveOpsEndpoint() || DEFAULT_OPS_URL).replace(/\/$/, '');
}

export function getEngagementAnonUid(): string {
  return getOrCreateVoterUid();
}

function safeReadStorage(key: string): string | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: string | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function getAuthToken(): string | null {
  const raw = safeReadStorage(AUTH_TOKEN_STORAGE_KEY);
  return raw && raw.trim() ? raw.trim() : null;
}

export function setAuthToken(token: string | null): void {
  const clean = token && token.trim() ? token.trim() : null;
  safeWriteStorage(AUTH_TOKEN_STORAGE_KEY, clean);
}

/**
 * Extracts `?auth_token=...` or `#auth_token=...` on OAuth / Magic-Link return
 * and strips it cleanly from the browser URL via `history.replaceState`.
 */
export function captureAuthTokenFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    let captured = url.searchParams.get('auth_token');
    let mutated = false;

    if (captured) {
      url.searchParams.delete('auth_token');
      mutated = true;
    }

    if (!captured && url.hash) {
      const hashBody = url.hash.startsWith('#') ? url.hash.slice(1) : url.hash;
      if (hashBody.includes('auth_token=')) {
        const hashParams = new URLSearchParams(hashBody);
        const hashToken = hashParams.get('auth_token');
        if (hashToken) {
          captured = hashToken;
          hashParams.delete('auth_token');
          const remainingHash = hashParams.toString();
          url.hash = remainingHash ? `#${remainingHash}` : '';
          mutated = true;
        }
      }
    }

    if (captured && captured.trim()) {
      setAuthToken(captured.trim());
    }

    if (mutated && typeof window.history?.replaceState === 'function') {
      const cleanPath = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(window.history.state, '', cleanPath || '/');
    }

    return captured && captured.trim() ? captured.trim() : null;
  } catch {
    return null;
  }
}

// Capture immediately on client module evaluation so first render sees the token
captureAuthTokenFromUrl();

export function getTierDef(level: number): EngagementTierDef {
  const found = ENGAGEMENT_TIERS.find((t) => t.level === level);
  return found ?? ENGAGEMENT_TIERS[0];
}

export function computeTierFromMetrics(
  xp: number,
  counts: Partial<EngagementCounts>,
): EngagementTierDef {
  const validations = counts.validations ?? 0;
  const proposed = counts.proposedFixes ?? 0;
  const accepted = counts.acceptedFixes ?? 0;
  const actedOn = counts.feedbackActedOn ?? 0;

  if (xp >= 900 || (accepted >= 1 && actedOn >= 1)) {
    return ENGAGEMENT_TIERS[4]; // Co-Creator
  }
  if (xp >= 500 || accepted >= 2) {
    return ENGAGEMENT_TIERS[3]; // Steward
  }
  if (xp >= 250 || proposed >= 1) {
    return ENGAGEMENT_TIERS[2]; // Scribe
  }
  if (xp >= 100 || validations >= 2) {
    return ENGAGEMENT_TIERS[1]; // Witness
  }
  return ENGAGEMENT_TIERS[0]; // Explorer
}

function buildDefaultEngagementProfile(overrides?: Partial<EngagementProfile>): EngagementProfile {
  const anonUid = getEngagementAnonUid();
  const storedName = getStoredContributorName() || getEffectiveContributorName(anonUid);
  const xp = Math.max(0, Number(overrides?.xp ?? 0) || 0);
  const counts: EngagementCounts = {
    explorations: overrides?.counts?.explorations ?? 0,
    validations: overrides?.counts?.validations ?? 0,
    proposedFixes: overrides?.counts?.proposedFixes ?? 0,
    acceptedFixes: overrides?.counts?.acceptedFixes ?? 0,
    feedbackSubmitted: overrides?.counts?.feedbackSubmitted ?? 0,
    feedbackActedOn: overrides?.counts?.feedbackActedOn ?? 0,
  };
  const tier = overrides?.tier ?? computeTierFromMetrics(xp, counts);
  const nextTier = ENGAGEMENT_TIERS.find((t) => t.level === tier.level + 1) ?? null;
  const currentFloor = tier.minXp;
  const nextFloor = nextTier ? nextTier.minXp : tier.minXp;
  const span = Math.max(1, nextFloor - currentFloor);
  const progressPct = nextTier
    ? Math.max(0, Math.min(100, Math.round(((xp - currentFloor) / span) * 100)))
    : 100;
  const xpToNextTier = nextTier ? Math.max(0, nextFloor - xp) : 0;

  const existingMilestones = overrides?.milestones;
  const milestones: EngagementMilestone[] =
    Array.isArray(existingMilestones) && existingMilestones.length > 0
      ? existingMilestones
      : DEFAULT_MILESTONE_DEFS.map((m) => ({
          key: m.key,
          label: m.label,
          description: m.description,
          xp: m.xp,
          completed: false,
          count: 0,
          actionKey: m.actionKey,
        }));

  return {
    actorUid: overrides?.actorUid ?? anonUid,
    userId: overrides?.userId ?? null,
    displayName: overrides?.displayName ?? storedName,
    showOnLeaderboard: Boolean(overrides?.showOnLeaderboard ?? false),
    xp,
    tierLevel: tier.level,
    tierName: tier.name,
    tier,
    nextTier,
    progressPct,
    xpToNextTier,
    counts,
    milestones,
    unreadNotifications: overrides?.unreadNotifications ?? 0,
    rank: overrides?.rank ?? null,
  };
}

function normalizeUser(raw: unknown): AuthUser | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!r.id && !r.email && !r.displayName && !r.display_name) return null;
  const tierLevelRaw = Number(r.tierLevel ?? r.tier_level ?? 1) || 1;
  return {
    id: String(r.id ?? ''),
    provider: String(r.provider ?? 'email'),
    email: typeof r.email === 'string' ? r.email : null,
    displayName: String(r.displayName ?? r.display_name ?? 'Contributor'),
    avatarUrl: typeof (r.avatarUrl ?? r.avatar_url) === 'string'
      ? String(r.avatarUrl ?? r.avatar_url)
      : null,
    showOnLeaderboard: Boolean(r.showOnLeaderboard ?? r.show_on_leaderboard ?? false),
    xp: Math.max(0, Number(r.xp ?? 0) || 0),
    tierLevel: Math.max(1, Math.min(5, tierLevelRaw)),
    createdAt: typeof (r.createdAt ?? r.created_at) === 'string'
      ? String(r.createdAt ?? r.created_at)
      : null,
    updatedAt: typeof (r.updatedAt ?? r.updated_at) === 'string'
      ? String(r.updatedAt ?? r.updated_at)
      : null,
  };
}

function normalizeEngagementProfile(
  raw: unknown,
  fallbackUser?: AuthUser | null,
): EngagementProfile {
  if (!raw || typeof raw !== 'object') {
    return buildDefaultEngagementProfile(
      fallbackUser
        ? {
            userId: fallbackUser.id,
            displayName: fallbackUser.displayName,
            showOnLeaderboard: fallbackUser.showOnLeaderboard,
            xp: fallbackUser.xp,
          }
        : undefined,
    );
  }
  const r = raw as Record<string, unknown>;
  const rawCounts = (r.counts && typeof r.counts === 'object' ? r.counts : {}) as Record<
    string,
    unknown
  >;
  const counts: EngagementCounts = {
    explorations: Number(rawCounts.explorations ?? r.explorationsCount ?? 0) || 0,
    validations: Number(rawCounts.validations ?? r.validationsCount ?? 0) || 0,
    proposedFixes: Number(rawCounts.proposedFixes ?? r.proposedFixesCount ?? 0) || 0,
    acceptedFixes: Number(rawCounts.acceptedFixes ?? r.acceptedFixesCount ?? 0) || 0,
    feedbackSubmitted: Number(rawCounts.feedbackSubmitted ?? r.feedbackSubmittedCount ?? 0) || 0,
    feedbackActedOn: Number(rawCounts.feedbackActedOn ?? r.feedbackActedOnCount ?? 0) || 0,
  };

  const xp = Math.max(0, Number(r.xp ?? fallbackUser?.xp ?? 0) || 0);
  const rawTierLevel = Number(
    r.tierLevel ??
      r.tier_level ??
      (r.tier && typeof r.tier === 'object' ? (r.tier as Record<string, unknown>).level : 0),
  );
  const computedTier = computeTierFromMetrics(xp, counts);
  const tier =
    rawTierLevel >= 1 && rawTierLevel <= 5
      ? getTierDef(Math.max(rawTierLevel, computedTier.level))
      : computedTier;

  const nextTier = ENGAGEMENT_TIERS.find((t) => t.level === tier.level + 1) ?? null;
  const currentFloor = tier.minXp;
  const nextFloor = nextTier ? nextTier.minXp : tier.minXp;
  const span = Math.max(1, nextFloor - currentFloor);
  const rawProgress = Number(r.progressPct);
  const progressPct = Number.isFinite(rawProgress)
    ? Math.max(0, Math.min(100, Math.round(rawProgress)))
    : nextTier
      ? Math.max(0, Math.min(100, Math.round(((xp - currentFloor) / span) * 100)))
      : 100;

  const rawMilestones = Array.isArray(r.milestones) ? r.milestones : [];
  const milestoneMap = new Map<string, Record<string, unknown>>();
  for (const m of rawMilestones) {
    if (m && typeof m === 'object' && typeof (m as Record<string, unknown>).key === 'string') {
      milestoneMap.set(String((m as Record<string, unknown>).key), m as Record<string, unknown>);
    }
  }

  const countFallbackForKey = (key: string): number => {
    if (key === 'validate_word') return counts.validations;
    if (key === 'propose_mapping_fix') return counts.proposedFixes;
    if (key === 'submit_feedback') return counts.feedbackSubmitted;
    return 0;
  };

  const milestones: EngagementMilestone[] = DEFAULT_MILESTONE_DEFS.map((def) => {
    const match =
      milestoneMap.get(def.key) ??
      (def.key === 'propose_mapping_fix' ? milestoneMap.get('propose_fix') : undefined);
    const fallbackCount = countFallbackForKey(def.key);
    const rawCount = Number(match?.count ?? (match?.completed ? 1 : 0)) || 0;
    const count = Math.max(rawCount, fallbackCount);
    const completed = Boolean(match?.completed) || count > 0;
    return {
      key: def.key,
      label: typeof match?.label === 'string' ? match.label : def.label,
      description: typeof match?.description === 'string' ? match.description : def.description,
      xp: Number(match?.xp ?? def.xp) || def.xp,
      completed,
      count,
      actionKey: def.actionKey,
    };
  });

  // Preserve any extra server-provided milestones not in DEFAULT_MILESTONE_DEFS
  for (const [key, match] of milestoneMap.entries()) {
    if (DEFAULT_MILESTONE_DEFS.some((d) => d.key === key)) continue;
    if (key === 'propose_fix') continue;
    milestones.push({
      key,
      label: String(match.label ?? key),
      description: String(match.description ?? ''),
      xp: Number(match.xp ?? 0) || 0,
      completed: Boolean(match.completed ?? (Number(match.count ?? 0) > 0)),
      count: Number(match.count ?? (match.completed ? 1 : 0)) || 0,
      actionKey: typeof match.actionKey === 'string' ? match.actionKey : key,
    });
  }

  const anonUid = getEngagementAnonUid();
  return {
    actorUid: String(r.actorUid ?? r.actor_uid ?? anonUid),
    userId:
      typeof (r.userId ?? r.user_id) === 'string'
        ? String(r.userId ?? r.user_id)
        : fallbackUser?.id ?? null,
    displayName: String(
      r.displayName ??
        r.display_name ??
        fallbackUser?.displayName ??
        getEffectiveContributorName(anonUid),
    ),
    showOnLeaderboard: Boolean(
      r.showOnLeaderboard ?? r.show_on_leaderboard ?? fallbackUser?.showOnLeaderboard ?? false,
    ),
    xp,
    tierLevel: tier.level,
    tierName: typeof r.tierName === 'string' ? r.tierName : tier.name,
    tier,
    nextTier,
    progressPct,
    xpToNextTier: nextTier ? Math.max(0, nextFloor - xp) : 0,
    counts,
    milestones,
    unreadNotifications: Math.max(0, Number(r.unreadNotifications ?? 0) || 0),
    rank: typeof r.rank === 'number' && Number.isFinite(r.rank) ? r.rank : null,
  };
}

export function mergeEngagementProfilesMonotonic(
  prev: EngagementProfile,
  incoming: EngagementProfile,
): EngagementProfile {
  // On explicit sign-out (authenticated user -> guest) or switching to a different userId,
  // do not carry over the previous authenticated user's progress.
  if (prev.userId && (!incoming.userId || incoming.userId !== prev.userId)) {
    return incoming;
  }

  const prevByKey = new Map<string, EngagementMilestone>();
  for (const m of prev.milestones) {
    prevByKey.set(m.key, m);
  }

  const seen = new Set<string>();
  const milestones: EngagementMilestone[] = incoming.milestones.map((incM) => {
    seen.add(incM.key);
    const prevM = prevByKey.get(incM.key);
    const count = Math.max(prevM?.count ?? 0, incM.count ?? 0);
    const completed = Boolean(prevM?.completed || incM.completed || count > 0);
    return {
      ...incM,
      completed,
      count: completed ? Math.max(1, count) : count,
    };
  });

  for (const prevM of prev.milestones) {
    if (!seen.has(prevM.key)) {
      milestones.push({ ...prevM });
    }
  }

  const counts: EngagementCounts = {
    explorations: Math.max(prev.counts.explorations, incoming.counts.explorations),
    validations: Math.max(prev.counts.validations, incoming.counts.validations),
    proposedFixes: Math.max(prev.counts.proposedFixes, incoming.counts.proposedFixes),
    acceptedFixes: Math.max(prev.counts.acceptedFixes, incoming.counts.acceptedFixes),
    feedbackSubmitted: Math.max(prev.counts.feedbackSubmitted, incoming.counts.feedbackSubmitted),
    feedbackActedOn: Math.max(prev.counts.feedbackActedOn, incoming.counts.feedbackActedOn),
  };

  const xp = Math.max(prev.xp, incoming.xp);
  const computedTier = computeTierFromMetrics(xp, counts);
  const tier = getTierDef(Math.max(prev.tierLevel, incoming.tierLevel, computedTier.level));
  const nextTier = ENGAGEMENT_TIERS.find((t) => t.level === tier.level + 1) ?? null;
  const currentFloor = tier.minXp;
  const nextFloor = nextTier ? nextTier.minXp : tier.minXp;
  const span = Math.max(1, nextFloor - currentFloor);
  const progressPct = nextTier
    ? Math.max(0, Math.min(100, Math.round(((xp - currentFloor) / span) * 100)))
    : 100;

  return {
    ...incoming,
    xp,
    tierLevel: tier.level,
    tierName: tier.name,
    tier,
    nextTier,
    progressPct,
    xpToNextTier: nextTier ? Math.max(0, nextFloor - xp) : 0,
    counts,
    milestones,
  };
}

function loadCachedSnapshot(): AuthEngagementSnapshot {
  const defaultEngagement = buildDefaultEngagementProfile();
  const base: AuthEngagementSnapshot = {
    initialized: false,
    loading: false,
    offline: false,
    authenticated: false,
    user: null,
    engagement: defaultEngagement,
    providers: { google: true, github: false, magicLink: false },
    unreadNotifications: 0,
    lastSyncedAt: null,
  };

  const raw = safeReadStorage(AUTH_ENGAGEMENT_CACHE_KEY);
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthEngagementSnapshot>;
    const user = normalizeUser(parsed.user);
    const engagement = normalizeEngagementProfile(parsed.engagement, user);
    return {
      ...base,
      authenticated: Boolean(parsed.authenticated && user && getAuthToken()),
      user: getAuthToken() ? user : null,
      engagement,
      providers: base.providers,
      unreadNotifications: Math.max(
        0,
        Number(parsed.unreadNotifications ?? engagement.unreadNotifications ?? 0) || 0,
      ),
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
    };
  } catch {
    return base;
  }
}

function persistSnapshot(snapshot: AuthEngagementSnapshot): void {
  try {
    safeWriteStorage(
      AUTH_ENGAGEMENT_CACHE_KEY,
      JSON.stringify({
        authenticated: snapshot.authenticated,
        user: snapshot.user,
        engagement: snapshot.engagement,
        providers: snapshot.providers,
        unreadNotifications: snapshot.unreadNotifications,
        lastSyncedAt: snapshot.lastSyncedAt,
      }),
    );
  } catch {
    // Ignore serialization errors
  }
}

let currentSnapshot: AuthEngagementSnapshot = loadCachedSnapshot();
const listeners = new Set<(snapshot: AuthEngagementSnapshot) => void>();

function emitSnapshot(next: Partial<AuthEngagementSnapshot>): AuthEngagementSnapshot {
  currentSnapshot = {
    ...currentSnapshot,
    ...next,
  };
  persistSnapshot(currentSnapshot);
  for (const listener of Array.from(listeners)) {
    try {
      listener(currentSnapshot);
    } catch {
      // Ignore subscriber callback errors
    }
  }
  return currentSnapshot;
}

export function getAuthEngagementSnapshot(): AuthEngagementSnapshot {
  return currentSnapshot;
}

export function subscribeAuthEngagement(
  listener: (snapshot: AuthEngagementSnapshot) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Returns true ONLY when the user is unauthenticated AND has not yet seen/dismissed
 * the one-time optional login prompt (`sb_first_action_login_prompted_v1 !== '1'`).
 */
export function shouldShowFirstActionLoginPrompt(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  if (currentSnapshot.authenticated || Boolean(getAuthToken())) return false;
  return safeReadStorage(FIRST_ACTION_LOGIN_PROMPTED_KEY) !== '1';
}

export function markFirstActionLoginPromptSeen(): void {
  safeWriteStorage(FIRST_ACTION_LOGIN_PROMPTED_KEY, '1');
}

function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...extra,
  };
  const token = getAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

let opsEngagementUnavailable = false;
let opsImprovementsUnavailable = false;
let opsCircuitBreakerBaseUrl: string | null = null;

function isEngagementApiPath(path: string): boolean {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return /^\/api\/(auth|engagement|notifications)(\/|\?|$)/.test(normalized);
}

function isImprovementsApiPath(path: string): boolean {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return /^\/api\/improvements(\/|\?|$)/.test(normalized);
}

export function isOpsEngagementUnavailable(): boolean {
  return opsEngagementUnavailable;
}

async function fetchOpsJson<T>(
  path: string,
  init?: RequestInit,
  timeoutMs = 10000,
): Promise<T> {
  const baseUrl = getOpsBaseUrl();
  if (opsCircuitBreakerBaseUrl !== baseUrl) {
    opsCircuitBreakerBaseUrl = baseUrl;
    opsEngagementUnavailable = false;
    opsImprovementsUnavailable = false;
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const isEngagementRoute = isEngagementApiPath(normalizedPath);
  const isImprovementsRoute = isImprovementsApiPath(normalizedPath);
  if (isEngagementRoute && opsEngagementUnavailable) {
    throw new Error('Engagement service unavailable in this session');
  }
  if (isImprovementsRoute && opsImprovementsUnavailable) {
    throw new Error('Improvements feed unavailable in this session');
  }

  const url = `${baseUrl}${normalizedPath}`;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0 ? globalThis.setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetch(url, {
      ...init,
      headers: buildAuthHeaders(
        init?.headers && !(init.headers instanceof Headers) && !Array.isArray(init.headers)
          ? (init.headers as Record<string, string>)
          : undefined,
      ),
      signal: controller ? controller.signal : init?.signal,
    });
    if (res.status === 404 && isEngagementRoute) {
      opsEngagementUnavailable = true;
      throw new Error('Engagement service unavailable (404)');
    }
    if (res.status === 404 && isImprovementsRoute) {
      opsImprovementsUnavailable = true;
      throw new Error('Improvements feed unavailable (404)');
    }
    const text = await res.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      const msg =
        parsed && typeof (parsed.message ?? parsed.error) === 'string'
          ? String(parsed.message ?? parsed.error)
          : `Request failed (${res.status})`;
      throw new Error(msg);
    }
    if (!parsed) {
      throw new Error('Unexpected empty response from server');
    }
    return parsed as unknown as T;
  } finally {
    if (timer !== null) {
      globalThis.clearTimeout(timer);
    }
  }
}

let inFlightMePromise: Promise<AuthMeResponse> | null = null;

export async function fetchAuthProviders(): Promise<AuthProvidersResponse> {
  try {
    const res = await fetchOpsJson<AuthProvidersResponse>('/api/auth/providers', undefined, 7000);
    const providers: AuthProvidersStatus = {
      google: Boolean(res?.providers?.google),
      github: Boolean(res?.providers?.github),
      magicLink: res?.providers?.magicLink !== false,
    };
    emitSnapshot({ providers });
    return {
      ok: true,
      providers,
      nativeCallbackScheme: res?.nativeCallbackScheme || 'sourcesbible://auth/callback',
      authOptional: res?.authOptional !== false,
    };
  } catch {
    return {
      ok: false,
      providers: currentSnapshot.providers,
      nativeCallbackScheme: 'sourcesbible://auth/callback',
      authOptional: true,
    };
  }
}

export async function fetchAuthMe(force = false): Promise<AuthMeResponse> {
  if (inFlightMePromise && !force) {
    return inFlightMePromise;
  }

  const run = async (): Promise<AuthMeResponse> => {
    const anonUid = getEngagementAnonUid();
    emitSnapshot({ loading: true });
    try {
      const raw = await fetchOpsJson<{
        ok: boolean;
        authenticated?: boolean;
        user?: unknown;
        engagement?: unknown;
      }>(`/api/auth/me?anonUid=${encodeURIComponent(anonUid)}`);

      const authenticated = Boolean(raw.authenticated);
      if (!authenticated && getAuthToken()) {
        // Server rejected/expired token
        setAuthToken(null);
      }

      const user = authenticated ? normalizeUser(raw.user) : null;
      if (user?.displayName && !getStoredContributorName()) {
        setStoredContributorName(user.displayName);
      }
      const serverEngagement = normalizeEngagementProfile(raw.engagement, user);
      const engagement = mergeEngagementProfilesMonotonic(
        currentSnapshot.engagement,
        serverEngagement,
      );

      emitSnapshot({
        initialized: true,
        loading: false,
        offline: false,
        authenticated: Boolean(authenticated && user),
        user,
        engagement,
        unreadNotifications: engagement.unreadNotifications,
        lastSyncedAt: Date.now(),
      });

      return {
        ok: Boolean(raw.ok),
        authenticated: Boolean(authenticated && user),
        user,
        engagement,
      };
    } catch {
      const fallback = emitSnapshot({
        initialized: true,
        loading: false,
        offline: true,
      });
      return {
        ok: false,
        authenticated: fallback.authenticated,
        user: fallback.user,
        engagement: fallback.engagement,
        offline: true,
      };
    } finally {
      inFlightMePromise = null;
    }
  };

  inFlightMePromise = run();
  return inFlightMePromise;
}

export function getOAuthStartUrl(
  provider: 'google' | 'github',
  redirectUrl?: string,
): string {
  const baseUrl = getOpsBaseUrl();
  const anonUid = getEngagementAnonUid();
  const targetRedirect =
    redirectUrl ??
    (typeof window !== 'undefined' ? window.location.href : 'https://sources-bible.pages.dev/');
  const params = new URLSearchParams({
    redirect: targetRedirect,
    anonUid,
    platform: 'web',
  });
  return `${baseUrl}/api/auth/start/${encodeURIComponent(provider)}?${params.toString()}`;
}

export function startOAuthLogin(
  provider: 'google' | 'github',
  redirectUrl?: string,
): void {
  if (typeof window === 'undefined') return;
  const startUrl = getOAuthStartUrl(provider, redirectUrl);
  window.location.assign(startUrl);
}

export async function requestMagicLink(
  email: string,
  displayName?: string,
  redirectUrl?: string,
): Promise<MagicLinkResponse> {
  const cleanEmail = email.trim();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      ok: false,
      error: 'Please enter a valid email address.',
    };
  }

  const anonUid = getEngagementAnonUid();
  const targetRedirect =
    redirectUrl ??
    (typeof window !== 'undefined' ? window.location.href : 'https://sources-bible.pages.dev/');

  try {
    const res = await fetchOpsJson<MagicLinkResponse>('/api/auth/magic-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: cleanEmail,
        ...(displayName && displayName.trim() ? { displayName: displayName.trim() } : {}),
        redirectUrl: targetRedirect,
        anonUid,
        platform: 'web',
      }),
    });
    return {
      ok: Boolean(res.ok),
      sent: Boolean(res.sent ?? res.ok),
      email: res.email ?? cleanEmail,
      message: res.message,
      error: res.error,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to send sign-in link right now.',
    };
  }
}

export async function logoutSession(): Promise<void> {
  try {
    if (getAuthToken()) {
      await fetchOpsJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, 6000);
    }
  } catch {
    // Proceed with local sign-out even if network fails
  } finally {
    setAuthToken(null);
    emitSnapshot({
      authenticated: false,
      user: null,
      engagement: buildDefaultEngagementProfile({ userId: null }),
      unreadNotifications: 0,
    });
    void fetchAuthMe(true);
  }
}

export async function updateAuthProfile(patch: {
  displayName?: string;
  showOnLeaderboard?: boolean;
}): Promise<AuthProfileUpdateResponse> {
  const anonUid = getEngagementAnonUid();
  const cleanedName =
    patch.displayName !== undefined ? sanitizeContributorName(patch.displayName) : undefined;

  if (patch.displayName !== undefined && (!cleanedName || cleanedName.length < 2)) {
    return {
      ok: false,
      user: currentSnapshot.user,
      engagement: currentSnapshot.engagement,
      error: 'Please enter at least 2 characters for your display name.',
    };
  }

  if (cleanedName) {
    setStoredContributorName(cleanedName);
  }

  // Optimistic local update
  const prevEngagement = currentSnapshot.engagement;
  const optimisticUser = currentSnapshot.user
    ? {
        ...currentSnapshot.user,
        ...(cleanedName ? { displayName: cleanedName } : {}),
        ...(patch.showOnLeaderboard !== undefined
          ? { showOnLeaderboard: patch.showOnLeaderboard }
          : {}),
      }
    : null;
  const optimisticEngagement: EngagementProfile = {
    ...prevEngagement,
    ...(cleanedName ? { displayName: cleanedName } : {}),
    ...(patch.showOnLeaderboard !== undefined
      ? { showOnLeaderboard: patch.showOnLeaderboard }
      : {}),
  };

  emitSnapshot({
    user: optimisticUser,
    engagement: optimisticEngagement,
  });

  try {
    const res = await fetchOpsJson<{
      ok: boolean;
      user?: unknown;
      engagement?: unknown;
      error?: string;
    }>('/api/auth/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(cleanedName ? { displayName: cleanedName } : {}),
        ...(patch.showOnLeaderboard !== undefined
          ? { showOnLeaderboard: patch.showOnLeaderboard }
          : {}),
        anonUid,
      }),
    });

    const user = res.user ? normalizeUser(res.user) : optimisticUser;
    const engagement = res.engagement
      ? mergeEngagementProfilesMonotonic(
          currentSnapshot.engagement,
          normalizeEngagementProfile(res.engagement, user),
        )
      : currentSnapshot.engagement;

    emitSnapshot({
      offline: false,
      user,
      engagement,
      lastSyncedAt: Date.now(),
    });

    return {
      ok: Boolean(res.ok),
      user,
      engagement,
      error: res.error,
    };
  } catch (err) {
    emitSnapshot({ offline: true });
    return {
      ok: false,
      user: optimisticUser,
      engagement: optimisticEngagement,
      error: err instanceof Error ? err.message : 'Could not update profile right now.',
    };
  }
}

export function applyOptimisticEngagementEvent(
  prev: EngagementProfile,
  eventKey: string,
): EngagementProfile {
  const canonicalKey = eventKey === 'propose_fix' ? 'propose_mapping_fix' : eventKey;
  const milestoneKey = canonicalKey === 'approve_clean_verse' ? 'validate_word' : canonicalKey;
  const milestones = prev.milestones.map((m) => ({ ...m }));
  const target = milestones.find((m) => m.key === milestoneKey);
  const isOneTime = canonicalKey in ONE_TIME_MILESTONE_XP;

  if (isOneTime && target?.completed) {
    return prev;
  }

  const awardedXp =
    ONE_TIME_MILESTONE_XP[canonicalKey] ?? REPEATABLE_EVENT_XP[canonicalKey] ?? 10;

  if (target) {
    target.completed = true;
    target.count += 1;
  }

  const counts: EngagementCounts = { ...prev.counts };
  if (isOneTime) {
    counts.explorations += 1;
  } else if (canonicalKey === 'validate_word' || canonicalKey === 'approve_clean_verse') {
    counts.validations += 1;
  } else if (canonicalKey === 'propose_mapping_fix') {
    counts.proposedFixes += 1;
  } else if (canonicalKey === 'mapping_accepted') {
    counts.acceptedFixes += 1;
  } else if (canonicalKey === 'submit_feedback') {
    counts.feedbackSubmitted += 1;
  } else if (canonicalKey === 'feedback_acted_on') {
    counts.feedbackActedOn += 1;
  }

  const nextXp = prev.xp + awardedXp;
  return buildDefaultEngagementProfile({
    ...prev,
    xp: nextXp,
    counts,
    milestones,
  });
}

export async function fetchEngagementMe(): Promise<EngagementProfile> {
  const anonUid = getEngagementAnonUid();
  try {
    const raw = await fetchOpsJson<{ ok: boolean; engagement?: unknown } | Record<string, unknown>>(
      `/api/engagement/me?anonUid=${encodeURIComponent(anonUid)}`,
    );
    const engagementPayload =
      raw && typeof raw === 'object' && 'engagement' in raw && raw.engagement
        ? raw.engagement
        : raw;
    const serverEngagement = normalizeEngagementProfile(engagementPayload, currentSnapshot.user);
    const engagement = mergeEngagementProfilesMonotonic(
      currentSnapshot.engagement,
      serverEngagement,
    );
    emitSnapshot({
      initialized: true,
      offline: false,
      engagement,
      unreadNotifications: engagement.unreadNotifications,
      lastSyncedAt: Date.now(),
    });
    return engagement;
  } catch {
    emitSnapshot({ initialized: true, offline: true });
    return currentSnapshot.engagement;
  }
}

export async function trackEngagementEvent(
  eventKey: EngagementEventKey | string,
  meta?: Record<string, unknown>,
  eventType?: string,
): Promise<EngagementProfile> {
  const canonicalKey = eventKey === 'propose_fix' ? 'propose_mapping_fix' : eventKey;
  const anonUid = getEngagementAnonUid();
  const displayName =
    currentSnapshot.user?.displayName ?? getStoredContributorName() ?? undefined;

  const optimistic = applyOptimisticEngagementEvent(currentSnapshot.engagement, canonicalKey);
  emitSnapshot({ engagement: optimistic });

  try {
    const raw = await fetchOpsJson<{
      ok: boolean;
      engagement?: unknown;
      unreadNotifications?: number;
    }>('/api/engagement/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        anonUid,
        eventKey: canonicalKey,
        eventType: eventType ?? (canonicalKey in ONE_TIME_MILESTONE_XP ? 'milestone' : 'contribution'),
        ...(meta ? { meta } : {}),
        ...(displayName ? { displayName } : {}),
      }),
    });

    const engagement = raw.engagement
      ? mergeEngagementProfilesMonotonic(
          currentSnapshot.engagement,
          normalizeEngagementProfile(raw.engagement, currentSnapshot.user),
        )
      : currentSnapshot.engagement;

    emitSnapshot({
      initialized: true,
      offline: false,
      engagement,
      unreadNotifications:
        typeof raw.unreadNotifications === 'number'
          ? raw.unreadNotifications
          : engagement.unreadNotifications,
      lastSyncedAt: Date.now(),
    });
    return engagement;
  } catch {
    emitSnapshot({ offline: true });
    return optimistic;
  }
}

function normalizeLeaderboardEntry(
  raw: unknown,
  index: number,
  selfIds?: { actorUid?: string; userId?: string | null },
  allowZeroRank = false,
): LeaderboardEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const xp = Math.max(0, Number(r.xp ?? 0) || 0);
  const acceptedFixesCount =
    Number(
      r.acceptedFixesCount ??
        r.accepted_fixes_count ??
        r.acceptedFixes ??
        r.acceptedMappings ??
        r.proposalsCount ??
        0,
    ) || 0;
  const feedbackActedOnCount =
    Number(
      r.feedbackActedOnCount ??
        r.feedback_acted_on_count ??
        r.feedbackActedOn ??
        0,
    ) || 0;
  const validationsCount =
    Number(
      r.validationsCount ??
        r.validations_count ??
        r.validations ??
        r.verificationsCount ??
        0,
    ) || 0;

  const tierObj =
    r.tier && typeof r.tier === 'object' ? (r.tier as Record<string, unknown>) : null;
  const rawTierLevel = Number(r.tierLevel ?? r.tier_level ?? tierObj?.level ?? 0);
  const tier =
    Number.isFinite(rawTierLevel) && rawTierLevel >= 1 && rawTierLevel <= 5
      ? getTierDef(Math.floor(rawTierLevel))
      : computeTierFromMetrics(xp, {
          acceptedFixes: acceptedFixesCount,
          feedbackActedOn: feedbackActedOnCount,
          validations: validationsCount,
        });
  const tierName =
    typeof r.tierName === 'string' && r.tierName.trim()
      ? r.tierName.trim()
      : typeof tierObj?.name === 'string' && tierObj.name.trim()
        ? tierObj.name.trim()
        : tier.name;

  const actorUid = String(r.actorUid ?? r.actor_uid ?? r.voterUid ?? r.id ?? '');
  const userId =
    typeof (r.userId ?? r.user_id) === 'string'
      ? String(r.userId ?? r.user_id)
      : null;

  const rawShow = r.showOnLeaderboard ?? r.show_on_leaderboard;
  const rawAnon = r.isAnonymous ?? r.is_anonymous;
  const showOnLeaderboard =
    typeof rawShow === 'boolean'
      ? rawShow
      : typeof rawAnon === 'boolean'
        ? !rawAnon
        : true;
  const isAnonymous =
    typeof rawAnon === 'boolean' ? rawAnon : !showOnLeaderboard;

  const isSelf =
    Boolean(r.isSelf ?? r.is_self) ||
    Boolean(
      selfIds &&
        ((selfIds.userId &&
          (userId === selfIds.userId || r.id === selfIds.userId)) ||
          (selfIds.actorUid &&
            (actorUid === selfIds.actorUid || r.id === selfIds.actorUid))),
    );

  const rawDisplayName = r.displayName ?? r.display_name;
  const displayName =
    typeof rawDisplayName === 'string' && rawDisplayName.trim()
      ? rawDisplayName.trim()
      : isAnonymous
        ? `Anonymous ${tierName}`
        : 'Contributor';

  const rawRank = Number(r.rank);
  const rank =
    Number.isFinite(rawRank) && (rawRank > 0 || (allowZeroRank && rawRank === 0))
      ? Math.floor(rawRank)
      : allowZeroRank
        ? 0
        : index + 1;

  const rawAvatar = r.avatarUrl ?? r.avatar_url;
  const avatarUrl =
    !isAnonymous && typeof rawAvatar === 'string' && rawAvatar.trim()
      ? rawAvatar.trim()
      : null;

  return {
    rank,
    actorUid,
    userId,
    displayName,
    avatarUrl,
    xp,
    tierLevel: tier.level,
    tierName,
    acceptedFixesCount,
    feedbackActedOnCount,
    validationsCount,
    isSelf,
    isAnonymous,
    showOnLeaderboard,
  };
}

export async function fetchLeaderboard(limit = 30): Promise<LeaderboardResponse> {
  const anonUid = getEngagementAnonUid();
  const selfIds = {
    actorUid: anonUid,
    userId: currentSnapshot.user?.id ?? currentSnapshot.engagement.userId,
  };
  try {
    const raw = await fetchOpsJson<{
      ok: boolean;
      entries?: unknown[];
      leaderboard?: unknown[];
      self?: unknown;
      totalOptedIn?: number;
      total_opted_in?: number;
      totalParticipants?: number;
      total_participants?: number;
    }>(`/api/engagement/leaderboard?anonUid=${encodeURIComponent(anonUid)}&limit=${limit}`);

    const rawList = Array.isArray(raw.entries)
      ? raw.entries
      : Array.isArray(raw.leaderboard)
        ? raw.leaderboard
        : [];
    const entries = rawList
      .map((item, idx) => normalizeLeaderboardEntry(item, idx, selfIds, false))
      .filter((item): item is LeaderboardEntry => Boolean(item));

    const selfNorm = raw.self
      ? normalizeLeaderboardEntry(raw.self, 0, selfIds, true)
      : null;
    const snap = currentSnapshot.engagement;
    const selfShowOnLeaderboard = Boolean(
      (raw.self && typeof raw.self === 'object'
        ? (raw.self as Record<string, unknown>).showOnLeaderboard ??
          (raw.self as Record<string, unknown>).show_on_leaderboard
        : undefined) ??
        selfNorm?.showOnLeaderboard ??
        snap.showOnLeaderboard,
    );
    const selfIsAnonymous =
      selfNorm?.isAnonymous ?? !selfShowOnLeaderboard;
    const self: LeaderboardEntry & { showOnLeaderboard: boolean } = {
      rank: selfNorm?.rank ?? snap.rank ?? 0,
      actorUid: selfNorm?.actorUid || snap.actorUid,
      userId: selfNorm?.userId ?? snap.userId,
      displayName: selfNorm?.displayName || snap.displayName,
      avatarUrl: selfNorm?.avatarUrl ?? currentSnapshot.user?.avatarUrl ?? null,
      xp: selfNorm?.xp ?? snap.xp,
      tierLevel: selfNorm?.tierLevel ?? snap.tierLevel,
      tierName: selfNorm?.tierName ?? snap.tierName,
      acceptedFixesCount: selfNorm?.acceptedFixesCount ?? snap.counts.acceptedFixes,
      feedbackActedOnCount: selfNorm?.feedbackActedOnCount ?? snap.counts.feedbackActedOn,
      validationsCount: selfNorm?.validationsCount ?? snap.counts.validations,
      isSelf: true,
      isAnonymous: selfIsAnonymous,
      showOnLeaderboard: selfShowOnLeaderboard,
    };

    const rawTotalParticipants = Number(
      raw.totalParticipants ?? raw.total_participants,
    );
    const totalParticipants =
      Number.isFinite(rawTotalParticipants) && rawTotalParticipants >= 0
        ? Math.floor(rawTotalParticipants)
        : entries.length;

    const rawTotalOptedIn = Number(raw.totalOptedIn ?? raw.total_opted_in);
    const computedOptedIn = entries.filter(
      (entry) => !entry.isAnonymous && entry.showOnLeaderboard !== false,
    ).length;
    const totalOptedIn =
      Number.isFinite(rawTotalOptedIn) && rawTotalOptedIn >= 0
        ? Math.floor(rawTotalOptedIn)
        : computedOptedIn;

    const result: LeaderboardResponse = {
      ok: Boolean(raw.ok),
      entries,
      self,
      totalOptedIn,
      totalParticipants,
    };
    safeWriteStorage(LEADERBOARD_CACHE_KEY, JSON.stringify(result));
    return result;
  } catch {
    const cachedRaw = safeReadStorage(LEADERBOARD_CACHE_KEY);
    if (cachedRaw) {
      try {
        const parsed = JSON.parse(cachedRaw) as LeaderboardResponse;
        const cachedEntries = Array.isArray(parsed.entries)
          ? parsed.entries
              .map((item, idx) => normalizeLeaderboardEntry(item, idx, selfIds, false))
              .filter((item): item is LeaderboardEntry => Boolean(item))
          : [];
        return {
          ...parsed,
          entries: cachedEntries,
          totalParticipants:
            typeof parsed.totalParticipants === 'number'
              ? parsed.totalParticipants
              : cachedEntries.length,
          offline: true,
        };
      } catch {
        // Fallback below
      }
    }
    const snap = currentSnapshot.engagement;
    return {
      ok: false,
      offline: true,
      entries: [],
      totalOptedIn: 0,
      totalParticipants: 0,
      self: {
        rank: snap.rank ?? 0,
        actorUid: snap.actorUid,
        userId: snap.userId,
        displayName: snap.displayName,
        avatarUrl: currentSnapshot.user?.avatarUrl ?? null,
        xp: snap.xp,
        tierLevel: snap.tierLevel,
        tierName: snap.tierName,
        acceptedFixesCount: snap.counts.acceptedFixes,
        feedbackActedOnCount: snap.counts.feedbackActedOn,
        validationsCount: snap.counts.validations,
        isSelf: true,
        isAnonymous: !snap.showOnLeaderboard,
        showOnLeaderboard: snap.showOnLeaderboard,
      },
    };
  }
}

function normalizeNotification(raw: unknown): EngagementNotification | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!r.id) return null;
  return {
    id: String(r.id),
    kind: String(r.kind ?? 'system'),
    title: String(r.title ?? 'Archive Update'),
    body: String(r.body ?? ''),
    deepLink:
      typeof (r.deepLink ?? r.deep_link) === 'string' && String(r.deepLink ?? r.deep_link).trim()
        ? String(r.deepLink ?? r.deep_link).trim()
        : null,
    relatedId:
      typeof (r.relatedId ?? r.related_id) === 'string'
        ? String(r.relatedId ?? r.related_id)
        : null,
    xpAwarded: Math.max(0, Number(r.xpAwarded ?? r.xp_awarded ?? 0) || 0),
    isRead: Boolean(r.isRead ?? r.is_read ?? false),
    createdAt: String(r.createdAt ?? r.created_at ?? new Date().toISOString()),
  };
}

export async function fetchNotifications(limit = 40): Promise<NotificationsResponse> {
  const anonUid = getEngagementAnonUid();
  try {
    const raw = await fetchOpsJson<{
      ok: boolean;
      unreadCount?: number;
      notifications?: unknown[];
    }>(`/api/notifications?anonUid=${encodeURIComponent(anonUid)}&limit=${limit}`);

    const notifications = (Array.isArray(raw.notifications) ? raw.notifications : [])
      .map(normalizeNotification)
      .filter((item): item is EngagementNotification => Boolean(item));

    const unreadCount =
      typeof raw.unreadCount === 'number'
        ? Math.max(0, raw.unreadCount)
        : notifications.filter((n) => !n.isRead).length;

    emitSnapshot({
      offline: false,
      unreadNotifications: unreadCount,
      engagement: {
        ...currentSnapshot.engagement,
        unreadNotifications: unreadCount,
      },
    });

    const result: NotificationsResponse = {
      ok: Boolean(raw.ok),
      unreadCount,
      notifications,
    };
    safeWriteStorage(NOTIFICATIONS_CACHE_KEY, JSON.stringify(result));
    return result;
  } catch {
    const cachedRaw = safeReadStorage(NOTIFICATIONS_CACHE_KEY);
    if (cachedRaw) {
      try {
        const parsed = JSON.parse(cachedRaw) as NotificationsResponse;
        return { ...parsed, offline: true };
      } catch {
        // Fallback below
      }
    }
    return {
      ok: false,
      offline: true,
      unreadCount: currentSnapshot.unreadNotifications,
      notifications: [],
    };
  }
}

export async function markNotificationRead(
  id: string,
): Promise<{ ok: boolean; unreadCount: number }> {
  const anonUid = getEngagementAnonUid();
  const nextUnread = Math.max(0, currentSnapshot.unreadNotifications - 1);
  emitSnapshot({
    unreadNotifications: nextUnread,
    engagement: {
      ...currentSnapshot.engagement,
      unreadNotifications: nextUnread,
    },
  });

  try {
    const res = await fetchOpsJson<{ ok: boolean; unreadCount?: number }>(
      '/api/notifications/read',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, anonUid }),
      },
    );
    const serverUnread =
      typeof res.unreadCount === 'number' ? Math.max(0, res.unreadCount) : nextUnread;
    emitSnapshot({
      unreadNotifications: serverUnread,
      engagement: {
        ...currentSnapshot.engagement,
        unreadNotifications: serverUnread,
      },
    });
    return { ok: Boolean(res.ok), unreadCount: serverUnread };
  } catch {
    return { ok: false, unreadCount: nextUnread };
  }
}

export async function markAllNotificationsRead(): Promise<{ ok: boolean; unreadCount: number }> {
  const anonUid = getEngagementAnonUid();
  emitSnapshot({
    unreadNotifications: 0,
    engagement: {
      ...currentSnapshot.engagement,
      unreadNotifications: 0,
    },
  });

  try {
    const res = await fetchOpsJson<{ ok: boolean; unreadCount?: number }>(
      '/api/notifications/read-all',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anonUid }),
      },
    );
    return { ok: Boolean(res.ok), unreadCount: 0 };
  } catch {
    return { ok: false, unreadCount: 0 };
  }
}

type LocalLikeMap = Record<string, { liked: boolean; likeCount: number }>;

function readLocalLikesMap(): LocalLikeMap {
  const raw = safeReadStorage(IMPROVEMENTS_LIKES_LOCAL_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as LocalLikeMap) : {};
  } catch {
    return {};
  }
}

function writeLocalLikesMap(map: LocalLikeMap): void {
  safeWriteStorage(IMPROVEMENTS_LIKES_LOCAL_KEY, JSON.stringify(map));
}

const FALLBACK_IMPROVEMENT_ITEMS: ImprovementFeedItem[] = [
  {
    id: 'commit:web:8ba40a6',
    kind: 'app_commit',
    category: 'app',
    title: 'Fix English/Spanish language persistence & Brave browser intro toggle',
    summary:
      'Persists English and Spanish language selections cleanly across sessions and fixes the intro overlay toggle in Brave.',
    book: null,
    chapter: null,
    verse: null,
    verseRef: null,
    manuscript: null,
    manuscriptId: null,
    manuscriptName: null,
    wordText: null,
    campaignId: null,
    needsSecondWitness: false,
    deepLink: null,
    reviewDeepLink: null,
    itemDeepLink: '?improvements=1&item=commit%3Aweb%3A8ba40a6',
    githubUrl: 'https://github.com/joeyspinny/SOURCES-Bible-Web/commit/8ba40a6',
    prNumber: null,
    commitSha: '8ba40a6',
    repoName: 'Web',
    authorName: 'SOURCES Team',
    authorIsPublic: true,
    authorTier: null,
    authorTierName: null,
    likeCount: 0,
    likedByMe: false,
    createdAt: '2026-12-26T16:10:00Z',
  },
  {
    id: 'pr:web:15',
    kind: 'pull_request',
    category: 'app',
    title: 'PR #15: Client TTL cache, request dedup, and bounded polling',
    summary:
      'Deduplicates overlapping manuscript and campaign requests with a client-side TTL cache and bounded polling.',
    book: null,
    chapter: null,
    verse: null,
    verseRef: null,
    manuscript: null,
    manuscriptId: null,
    manuscriptName: null,
    wordText: null,
    campaignId: null,
    needsSecondWitness: false,
    deepLink: null,
    reviewDeepLink: null,
    itemDeepLink: '?improvements=1&item=pr%3Aweb%3A15',
    githubUrl: 'https://github.com/joeyspinny/SOURCES-Bible-Web/pull/15',
    prNumber: 15,
    commitSha: null,
    repoName: 'Web',
    authorName: 'SOURCES Team',
    authorIsPublic: true,
    authorTier: null,
    authorTierName: null,
    likeCount: 0,
    likedByMe: false,
    createdAt: '2026-12-24T18:00:00Z',
  },
  {
    id: 'pr:web:13',
    kind: 'pull_request',
    category: 'app',
    title: 'PR #13: Spanish translations + EN/ES language switcher',
    summary:
      'Adds full Spanish localization across the reader, manuscript catalog, and validation workspace with a quick EN/ES switcher.',
    book: null,
    chapter: null,
    verse: null,
    verseRef: null,
    manuscript: null,
    manuscriptId: null,
    manuscriptName: null,
    wordText: null,
    campaignId: null,
    needsSecondWitness: false,
    deepLink: null,
    reviewDeepLink: null,
    itemDeepLink: '?improvements=1&item=pr%3Aweb%3A13',
    githubUrl: 'https://github.com/joeyspinny/SOURCES-Bible-Web/pull/13',
    prNumber: 13,
    commitSha: null,
    repoName: 'Web',
    authorName: 'SOURCES Team',
    authorIsPublic: true,
    authorTier: null,
    authorTierName: null,
    likeCount: 0,
    likedByMe: false,
    createdAt: '2026-12-23T18:00:00Z',
  },
  {
    id: 'pr:web:9',
    kind: 'pull_request',
    category: 'app',
    title: 'PR #9: Scripture Pixels v1.1.0 word-level ink alignment flywheel',
    summary:
      'Launches word-level manuscript bounding-box verification, 2nd-witness consensus, and open CC0 .spix.json patch export.',
    book: null,
    chapter: null,
    verse: null,
    verseRef: null,
    manuscript: null,
    manuscriptId: null,
    manuscriptName: null,
    wordText: null,
    campaignId: null,
    needsSecondWitness: false,
    deepLink: null,
    reviewDeepLink: null,
    itemDeepLink: '?improvements=1&item=pr%3Aweb%3A9',
    githubUrl: 'https://github.com/joeyspinny/SOURCES-Bible-Web/pull/9',
    prNumber: 9,
    commitSha: null,
    repoName: 'Web',
    authorName: 'SOURCES Team',
    authorIsPublic: true,
    authorTier: null,
    authorTierName: null,
    likeCount: 0,
    likedByMe: false,
    createdAt: '2026-12-21T18:00:00Z',
  },
];

function normalizeImprovementFeedItem(raw: unknown): ImprovementFeedItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : '';
  if (!id) return null;

  const kind = String(r.kind ?? 'app_release');
  const category: 'mapping' | 'app' =
    r.category === 'mapping' || r.category === 'app'
      ? r.category
      : kind === 'mapping_proposed' || kind === 'mapping_shipped'
        ? 'mapping'
        : 'app';
  const needsSecondWitness = Boolean(
    r.needsSecondWitness ?? r.needs_second_witness ?? kind === 'mapping_proposed',
  );
  const authorIsPublic = Boolean(r.authorIsPublic ?? r.author_is_public);
  const rawAuthorName =
    typeof (r.authorName ?? r.author_name) === 'string'
      ? String(r.authorName ?? r.author_name).trim()
      : '';
  const authorName = authorIsPublic && rawAuthorName ? rawAuthorName : null;

  const book = typeof r.book === 'string' && r.book.trim() ? r.book.trim() : null;
  const chapterRaw = Number(r.chapter);
  const verseRaw = Number(r.verse);
  const chapter = Number.isFinite(chapterRaw) && chapterRaw > 0 ? Math.floor(chapterRaw) : null;
  const verse = Number.isFinite(verseRaw) && verseRaw > 0 ? Math.floor(verseRaw) : null;
  const rawVerseRef =
    typeof (r.verseRef ?? r.verse_ref) === 'string' && String(r.verseRef ?? r.verse_ref).trim()
      ? String(r.verseRef ?? r.verse_ref).trim()
      : book && chapter && verse
        ? `${book} ${chapter}:${verse}`
        : null;

  const manuscriptId =
    typeof (r.manuscriptId ?? r.manuscript_id) === 'string' &&
    String(r.manuscriptId ?? r.manuscript_id).trim()
      ? String(r.manuscriptId ?? r.manuscript_id).trim()
      : null;
  const manuscriptName =
    typeof (r.manuscriptName ?? r.manuscript_name ?? r.manuscript) === 'string' &&
    String(r.manuscriptName ?? r.manuscript_name ?? r.manuscript).trim()
      ? String(r.manuscriptName ?? r.manuscript_name ?? r.manuscript).trim()
      : null;
  const wordText =
    typeof (r.wordText ?? r.word_text) === 'string' &&
    String(r.wordText ?? r.word_text).trim()
      ? String(r.wordText ?? r.word_text).trim()
      : null;

  const deepLink =
    typeof (r.deepLink ?? r.deep_link) === 'string' && String(r.deepLink ?? r.deep_link).trim()
      ? String(r.deepLink ?? r.deep_link).trim()
      : null;
  const reviewDeepLink =
    typeof (r.reviewDeepLink ?? r.review_deep_link) === 'string' &&
    String(r.reviewDeepLink ?? r.review_deep_link).trim()
      ? String(r.reviewDeepLink ?? r.review_deep_link).trim()
      : needsSecondWitness
        ? deepLink
        : null;
  const itemDeepLink =
    typeof (r.itemDeepLink ?? r.item_deep_link) === 'string' &&
    String(r.itemDeepLink ?? r.item_deep_link).trim()
      ? String(r.itemDeepLink ?? r.item_deep_link).trim()
      : `?improvements=1&item=${encodeURIComponent(id)}`;

  const githubUrl =
    typeof (r.githubUrl ?? r.github_url) === 'string' && String(r.githubUrl ?? r.github_url).trim()
      ? String(r.githubUrl ?? r.github_url).trim()
      : null;
  const prNumberRaw = Number(r.prNumber ?? r.pr_number);
  const prNumber = Number.isFinite(prNumberRaw) && prNumberRaw > 0 ? Math.floor(prNumberRaw) : null;
  const commitSha =
    typeof (r.commitSha ?? r.commit_sha) === 'string' && String(r.commitSha ?? r.commit_sha).trim()
      ? String(r.commitSha ?? r.commit_sha).trim()
      : null;
  const repoName =
    typeof (r.repoName ?? r.repo_name) === 'string' && String(r.repoName ?? r.repo_name).trim()
      ? String(r.repoName ?? r.repo_name).trim()
      : null;

  const rawTier =
    authorIsPublic &&
    typeof (r.authorTier ?? r.authorTierName ?? r.author_tier_name) === 'string' &&
    String(r.authorTier ?? r.authorTierName ?? r.author_tier_name).trim()
      ? String(r.authorTier ?? r.authorTierName ?? r.author_tier_name).trim()
      : null;

  return {
    id,
    kind,
    category,
    title: String(r.title ?? 'Archive Improvement'),
    summary: String(r.summary ?? r.description ?? ''),
    book,
    chapter,
    verse,
    verseRef: rawVerseRef,
    manuscript: manuscriptName,
    manuscriptId,
    manuscriptName,
    wordText,
    campaignId:
      typeof (r.campaignId ?? r.campaign_id) === 'string' &&
      String(r.campaignId ?? r.campaign_id).trim()
        ? String(r.campaignId ?? r.campaign_id).trim()
        : null,
    needsSecondWitness,
    deepLink,
    reviewDeepLink,
    itemDeepLink,
    githubUrl,
    prNumber,
    commitSha,
    repoName,
    authorName,
    authorIsPublic: Boolean(authorIsPublic && authorName),
    authorTier: rawTier,
    authorTierName: rawTier,
    likeCount: Math.max(0, Number(r.likeCount ?? r.like_count ?? 0) || 0),
    likedByMe: Boolean(r.likedByMe ?? r.liked_by_me ?? false),
    createdAt: String(r.createdAt ?? r.created_at ?? new Date().toISOString()),
  };
}

function normalizeFeedFilter(filter: ImprovementFeedFilter): 'all' | 'app' | 'mappings' | 'needs_review' {
  if (filter === 'product' || filter === 'app') return 'app';
  if (filter === 'mappings' || filter === 'needs_review') return filter;
  return 'all';
}

function filterImprovementItems(
  items: ImprovementFeedItem[],
  filter: ImprovementFeedFilter,
): ImprovementFeedItem[] {
  const normalized = normalizeFeedFilter(filter);
  if (normalized === 'needs_review') {
    return items.filter((item) => item.needsSecondWitness);
  }
  if (normalized === 'mappings') {
    return items.filter(
      (item) =>
        item.category === 'mapping' ||
        item.kind === 'mapping_proposed' ||
        item.kind === 'mapping_shipped',
    );
  }
  if (normalized === 'app') {
    return items.filter(
      (item) =>
        item.category === 'app' ||
        item.kind === 'feedback_shipped' ||
        item.kind === 'pull_request' ||
        item.kind === 'app_commit' ||
        item.kind === 'app_release',
    );
  }
  return items;
}

function sortImprovementItems(
  items: ImprovementFeedItem[],
  sort: ImprovementFeedSort = 'newest',
): ImprovementFeedItem[] {
  const copy = [...items];
  copy.sort((a, b) => {
    if (sort === 'most_liked') {
      if (b.likeCount !== a.likeCount) return b.likeCount - a.likeCount;
    } else if (sort === 'needs_review') {
      if (a.needsSecondWitness !== b.needsSecondWitness) {
        return a.needsSecondWitness ? -1 : 1;
      }
    }
    const ta = Date.parse(a.createdAt) || 0;
    const tb = Date.parse(b.createdAt) || 0;
    return tb - ta;
  });
  return copy;
}

function ensureHighlightedItemInList(
  fullPool: ImprovementFeedItem[],
  sliced: ImprovementFeedItem[],
  itemId?: string | null,
): ImprovementFeedItem[] {
  if (!itemId) return sliced;
  if (sliced.some((item) => item.id === itemId)) return sliced;
  const match = fullPool.find((item) => item.id === itemId);
  if (!match) return sliced;
  return [match, ...sliced.slice(0, Math.max(0, sliced.length - 1))];
}

function updateCachedFeedLike(itemId: string, liked: boolean, likeCount: number): void {
  const cachedRaw = safeReadStorage(IMPROVEMENTS_FEED_CACHE_KEY);
  if (!cachedRaw) return;
  try {
    const parsed = JSON.parse(cachedRaw) as ImprovementFeedResponse;
    if (!parsed || !Array.isArray(parsed.items)) return;
    let deltaTotal = 0;
    const nextItems = parsed.items.map((item) => {
      if (item.id !== itemId) return item;
      deltaTotal = likeCount - item.likeCount;
      return { ...item, likedByMe: liked, likeCount };
    });
    const nextStats: ImprovementFeedStats = {
      ...parsed.stats,
      totalLikes: Math.max(0, (parsed.stats?.totalLikes ?? 0) + deltaTotal),
    };
    safeWriteStorage(
      IMPROVEMENTS_FEED_CACHE_KEY,
      JSON.stringify({ ...parsed, stats: nextStats, items: nextItems }),
    );
  } catch {
    // Ignore cache update error
  }
}

export async function fetchImprovementsFeed(
  filter: ImprovementFeedFilter = 'all',
  limit = 40,
  options?: { sort?: ImprovementFeedSort; itemId?: string | null },
): Promise<ImprovementFeedResponse> {
  const anonUid = getEngagementAnonUid();
  const normalizedFilter = normalizeFeedFilter(filter);
  const sort: ImprovementFeedSort = options?.sort ?? 'newest';
  const itemId = options?.itemId?.trim() || null;

  const params = new URLSearchParams({
    anonUid,
    filter: normalizedFilter,
    sort,
    limit: String(limit),
  });
  if (itemId) {
    params.set('item', itemId);
  }

  try {
    const raw = await fetchOpsJson<{
      ok?: boolean;
      stats?: Partial<ImprovementFeedStats>;
      nextReviewDeepLink?: string;
      highlightedItemId?: string | null;
      items?: unknown[];
    }>(`/api/improvements/feed?${params.toString()}`);

    const items = (Array.isArray(raw.items) ? raw.items : [])
      .map(normalizeImprovementFeedItem)
      .filter((item): item is ImprovementFeedItem => Boolean(item));

    const feedbackShipped = Math.max(0, Number(raw.stats?.feedbackShipped ?? 0) || 0);
    const pullRequestsShipped = Math.max(0, Number(raw.stats?.pullRequestsShipped ?? 0) || 0);
    const totalAppChanges = Math.max(
      0,
      Number(raw.stats?.totalAppChanges ?? 0) || feedbackShipped + pullRequestsShipped,
    );

    const stats: ImprovementFeedStats = {
      mappingsVerified: Math.max(0, Number(raw.stats?.mappingsVerified ?? 0) || 0),
      mappingsProposed: Math.max(0, Number(raw.stats?.mappingsProposed ?? 0) || 0),
      feedbackShipped,
      pullRequestsShipped,
      totalAppChanges,
      totalLikes: Math.max(0, Number(raw.stats?.totalLikes ?? 0) || 0),
    };

    const nextReviewDeepLink =
      typeof raw.nextReviewDeepLink === 'string' && raw.nextReviewDeepLink.trim()
        ? raw.nextReviewDeepLink.trim()
        : items.find((i) => i.needsSecondWitness)?.reviewDeepLink ??
          items.find((i) => i.needsSecondWitness)?.deepLink ??
          '?campaign=community-second-witness';

    const highlightedItemId =
      typeof raw.highlightedItemId === 'string' && raw.highlightedItemId.trim()
        ? raw.highlightedItemId.trim()
        : itemId;

    const result: ImprovementFeedResponse = {
      ok: raw.ok !== false,
      stats,
      nextReviewDeepLink,
      highlightedItemId,
      items,
    };

    if (normalizedFilter === 'all' && sort === 'newest' && !itemId) {
      safeWriteStorage(IMPROVEMENTS_FEED_CACHE_KEY, JSON.stringify(result));
    }
    return result;
  } catch {
    const localLikes = readLocalLikesMap();
    const cachedRaw = safeReadStorage(IMPROVEMENTS_FEED_CACHE_KEY);
    if (cachedRaw) {
      try {
        const parsed = JSON.parse(cachedRaw) as ImprovementFeedResponse;
        const rawPool = Array.isArray(parsed.items) && parsed.items.length > 0
          ? parsed.items.map(normalizeImprovementFeedItem).filter((i): i is ImprovementFeedItem => Boolean(i))
          : FALLBACK_IMPROVEMENT_ITEMS;
        const patchedItems = rawPool.map((item) => {
          const override = localLikes[item.id];
          return override
            ? { ...item, likedByMe: override.liked, likeCount: override.likeCount }
            : item;
        });
        const filtered = sortImprovementItems(
          filterImprovementItems(patchedItems, normalizedFilter),
          sort,
        );
        const finalItems = ensureHighlightedItemInList(
          filtered,
          filtered.slice(0, limit),
          itemId,
        );
        const feedbackShipped = Math.max(0, Number(parsed.stats?.feedbackShipped ?? 0) || 0);
        const pullRequestsShipped = Math.max(0, Number(parsed.stats?.pullRequestsShipped ?? 0) || 0);
        const totalAppChanges = Math.max(
          0,
          Number(parsed.stats?.totalAppChanges ?? 0) || feedbackShipped + pullRequestsShipped,
        );
        return {
          ok: false,
          offline: true,
          stats: {
            mappingsVerified: Math.max(0, Number(parsed.stats?.mappingsVerified ?? 0) || 0),
            mappingsProposed: Math.max(0, Number(parsed.stats?.mappingsProposed ?? 0) || 0),
            feedbackShipped,
            pullRequestsShipped,
            totalAppChanges,
            totalLikes: Math.max(0, Number(parsed.stats?.totalLikes ?? 0) || 0),
          },
          nextReviewDeepLink: parsed.nextReviewDeepLink || '?campaign=community-second-witness',
          highlightedItemId: itemId,
          items: finalItems,
        };
      } catch {
        // Fallback below
      }
    }

    const fallbackPool = FALLBACK_IMPROVEMENT_ITEMS.map((item) => {
      const override = localLikes[item.id];
      return override
        ? { ...item, likedByMe: override.liked, likeCount: override.likeCount }
        : item;
    });
    const filtered = sortImprovementItems(
      filterImprovementItems(fallbackPool, normalizedFilter),
      sort,
    );
    const finalItems = ensureHighlightedItemInList(
      filtered,
      filtered.slice(0, limit),
      itemId,
    );
    return {
      ok: false,
      offline: true,
      stats: {
        mappingsVerified: 0,
        mappingsProposed: 0,
        feedbackShipped: 1,
        pullRequestsShipped: 3,
        totalAppChanges: fallbackPool.length,
        totalLikes: fallbackPool.reduce((sum, item) => sum + item.likeCount, 0),
      },
      nextReviewDeepLink: '?campaign=community-second-witness',
      highlightedItemId: itemId,
      items: finalItems,
    };
  }
}

export async function toggleImprovementLike(
  itemId: string,
  itemHint?: {
    likedByMe?: boolean;
    likeCount?: number;
    needsSecondWitness?: boolean;
    reviewDeepLink?: string | null;
    deepLink?: string | null;
    fallbackNextReviewDeepLink?: string | null;
  },
): Promise<ImprovementLikeResponse> {
  const anonUid = getEngagementAnonUid();
  const localLikes = readLocalLikesMap();
  const prevLiked = Boolean(itemHint?.likedByMe ?? localLikes[itemId]?.liked ?? false);
  const prevCount = Math.max(0, Number(itemHint?.likeCount ?? localLikes[itemId]?.likeCount ?? 0) || 0);
  const nextLiked = !prevLiked;
  const nextCount = Math.max(0, prevCount + (nextLiked ? 1 : -1));
  const fallbackSuggested =
    (itemHint?.needsSecondWitness ? itemHint.reviewDeepLink || itemHint.deepLink : null) ||
    itemHint?.fallbackNextReviewDeepLink ||
    '?campaign=community-second-witness';

  localLikes[itemId] = { liked: nextLiked, likeCount: nextCount };
  writeLocalLikesMap(localLikes);
  updateCachedFeedLike(itemId, nextLiked, nextCount);

  try {
    const res = await fetchOpsJson<{
      ok?: boolean;
      itemId?: string;
      liked?: boolean;
      likeCount?: number;
      isItemNeedingReview?: boolean;
      suggestedReviewDeepLink?: string | null;
    }>('/api/improvements/like', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, anonUid }),
    });

    const serverLiked = typeof res.liked === 'boolean' ? res.liked : nextLiked;
    const serverCount =
      typeof res.likeCount === 'number' && Number.isFinite(res.likeCount)
        ? Math.max(0, res.likeCount)
        : nextCount;

    const latestMap = readLocalLikesMap();
    latestMap[itemId] = { liked: serverLiked, likeCount: serverCount };
    writeLocalLikesMap(latestMap);
    updateCachedFeedLike(itemId, serverLiked, serverCount);

    return {
      ok: res.ok !== false,
      itemId: res.itemId || itemId,
      liked: serverLiked,
      likeCount: serverCount,
      isItemNeedingReview: Boolean(res.isItemNeedingReview ?? itemHint?.needsSecondWitness),
      suggestedReviewDeepLink:
        typeof res.suggestedReviewDeepLink === 'string' && res.suggestedReviewDeepLink.trim()
          ? res.suggestedReviewDeepLink.trim()
          : fallbackSuggested,
    };
  } catch {
    return {
      ok: false,
      offline: true,
      itemId,
      liked: nextLiked,
      likeCount: nextCount,
      isItemNeedingReview: Boolean(itemHint?.needsSecondWitness),
      suggestedReviewDeepLink: fallbackSuggested,
    };
  }
}
