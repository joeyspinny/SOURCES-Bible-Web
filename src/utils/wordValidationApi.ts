import type { BboxRectPct } from './bboxFixClient';
import { DEFAULT_OPS_URL, resolveOpsEndpoint } from './telemetry';

export const VOTER_UID_STORAGE_KEY = 'scrollseek_voter_uid_v1';
export const USER_VOTES_STORAGE_KEY = 'sources_word_user_votes_v1';

export type WordBoxValidationState = 'confirmed' | 'user_validated' | 'flagged' | 'ai';
export type UserVoteVerdict = 'yes' | 'down' | 'fix';

export interface WordValidationRecord {
  wordKey: string;
  manuscriptId: string;
  wordIdx: number;
  status: 'unvalidated' | 'pending_consensus' | 'validated' | 'rejected' | string;
  yesVotes?: number;
  noVotes?: number;
  damagedVotes?: number;
  flagged?: boolean;
  validatedBy?: string | null;
  aiBoxPct?: BboxRectPct | null;
  validatedBoxPct?: BboxRectPct | null;
  effectiveBoxPct?: BboxRectPct | null;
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
  const url = `${baseUrl}/api/validations/word?book=${encodeURIComponent(bookId)}&chapter=${chapter}&verse=${verse}&voterUid=${encodeURIComponent(voterUid)}`;
  const res = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = (await res.json()) as { ok?: boolean; items?: WordValidationRecord[] } | null;
  if (!data?.ok || !Array.isArray(data.items)) {
    return {};
  }
  const byKey: Record<string, WordValidationRecord> = {};
  for (const item of data.items) {
    if (item && item.wordKey) {
      byKey[item.wordKey] = item;
    }
  }
  return byKey;
}

export async function submitWordValidationVote(
  params: SubmitWordValidationVoteParams,
): Promise<SubmitWordValidationVoteResponse | null> {
  const baseUrl = getOpsBaseUrl();
  const body = {
    wordKey: params.wordKey,
    verdict: params.verdict,
    ...(params.verdict === 'fix' && params.proposedBoxPct
      ? { proposedBoxPct: clampValidationBoxPct(params.proposedBoxPct) }
      : {}),
    voterUid: params.voterUid,
    source: 'web_viewer',
    wordMeta: params.wordMeta,
  };

  const res = await fetch(`${baseUrl}/api/validations/vote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    return null;
  }
  const data = (await res.json()) as SubmitWordValidationVoteResponse;
  return data?.ok ? data : null;
}

export interface ResolvedWordBoxValidation {
  state: WordBoxValidationState;
  cssClass: string;
  badgeLabel: string;
  box: BboxRectPct;
  userVerdict: UserVoteVerdict | null;
}

export function resolveWordBoxValidation(
  record: WordValidationRecord | undefined,
  localVote: LocalUserWordVote | undefined,
  fallbackPct: BboxRectPct,
): ResolvedWordBoxValidation {
  const isHumanConfirmed = Boolean(
    record?.status === 'validated' &&
      (record.validatedBy === 'super_user' || record.validatedBy === 'community_consensus'),
  );

  const userVerdict: UserVoteVerdict | null = localVote?.verdict ?? record?.userVerdict ?? null;
  const userProposedBox =
    userVerdict === 'fix'
      ? (localVote?.proposedBoxPct ?? localVote?.boxPct ?? record?.userProposedBoxPct ?? null)
      : null;

  if (isHumanConfirmed) {
    return {
      state: 'confirmed',
      cssClass: 'is-box-confirmed',
      badgeLabel: 'Confirmed',
      box: record?.validatedBoxPct ?? record?.effectiveBoxPct ?? fallbackPct,
      userVerdict,
    };
  }

  if (userVerdict === 'yes' || userVerdict === 'fix') {
    return {
      state: 'user_validated',
      cssClass: 'is-box-user-validated',
      badgeLabel: 'Validated by you',
      box: userVerdict === 'fix' && userProposedBox ? userProposedBox : (record?.effectiveBoxPct ?? fallbackPct),
      userVerdict,
    };
  }

  if (userVerdict === 'down' || Boolean(record?.flagged) || (record?.noVotes ?? 0) > 0) {
    return {
      state: 'flagged',
      cssClass: 'is-box-flagged',
      badgeLabel: 'Flagged',
      box: record?.effectiveBoxPct ?? fallbackPct,
      userVerdict,
    };
  }

  return {
    state: 'ai',
    cssClass: 'is-box-ai',
    badgeLabel: 'Gemini labeled',
    box: record?.effectiveBoxPct ?? fallbackPct,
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
