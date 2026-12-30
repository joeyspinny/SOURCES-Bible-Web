import type { BboxRectPct } from './bboxFixClient';
import {
  DEFAULT_OPS_CACHE_TTL_MS,
  OPS_CACHE_PREFIXES,
  getOrFetchCached,
  invalidateValidationAndCampaignCaches,
} from './opsCache';
import { DEFAULT_OPS_URL, resolveOpsEndpoint } from './telemetry';

export const AUTH_TOKEN_STORAGE_KEY = 'sb_auth_token_v1';
export const VOTER_UID_STORAGE_KEY = 'scrollseek_voter_uid_v1';
export const USER_VOTES_STORAGE_KEY = 'sources_word_user_votes_v1';
export const CONTRIBUTOR_NAME_KEY = 'sources_contributor_name_v1';
export const CONTRIBUTOR_PROMPT_SEEN_KEY = 'sources_contributor_prompt_seen_v1';

export function getStoredAuthToken(): string | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

export type WordBoxValidationState = 'confirmed' | 'user_validated' | 'proposed' | 'flagged' | 'ai';
export type UserVoteVerdict = 'yes' | 'down' | 'fix' | 'unreadable';

export interface WordValidationRecord {
  wordKey: string;
  manuscriptId: string;
  wordIdx: number;
  status: 'unvalidated' | 'pending_consensus' | 'proposed' | 'validated' | 'rejected' | string;
  displayState?: string;
  yesVotes?: number;
  noVotes?: number;
  damagedVotes?: number;
  flagged?: boolean;
  validatedBy?: string | null;
  aiBoxPct?: BboxRectPct | null;
  validatedBoxPct?: BboxRectPct | null;
  latestProposalBoxPct?: BboxRectPct | null;
  displayBoxPct?: BboxRectPct | null;
  effectiveBoxPct?: BboxRectPct | null;
  proposedByName?: string | null;
  proposedByUid?: string | null;
  proposedAt?: number | null;
  confirmedByNames?: string[];
  needsSecondWitness?: boolean;
  neuralConfidence?: number | null;
  moeTier?: string | null;
  exceptionReason?: string | null;
  spixWordId?: string | null;
  alignerMethod?: string | null;
  userVerdict?: UserVoteVerdict | null;
  userProposedBoxPct?: BboxRectPct | null;
}

export interface LocalUserWordVote {
  verdict: UserVoteVerdict;
  proposedBoxPct?: BboxRectPct;
  boxPct?: BboxRectPct;
  ts: number;
}

export interface SubmitWordValidationVoteParams {
  wordKey: string;
  verdict: UserVoteVerdict;
  proposedBoxPct?: BboxRectPct;
  voterUid: string;
  contributorName?: string;
  campaignSlug?: string | null;
  wordMeta: {
    wordKey: string;
    manuscriptId: string;
    manuscriptName: string;
    siglum: string;
    dateDisplay: string;
    language: string;
    folio: string;
    imagePath: string;
    imageWidth: number;
    imageHeight: number;
    bookId: string;
    bookName: string;
    chapter: number;
    verse: number;
    wordIdx: number;
    origWord: string;
    ancientWord: string;
    translit: string;
    gloss: string;
    fullVerseEn: string;
    englishPhrase: string;
    precisionSource: string;
    aiBoxPct: BboxRectPct;
  };
}

export interface SubmitWordValidationVoteResponse {
  ok: boolean;
  wordKey: string;
  status: string;
  displayState?: string;
  displayBoxPct?: BboxRectPct | null;
  effectiveBoxPct?: BboxRectPct | null;
  aiBoxPct?: BboxRectPct | null;
  latestProposalBoxPct?: BboxRectPct | null;
  proposedByName?: string | null;
  proposedByUid?: string | null;
  confirmedByNames?: string[];
  needsSecondWitness?: boolean;
  neuralConfidence?: number | null;
  moeTier?: string | null;
  exceptionReason?: string | null;
  spixWordId?: string | null;
  alignerMethod?: string | null;
  yesVotes?: number;
  noVotes?: number;
  damagedVotes?: number;
  flagged?: boolean;
  userVerdict?: UserVoteVerdict;
  userProposedBoxPct?: BboxRectPct | null;
  validatedBoxPct?: BboxRectPct | null;
  validatedBy?: string | null;
  xpEarned?: number;
  promoted?: boolean;
}

function getOpsBaseUrl(): string {
  return (resolveOpsEndpoint() || DEFAULT_OPS_URL).replace(/\/$/, '');
}

export function sanitizeContributorName(raw: string): string {
  return String(raw || '')
    .replace(/[\r\n\t<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32)
    .trim();
}

export function deriveScholarHandle(voterUid: string): string {
  const clean = String(voterUid || 'web').replace(/[^a-zA-Z0-9]/g, '');
  let hash = 0;
  for (let i = 0; i < clean.length; i += 1) {
    hash = (hash * 31 + clean.charCodeAt(i)) % 900;
  }
  const num = 100 + Math.abs(hash);
  return `Scribe #${num}`;
}

export function getStoredContributorName(): string | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(CONTRIBUTOR_NAME_KEY);
    if (!raw) return null;
    const cleaned = sanitizeContributorName(raw);
    return cleaned.length >= 2 ? cleaned : null;
  } catch {
    return null;
  }
}

export function getEffectiveContributorName(voterUid?: string): string {
  return getStoredContributorName() ?? deriveScholarHandle(voterUid ?? getOrCreateVoterUid());
}

export function clampValidationBoxPct(raw: BboxRectPct): BboxRectPct {
  const minSize = 0.6;
  const w = Math.max(minSize, Math.min(100, Number.isFinite(raw.w) ? raw.w : 1));
  const h = Math.max(minSize, Math.min(100, Number.isFinite(raw.h) ? raw.h : 1));
  const x = Math.max(0, Math.min(100 - w, Number.isFinite(raw.x) ? raw.x : 0));
  const y = Math.max(0, Math.min(100 - h, Number.isFinite(raw.y) ? raw.y : 0));
  const round2 = (n: number) => Math.round(n * 100) / 100;
  return {
    x: round2(x),
    y: round2(y),
    w: round2(w),
    h: round2(h),
  };
}

export function getOrCreateVoterUid(): string {
  if (typeof window === 'undefined') return 'web_anon';
  try {
    const existing = window.localStorage.getItem(VOTER_UID_STORAGE_KEY);
    if (existing && existing.trim()) {
      return existing.trim();
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `ss_${crypto.randomUUID()}`
        : `ss_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(VOTER_UID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `ss_${Date.now().toString(36)}`;
  }
}

export function loadLocalUserVotes(): Record<string, LocalUserWordVote> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(USER_VOTES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, LocalUserWordVote>) : {};
  } catch {
    return {};
  }
}

export function saveLocalUserVote(
  wordKey: string,
  vote: LocalUserWordVote,
): Record<string, LocalUserWordVote> {
  const current = loadLocalUserVotes();
  const next: Record<string, LocalUserWordVote> = {
    ...current,
    [wordKey]: vote,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(USER_VOTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export async function fetchVerseWordValidations(
  bookId: string,
  chapter: number,
  verse: number,
  voterUid: string,
  signal?: AbortSignal,
): Promise<Record<string, WordValidationRecord>> {
  const baseUrl = getOpsBaseUrl();
  const cacheKey = `${OPS_CACHE_PREFIXES.VALIDATIONS_WORD}${baseUrl}:${encodeURIComponent(bookId)}:${chapter}:${verse}:${encodeURIComponent(voterUid)}`;

  return getOrFetchCached(
    cacheKey,
    async () => {
      const url = `${baseUrl}/api/validations/word?book=${encodeURIComponent(bookId)}&chapter=${chapter}&verse=${verse}&voterUid=${encodeURIComponent(voterUid)}`;
      const headers: Record<string, string> = { Accept: 'application/json' };
      const authToken = getStoredAuthToken();
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch(url, { headers });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { ok?: boolean; items?: WordValidationRecord[] } | null;
      if (!data?.ok) {
        throw new Error('Unexpected response from word validation server');
      }
      if (!Array.isArray(data.items)) {
        return {};
      }
      const byKey: Record<string, WordValidationRecord> = {};
      for (const item of data.items) {
        if (item && item.wordKey) {
          byKey[item.wordKey] = item;
        }
      }
      return byKey;
    },
    { ttlMs: DEFAULT_OPS_CACHE_TTL_MS, persistSession: true, signal },
  );
}

export async function submitWordValidationVote(
  params: SubmitWordValidationVoteParams,
): Promise<SubmitWordValidationVoteResponse | null> {
  const baseUrl = getOpsBaseUrl();
  const contributorName = sanitizeContributorName(
    params.contributorName ?? getEffectiveContributorName(params.voterUid),
  );
  const body = {
    wordKey: params.wordKey,
    verdict: params.verdict,
    ...(params.verdict === 'fix' && params.proposedBoxPct
      ? { proposedBoxPct: clampValidationBoxPct(params.proposedBoxPct) }
      : {}),
    voterUid: params.voterUid,
    contributorName,
    ...(params.campaignSlug ? { campaignSlug: params.campaignSlug } : {}),
    source: 'web_viewer',
    wordMeta: params.wordMeta,
  };

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const authToken = getStoredAuthToken();
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${baseUrl}/api/validations/vote`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    return null;
  }
  const data = (await res.json()) as SubmitWordValidationVoteResponse;
  if (!data?.ok) {
    return null;
  }
  invalidateValidationAndCampaignCaches();
  return data;
}

export interface ResolvedWordBoxValidation {
  state: WordBoxValidationState;
  cssClass: string;
  badgeLabel: string;
  box: BboxRectPct;
  userVerdict: UserVoteVerdict | null;
  proposedByName: string | null;
  proposedByUid: string | null;
  confirmedByNames: string[];
  needsSecondWitness: boolean;
  neuralConfidence: number | null;
  moeTier: string | null;
  exceptionReason: string | null;
}

export interface WordAlignmentMeta {
  status?: string;
  alignerMethod?: string;
  confidence?: number;
  precision?: string;
}

export function resolveWordBoxValidation(
  record: WordValidationRecord | undefined,
  localVote: LocalUserWordVote | undefined,
  fallbackPct: BboxRectPct,
  myVoterUid?: string,
  wordAlignmentMeta?: WordAlignmentMeta,
): ResolvedWordBoxValidation {
  const isHumanConfirmed = Boolean(
    record?.status === 'validated' &&
      (!record.validatedBy ||
        record.validatedBy === 'super_user' ||
        record.validatedBy === 'community_consensus'),
  );

  const userVerdict: UserVoteVerdict | null = localVote?.verdict ?? record?.userVerdict ?? null;
  const userProposedBox =
    userVerdict === 'fix'
      ? (localVote?.proposedBoxPct ?? localVote?.boxPct ?? record?.userProposedBoxPct ?? null)
      : null;

  const metaConfidence =
    typeof wordAlignmentMeta?.confidence === 'number' && Number.isFinite(wordAlignmentMeta.confidence)
      ? wordAlignmentMeta.confidence
      : null;

  const sharedMeta = {
    proposedByName: record?.proposedByName ?? null,
    proposedByUid: record?.proposedByUid ?? null,
    confirmedByNames: Array.isArray(record?.confirmedByNames) ? record.confirmedByNames : [],
    needsSecondWitness: Boolean(record?.needsSecondWitness),
    neuralConfidence:
      typeof record?.neuralConfidence === 'number' && Number.isFinite(record.neuralConfidence)
        ? record.neuralConfidence
        : metaConfidence,
    moeTier: record?.moeTier ?? null,
    exceptionReason: record?.exceptionReason ?? null,
  };

  if (isHumanConfirmed) {
    return {
      ...sharedMeta,
      state: 'confirmed',
      cssClass: 'is-box-confirmed',
      badgeLabel: 'Confirmed',
      box: record?.validatedBoxPct ?? record?.displayBoxPct ?? record?.effectiveBoxPct ?? fallbackPct,
      userVerdict,
      needsSecondWitness: false,
    };
  }

  const isOwnProposal = Boolean(
    (myVoterUid && record?.proposedByUid && record.proposedByUid === myVoterUid) ||
      userVerdict === 'fix',
  );

  if (record?.status === 'proposed' && userVerdict !== 'down' && userVerdict !== 'unreadable') {
    if (!isOwnProposal && userVerdict !== 'yes') {
      return {
        ...sharedMeta,
        state: 'proposed',
        cssClass: 'is-box-proposed',
        badgeLabel: record.proposedByName ? `Proposed by ${record.proposedByName}` : 'Proposed fix',
        box:
          record.displayBoxPct ??
          record.latestProposalBoxPct ??
          record.effectiveBoxPct ??
          fallbackPct,
        userVerdict,
        needsSecondWitness: true,
      };
    }

    return {
      ...sharedMeta,
      state: 'user_validated',
      cssClass: 'is-box-user-validated',
      badgeLabel: 'Validated by you',
      box:
        userProposedBox ??
        record.displayBoxPct ??
        record.latestProposalBoxPct ??
        record.effectiveBoxPct ??
        fallbackPct,
      userVerdict,
      needsSecondWitness: isOwnProposal,
    };
  }

  if (userVerdict === 'yes' || userVerdict === 'fix') {
    return {
      ...sharedMeta,
      state: 'user_validated',
      cssClass: 'is-box-user-validated',
      badgeLabel: 'Validated by you',
      box:
        userVerdict === 'fix' && userProposedBox
          ? userProposedBox
          : (record?.displayBoxPct ?? record?.latestProposalBoxPct ?? record?.effectiveBoxPct ?? fallbackPct),
      userVerdict,
    };
  }

  if (
    userVerdict === 'down' ||
    userVerdict === 'unreadable' ||
    Boolean(record?.flagged) ||
    (record?.noVotes ?? 0) > 0 ||
    (record?.damagedVotes ?? 0) > 0
  ) {
    return {
      ...sharedMeta,
      state: 'flagged',
      cssClass: 'is-box-flagged',
      badgeLabel: userVerdict === 'unreadable' ? "Couldn't locate" : 'Flagged',
      box: record?.displayBoxPct ?? record?.effectiveBoxPct ?? fallbackPct,
      userVerdict,
    };
  }

  if (wordAlignmentMeta?.status === 'needs_review') {
    return {
      ...sharedMeta,
      state: 'flagged',
      cssClass: 'is-box-flagged',
      badgeLabel: 'Needs review',
      exceptionReason: sharedMeta.exceptionReason ?? 'ai_needs_review',
      box: record?.displayBoxPct ?? record?.effectiveBoxPct ?? fallbackPct,
      userVerdict,
    };
  }

  const isKrakenCtc =
    wordAlignmentMeta?.alignerMethod === 'kraken_ctc_wfst_v1' ||
    wordAlignmentMeta?.precision === 'kraken-ctc-verified';

  return {
    ...sharedMeta,
    state: 'ai',
    cssClass: 'is-box-ai',
    badgeLabel: isKrakenCtc ? 'Kraken CTC' : 'Gemini labeled',
    box: record?.displayBoxPct ?? record?.effectiveBoxPct ?? fallbackPct,
    userVerdict,
  };
}

const UNCIAL_GREEK_MANUSCRIPT_IDS = new Set([
  'codex-sinaiticus',
  'codex-vaticanus',
  'codex-alexandrinus',
  'codex-bezae',
  'codex-washingtonianus',
  'codex-ephraemi',
  'codex-claromontanus',
  'p1',
  'p9',
  'p13',
  'p23',
  'p30',
  'p32',
  'p45',
  'p46',
  'p47',
  'p52',
  'p64-p67',
  'p66',
  'p72',
  'p75',
  'p87',
  'p98',
  'p115',
  'p133',
  'p137',
  'p-fouad-266',
  'p-rylands-458',
  '4qlxxlev-b',
  'chester-beatty-4-5',
  'chester-beatty-6',
  'chester-beatty-7',
  'chester-beatty-9-10',
]);

const NON_GREEK_CODEX_IDS = new Set([
  'codex-amiatinus',
  'codex-ambrosianus-syriac',
  'leningrad-codex',
  'aleppo-codex',
  'cairo-codex-prophets',
  'damascus-pentateuch',
]);

export function isUncialGreekManuscript(
  manuscriptId?: string | null,
  language?: string | null,
): boolean {
  const id = (manuscriptId || '').trim().toLowerCase();
  if (!id || NON_GREEK_CODEX_IDS.has(id)) return false;
  const lang = (language || '').trim().toLowerCase();
  if (lang && !lang.includes('greek')) return false;
  if (UNCIAL_GREEK_MANUSCRIPT_IDS.has(id)) return true;
  return /^(codex-|p\d|p-)/i.test(id);
}

export function formatManuscriptWordScript(
  text: string,
  manuscriptId?: string | null,
  language?: string | null,
): string {
  if (!text) return '';
  if (!isUncialGreekManuscript(manuscriptId, language)) return text;
  if (!/[\u0370-\u03FF\u1F00-\u1FFF]/.test(text)) return text;
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/ς/g, 'Σ')
    .replace(/Ϲ/g, 'Σ');
}
