import { MANUSCRIPT_TRAILS, type TrailId } from '../data/manuscriptTrails';
import type { BookAnalysis, Manuscript } from '../types/bible';

export type ParsedDeepLink =
  | { kind: 'home' }
  | { kind: 'book_overview'; bookId: string }
  | {
      kind: 'book_read';
      bookId: string;
      chapter: number;
      verse: number | null;
      manuscriptId: string | null;
    }
  | { kind: 'trail'; trailId: TrailId; stopIndex: number }
  | { kind: 'manuscript'; manuscriptId: string };

export type DeepLinkTarget =
  | { kind: 'home' }
  | { kind: 'section'; section: 'explore' | 'sources' | 'story' }
  | { kind: 'book_overview'; bookId: string }
  | {
      kind: 'book_read';
      bookId: string;
      chapter: number;
      verse: number | null;
      manuscriptId?: string | null;
    }
  | { kind: 'trail'; trailId: TrailId; stopIndex: number }
  | { kind: 'manuscript'; manuscriptId: string };

const VALID_TRAIL_IDS = new Set<TrailId>(MANUSCRIPT_TRAILS.map((t) => t.id));
const PRESERVED_QUERY_KEYS = ['ops'] as const;

export function getAppBasePrefix(): string {
  try {
    const raw = (import.meta.env.BASE_URL || '/').trim();
    if (!raw || raw === '/') return '';
    return raw.endsWith('/') ? raw.slice(0, -1) : raw;
  } catch {
    return '';
  }
}

function stripBasePrefix(pathname: string): string {
  const basePrefix = getAppBasePrefix();
  let path = pathname || '/';
  if (basePrefix && (path === basePrefix || path.startsWith(`${basePrefix}/`))) {
    path = path.slice(basePrefix.length) || '/';
  }
  return path;
}

export function normalizeHashDeepLinkInPlace(): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.location.hash && window.location.hash.startsWith('#/')) {
      const clean = window.location.hash.slice(1);
      const basePrefix = getAppBasePrefix();
      const target = `${basePrefix}${clean.startsWith('/') ? clean : `/${clean}`}`;
      window.history.replaceState(null, '', target);
    }
  } catch {
    // Ignore history errors
  }
}

export function parseAppDeepLink(
  pathname: string,
  search: string,
  booksById: Record<string, BookAnalysis>,
  manuscriptsById: Record<string, Manuscript>,
): ParsedDeepLink {
  const relPath = stripBasePrefix(pathname);
  const parts = relPath.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  if (parts.length === 0) {
    return { kind: 'home' };
  }

  const params = new URLSearchParams(search || '');
  const msParamRaw = params.get('ms')?.trim() || '';
  const msParam = msParamRaw && manuscriptsById[msParamRaw] ? msParamRaw : msParamRaw || null;

  const first = decodeURIComponent(parts[0]).toLowerCase();

  // /trails/<trailId>[/<stopIdx>]
  if (first === 'trails') {
    const rawTrailId = (parts[1] ? decodeURIComponent(parts[1]).toLowerCase() : 'dss') as TrailId;
    const trailId: TrailId = VALID_TRAIL_IDS.has(rawTrailId) ? rawTrailId : 'dss';
    const trail = MANUSCRIPT_TRAILS.find((t) => t.id === trailId) ?? MANUSCRIPT_TRAILS[0];
    let stopIndex = 0;
    if (parts[2] !== undefined) {
      const parsedStop = Number.parseInt(parts[2], 10);
      if (Number.isFinite(parsedStop) && parsedStop >= 0) {
        stopIndex = Math.min(trail.stops.length - 1, parsedStop);
      }
    }
    return { kind: 'trail', trailId, stopIndex };
  }

  // /manuscripts/<manuscriptId>
  if (first === 'manuscripts' && parts[1]) {
    const msId = decodeURIComponent(parts[1]);
    if (manuscriptsById[msId]) {
      return { kind: 'manuscript', manuscriptId: msId };
    }
  }

  // /<bookId>[/<chapter>[/<verse>]]
  const book = booksById[first];
  if (book) {
    if (!parts[1]) {
      return { kind: 'book_overview', bookId: book.id };
    }
    const rawCh = Number.parseInt(parts[1], 10);
    if (!Number.isFinite(rawCh) || rawCh < 1) {
      return { kind: 'book_overview', bookId: book.id };
    }
    const chapter = Math.min(book.chapterCount, Math.max(1, rawCh));

    if (!parts[2]) {
      return {
        kind: 'book_read',
        bookId: book.id,
        chapter,
        verse: null,
        manuscriptId: msParam,
      };
    }

    const rawVerse = Number.parseInt(parts[2], 10);
    const verse = Number.isFinite(rawVerse) && rawVerse >= 1 ? rawVerse : null;
    return {
      kind: 'book_read',
      bookId: book.id,
      chapter,
      verse,
      manuscriptId: msParam,
    };
  }

  return { kind: 'home' };
}

export function buildAppDeepLinkPath(target: DeepLinkTarget, currentSearch = ''): string {
  const basePrefix = getAppBasePrefix();
  let path = '/';

  if (target.kind === 'book_overview') {
    path = `/${encodeURIComponent(target.bookId)}`;
  } else if (target.kind === 'book_read') {
    if (target.verse !== null && target.verse > 0) {
      path = `/${encodeURIComponent(target.bookId)}/${target.chapter}/${target.verse}`;
    } else {
      path = `/${encodeURIComponent(target.bookId)}/${target.chapter}`;
    }
  } else if (target.kind === 'trail') {
    path =
      target.stopIndex > 0
        ? `/trails/${encodeURIComponent(target.trailId)}/${target.stopIndex}`
        : `/trails/${encodeURIComponent(target.trailId)}`;
  } else if (target.kind === 'manuscript') {
    path = `/manuscripts/${encodeURIComponent(target.manuscriptId)}`;
  }

  const nextParams = new URLSearchParams();
  if (currentSearch) {
    const existing = new URLSearchParams(currentSearch);
    for (const key of PRESERVED_QUERY_KEYS) {
      const val = existing.get(key);
      if (val !== null) {
        nextParams.set(key, val);
      }
    }
  }

  if (target.kind === 'book_read' && target.verse && target.manuscriptId) {
    nextParams.set('ms', target.manuscriptId);
  }

  const qs = nextParams.toString();
  const fullPath = `${basePrefix}${path}` || '/';
  return qs ? `${fullPath}?${qs}` : fullPath;
}

export function buildShareableDeepLinkUrl(target: DeepLinkTarget): string {
  const path = buildAppDeepLinkPath(target, '');
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  return false;
}
