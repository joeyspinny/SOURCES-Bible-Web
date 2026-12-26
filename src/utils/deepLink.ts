import { VALID_TRANSLATION_IDS, normalizeTranslationId } from '../data/translationCatalog';

export type VerseInspectorTab = 'scroll' | 'spix' | 'witnesses';

export type CampaignDeepLinkTab = 'verify' | 'verses' | 'stewards' | 'improvements';

export type SupportedCodexId =
  | 'codex-vaticanus'
  | 'leningrad-codex'
  | 'codex-sinaiticus';

export interface DeepLinkState {
  book?: string;
  mode?: 'overview' | 'read';
  section?: 'explore' | 'sources' | 'story';
  storyExampleId?: string;
  game?: string;
  campaign?: string;
  campaignTab?: CampaignDeepLinkTab;
  improvements?: boolean;
  item?: string;
  codex?: SupportedCodexId;
  folio?: string;
  ch?: number;
  v?: number;
  w?: string;
  ms?: string;
  source?: string;
  t?: string;
  tab?: VerseInspectorTab;
  commentator?: string;
  hasDeepLink: boolean;
}

export interface BuildDeepLinkParams {
  book?: string | null;
  mode?: 'overview' | 'read';
  section?: 'explore' | 'sources' | 'story';
  storyExampleId?: string | null;
  game?: string | null;
  campaign?: string | null;
  campaignTab?: CampaignDeepLinkTab | null;
  improvements?: boolean;
  item?: string | null;
  codex?: SupportedCodexId | null;
  folio?: string | null;
  ch?: number | null;
  v?: number | null;
  w?: string | number | null;
  ms?: string | null;
  source?: string | null;
  t?: string | null;
  tab?: VerseInspectorTab | null;
  commentator?: string | null;
}

function normalizeBookSlug(raw: string): string {
  return decodeURIComponent(raw).trim().toLowerCase();
}

function parseCodexParam(raw: string | null): SupportedCodexId | undefined {
  const clean = raw?.trim().toLowerCase();
  if (
    clean === 'codex-vaticanus' ||
    clean === 'leningrad-codex' ||
    clean === 'codex-sinaiticus'
  ) {
    return clean;
  }
  return undefined;
}

function parseCampaignTabParam(raw: string | null): CampaignDeepLinkTab | undefined {
  const clean = raw?.trim().toLowerCase();
  if (
    clean === 'verify' ||
    clean === 'verses' ||
    clean === 'stewards' ||
    clean === 'improvements'
  ) {
    return clean;
  }
  return undefined;
}

export function parseDeepLink(search: string, pathname = ''): DeepLinkState {
  const params = new URLSearchParams(search);
  let rawBook = params.get('book')?.trim().toLowerCase() || undefined;
  const rawMode = params.get('mode')?.trim().toLowerCase();
  const mode: 'overview' | 'read' | undefined =
    rawMode === 'read' || rawMode === 'verse'
      ? 'read'
      : rawMode === 'overview'
        ? 'overview'
        : undefined;

  const chNum = Number(params.get('ch') ?? params.get('chapter'));
  let ch = Number.isFinite(chNum) && chNum >= 1 ? Math.floor(chNum) : undefined;

  const rawVerse = params.get('verse') ?? params.get('v');
  const vNum = rawVerse !== null ? Number(rawVerse) : NaN;
  let v = Number.isFinite(vNum) && vNum >= 1 ? Math.floor(vNum) : undefined;

  const w = (params.get('word') ?? params.get('w'))?.trim() || undefined;
  const ms = params.get('ms')?.trim() || undefined;
  let source = params.get('source')?.trim() || undefined;

  const codex = parseCodexParam(params.get('codex'));
  const folio = codex ? params.get('folio')?.trim() || undefined : undefined;

  const rawT = params.get('t')?.trim().toLowerCase();
  const t = rawT && VALID_TRANSLATION_IDS.has(rawT) ? normalizeTranslationId(rawT) : undefined;

  const rawTab = (params.get('tab') ?? params.get('view'))?.trim().toLowerCase();
  const tab: VerseInspectorTab | undefined =
    rawTab === 'witnesses' ? 'witnesses' : rawTab === 'spix' ? 'spix' : rawTab === 'scroll' ? 'scroll' : undefined;

  const commentator = params.get('commentator')?.trim().toLowerCase() || undefined;

  const rawImprovements = params.get('improvements')?.trim().toLowerCase();
  const rawFeed = params.get('feed')?.trim().toLowerCase();
  const item = params.get('item')?.trim() || undefined;
  const parsedCampaignTab = parseCampaignTabParam(params.get('tab'));

  const rawGame = params.get('game')?.trim().toLowerCase() || undefined;
  const rawCampaign = params.get('campaign')?.trim().toLowerCase() || undefined;
  const improvements =
    rawImprovements === '1' ||
    rawImprovements === 'true' ||
    rawFeed === '1' ||
    rawFeed === 'true' ||
    parsedCampaignTab === 'improvements' ||
    Boolean(item && !rawBook && !source && !codex);

  const campaignTab: CampaignDeepLinkTab | undefined =
    parsedCampaignTab ?? (improvements ? 'improvements' : undefined);

  const game =
    rawGame === 'campaign' || rawCampaign || improvements ? 'campaign' : rawGame;
  const campaign = rawCampaign;

  const rawSection = params.get('section')?.trim().toLowerCase();
  let section: 'explore' | 'sources' | 'story' | undefined =
    rawSection === 'story' || rawSection === 'sources' || rawSection === 'explore'
      ? rawSection
      : undefined;
  let storyExampleId = params.get('example')?.trim().toLowerCase() || undefined;

  // Also parse clean path URLs (/isaiah/53/11?ms=1qisa-a, /story, /story/isaiah-53-11, /sources/1qisa-a)
  const cleanPath = (pathname || '')
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter(Boolean);

  if (cleanPath.length > 0 && !rawBook && !source && !codex && !section && !game && !improvements) {
    const first = normalizeBookSlug(cleanPath[0]);
    if (first === 'story') {
      section = 'story';
      if (cleanPath[1]) {
        storyExampleId = normalizeBookSlug(cleanPath[1]);
      }
    } else if (first === 'sources' || first === 'manuscripts') {
      section = 'sources';
      if (cleanPath[1]) {
        source = decodeURIComponent(cleanPath[1]).trim();
      }
    } else if (first !== 'index.html') {
      rawBook = first;
      if (cleanPath[1]) {
        const pathCh = Number(cleanPath[1]);
        if (Number.isFinite(pathCh) && pathCh >= 1) {
          ch = Math.floor(pathCh);
        }
      }
      if (cleanPath[2]) {
        const pathV = Number(cleanPath[2]);
        if (Number.isFinite(pathV) && pathV >= 1) {
          v = Math.floor(pathV);
        }
      }
    }
  }

  const hasDeepLink = Boolean(
    rawBook ||
      source ||
      codex ||
      section === 'story' ||
      section === 'sources' ||
      game === 'campaign' ||
      improvements ||
      item,
  );

  return {
    book: rawBook,
    mode: mode ?? (ch !== undefined || v !== undefined ? 'read' : undefined),
    section,
    storyExampleId,
    game,
    campaign,
    campaignTab,
    improvements: improvements || undefined,
    item,
    codex,
    folio,
    ch,
    v,
    w,
    ms,
    source,
    t,
    tab,
    commentator,
    hasDeepLink,
  };
}

export function buildDeepLinkUrl(params: BuildDeepLinkParams): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.pathname = import.meta.env.BASE_URL && import.meta.env.BASE_URL !== '/'
    ? import.meta.env.BASE_URL
    : '/';
  url.search = '';
  url.hash = '';

  const q = new URLSearchParams();
  if (params.source) {
    q.set('source', params.source);
  }
  if (params.codex) {
    q.set('codex', params.codex);
    if (params.folio) {
      q.set('folio', params.folio);
    }
  }
  if (params.improvements || (params.game === 'campaign' && params.campaignTab === 'improvements')) {
    q.set('improvements', '1');
    if (params.item) {
      q.set('item', params.item);
    }
  } else if (params.game === 'campaign') {
    q.set('game', 'campaign');
    if (params.campaign) {
      q.set('campaign', params.campaign);
    }
    if (params.campaignTab && params.campaignTab !== 'verify') {
      q.set('tab', params.campaignTab);
    }
  } else if (params.book) {
    q.set('book', params.book);
    if (params.v != null) {
      q.set('ch', String(params.ch ?? 1));
      q.set('verse', String(params.v));
      if (params.w !== undefined && params.w !== null && String(params.w).trim() !== '') {
        q.set('word', String(params.w));
      }
      if (params.ms) {
        q.set('ms', params.ms);
      }
      if (params.tab === 'witnesses') {
        q.set('tab', 'witnesses');
        if (params.commentator) {
          q.set('commentator', params.commentator);
        }
      } else if (params.tab === 'spix') {
        q.set('tab', 'spix');
      }
      if (params.t && params.t !== 'esv') {
        q.set('t', params.t);
      }
    } else if (params.mode === 'read') {
      q.set('mode', 'read');
      if (params.ch != null && params.ch > 1) {
        q.set('ch', String(params.ch));
      }
      if (params.t && params.t !== 'esv') {
        q.set('t', params.t);
      }
    } else {
      q.set('mode', 'overview');
    }
  } else if (params.section === 'story') {
    q.set('section', 'story');
    if (params.storyExampleId) {
      q.set('example', params.storyExampleId);
    }
  } else if (params.section === 'sources') {
    q.set('section', 'sources');
  }

  const qs = q.toString();
  url.search = qs ? `?${qs}` : '';
  return url.toString();
}

export function syncDeepLinkUrl(params: BuildDeepLinkParams): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  const nextUrl = buildDeepLinkUrl(params);
  if (!nextUrl) return;
  try {
    const current = window.location.href;
    if (current !== nextUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  } catch {
    // Ignore history API restrictions in sandboxed frames
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
