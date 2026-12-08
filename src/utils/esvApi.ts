import { getBookApiMeta } from '../data/translationCatalog';

export const ESV_ORG_URL = 'https://www.esv.org';
export const ESV_COPYRIGHT_NOTICE =
  'Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved. (www.esv.org)';

export interface EsvChapterResult {
  verses: Record<string, string>;
  canonical: string;
  copyright: string;
  partialNotice?: string | null;
}

export class EsvApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'EsvApiError';
    this.status = status;
  }
}

interface EsvServerResponse {
  ok?: boolean;
  translation?: string;
  canonical?: string;
  verses?: Array<{ verse: number; text: string }>;
  copyright?: string;
  partialNotice?: string;
  error?: string;
}

// Ephemeral active-chapter memory only — ZERO localStorage / persistent scripture caching.
let activeEsvKey: string | null = null;
let activeEsvResult: EsvChapterResult | null = null;
const esvInFlight = new Map<string, Promise<EsvChapterResult>>();

export function getActiveEsvChapter(bookId: string, chapter: number): EsvChapterResult | null {
  const key = `${bookId.trim().toLowerCase()}:${Math.floor(chapter)}`;
  return activeEsvKey === key ? activeEsvResult : null;
}

export function clearActiveEsvCache(): void {
  activeEsvKey = null;
  activeEsvResult = null;
}

export async function fetchEsvChapter(
  bookId: string,
  chapter: number,
): Promise<EsvChapterResult> {
  const meta = getBookApiMeta(bookId);
  const esvName = meta?.esvName ?? bookId;
  const safeChapter = Math.max(1, Math.floor(chapter));
  const key = `${bookId.trim().toLowerCase()}:${safeChapter}`;

  if (activeEsvKey === key && activeEsvResult) {
    return activeEsvResult;
  }

  const existing = esvInFlight.get(key);
  if (existing) {
    return existing;
  }

  const query = `${esvName} ${safeChapter}`;
  const base = import.meta.env.BASE_URL || '/';
  const apiUrl = `${base.endsWith('/') ? base : `${base}/`}api/esv?q=${encodeURIComponent(query)}`;

  const request = (async () => {
    let res: Response;
    try {
      res = await fetch(apiUrl, { method: 'GET', cache: 'no-store' });
    } catch {
      throw new EsvApiError('Unable to reach /api/esv (offline or network error).');
    }

    const contentType = res.headers.get('content-type')?.toLowerCase() ?? '';
    const rawText = await res.text();
    const trimmed = rawText.trim();

    if (trimmed.startsWith('<!doctype') || trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')) {
      throw new EsvApiError(
        'ESV live endpoint (/api/esv) is only active on Cloudflare Pages deployments. Switch to BSB, WEB, or YLT for offline preview.',
        404,
      );
    }

    let data: EsvServerResponse;
    try {
      data = JSON.parse(trimmed) as EsvServerResponse;
    } catch {
      throw new EsvApiError(
        contentType.includes('json')
          ? 'Invalid JSON returned by /api/esv.'
          : 'Unexpected response from /api/esv.',
        res.status,
      );
    }

    if (!res.ok || !data.ok) {
      throw new EsvApiError(
        data?.error || `ESV live request failed (HTTP ${res.status}).`,
        res.status,
      );
    }

    const versesMap: Record<string, string> = {};
    if (Array.isArray(data.verses)) {
      for (const item of data.verses) {
        if (item && Number.isFinite(item.verse) && item.text) {
          versesMap[String(item.verse)] = item.text;
        }
      }
    }

    if (Object.keys(versesMap).length === 0) {
      throw new EsvApiError(`No ESV verses returned for ${query}.`, 404);
    }

    const result: EsvChapterResult = {
      verses: versesMap,
      canonical: data.canonical || query,
      copyright: data.copyright || ESV_COPYRIGHT_NOTICE,
      partialNotice: data.partialNotice || null,
    };

    // Ephemeral single-active-chapter memory only (never retain across chapters)
    activeEsvKey = key;
    activeEsvResult = result;
    return result;
  })().finally(() => {
    esvInFlight.delete(key);
  });

  esvInFlight.set(key, request);
  return request;
}
