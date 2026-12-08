export interface DeepLinkState {
  book?: string;
  mode?: 'overview' | 'read';
  ch?: number;
  v?: number;
  w?: string;
  ms?: string;
  source?: string;
  t?: string;
  hasDeepLink: boolean;
}

export interface BuildDeepLinkParams {
  book?: string | null;
  mode?: 'overview' | 'read';
  ch?: number | null;
  v?: number | null;
  w?: string | number | null;
  ms?: string | null;
  source?: string | null;
  t?: string | null;
}

export function parseDeepLink(search: string): DeepLinkState {
  const params = new URLSearchParams(search);
  const rawBook = params.get('book')?.trim().toLowerCase() || undefined;
  const rawMode = params.get('mode')?.trim().toLowerCase();
  const mode: 'overview' | 'read' | undefined =
    rawMode === 'read' ? 'read' : rawMode === 'overview' ? 'overview' : undefined;

  const chNum = Number(params.get('ch') ?? params.get('chapter'));
  const ch = Number.isFinite(chNum) && chNum >= 1 ? Math.floor(chNum) : undefined;

  const rawVerse = params.get('verse') ?? params.get('v');
  const vNum = rawVerse !== null ? Number(rawVerse) : NaN;
  const v = Number.isFinite(vNum) && vNum >= 1 ? Math.floor(vNum) : undefined;

  const w = (params.get('word') ?? params.get('w'))?.trim() || undefined;
  const ms = params.get('ms')?.trim() || undefined;
  const source = params.get('source')?.trim() || undefined;
  const rawT = params.get('t')?.trim().toLowerCase();
  const t = rawT === 'bsb' || rawT === 'web' ? rawT : undefined;

  const hasDeepLink = Boolean(rawBook || source);

  return {
    book: rawBook,
    mode: mode ?? (ch !== undefined || v !== undefined ? 'read' : undefined),
    ch,
    v,
    w,
    ms,
    source,
    t,
    hasDeepLink,
  };
}

export function buildDeepLinkUrl(params: BuildDeepLinkParams): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';

  const q = new URLSearchParams();
  if (params.source) {
    q.set('source', params.source);
  }
  if (params.book) {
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
      if (params.t && params.t !== 'bsb') {
        q.set('t', params.t);
      }
    } else if (params.mode === 'read') {
      q.set('mode', 'read');
      if (params.ch != null && params.ch > 1) {
        q.set('ch', String(params.ch));
      }
      if (params.t && params.t !== 'bsb') {
        q.set('t', params.t);
      }
    } else {
      q.set('mode', 'overview');
    }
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
