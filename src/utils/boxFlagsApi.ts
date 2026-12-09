import { resolveOpsEndpoint } from './telemetry';

export interface BoxPct {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BoxFlagPayload {
  manuscriptId: string;
  book: string;
  chapter: number;
  verse: number;
  wordIndex: number;
  wordText: string;
  folioImage: string;
  oldBoxPct: BoxPct;
  proposedBoxPct: BoxPct;
  affectedCount: number;
  note: string;
  app: 'web';
}

export interface StoredPendingBoxFlag extends BoxFlagPayload {
  localId: string;
  savedAt: string;
}

export interface BoxFlagSubmitResult {
  ok: boolean;
  mode: 'remote' | 'offline';
  id: string;
  status: string;
  dispatchSent?: boolean;
  errorMessage?: string;
  payload: BoxFlagPayload;
}

export const PENDING_BOX_FLAGS_STORAGE_KEY = 'sources_pending_box_flags';
export const MIN_BOX_PCT_SIZE = 0.6;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function clampBoxPct(raw: BoxPct): BoxPct {
  const w = Math.max(MIN_BOX_PCT_SIZE, Math.min(100, Number.isFinite(raw.w) ? raw.w : 1));
  const h = Math.max(MIN_BOX_PCT_SIZE, Math.min(100, Number.isFinite(raw.h) ? raw.h : 1));
  const x = Math.max(0, Math.min(100 - w, Number.isFinite(raw.x) ? raw.x : 0));
  const y = Math.max(0, Math.min(100 - h, Number.isFinite(raw.y) ? raw.y : 0));

  const cw = round2(w);
  const ch = round2(h);
  const cx = round2(Math.min(x, 100 - cw));
  const cy = round2(Math.min(y, 100 - ch));

  return {
    x: Math.max(0, cx),
    y: Math.max(0, cy),
    w: Math.max(MIN_BOX_PCT_SIZE, Math.min(100 - Math.max(0, cx), cw)),
    h: Math.max(MIN_BOX_PCT_SIZE, Math.min(100 - Math.max(0, cy), ch)),
  };
}

export function resolveBoxFlagsOpsBaseUrl(): string {
  const fromTelemetry = resolveOpsEndpoint();
  if (fromTelemetry) return fromTelemetry;

  try {
    const env = typeof import.meta !== 'undefined' ? import.meta.env : undefined;
    const alt = env && typeof env.VITE_OPS_URL === 'string' ? env.VITE_OPS_URL.trim() : '';
    if (alt && /^https?:\/\/.+/i.test(alt)) {
      return alt.replace(/\/+$/, '');
    }
  } catch {
    // Ignore env errors
  }
  return '';
}

export function getPendingBoxFlags(): StoredPendingBoxFlag[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PENDING_BOX_FLAGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredPendingBoxFlag[]) : [];
  } catch {
    return [];
  }
}

function savePendingBoxFlagLocally(payload: BoxFlagPayload): StoredPendingBoxFlag {
  const entry: StoredPendingBoxFlag = {
    ...payload,
    localId: `bf_local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      const existing = getPendingBoxFlags();
      const next = [entry, ...existing].slice(0, 50);
      window.localStorage.setItem(PENDING_BOX_FLAGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }

  return entry;
}

export async function submitBoxFlag(rawPayload: BoxFlagPayload): Promise<BoxFlagSubmitResult> {
  const payload: BoxFlagPayload = {
    ...rawPayload,
    oldBoxPct: clampBoxPct(rawPayload.oldBoxPct),
    proposedBoxPct: clampBoxPct(rawPayload.proposedBoxPct),
    affectedCount: Math.max(0, Math.round(rawPayload.affectedCount)),
    note: rawPayload.note.trim().slice(0, 2000),
    app: 'web',
  };

  const opsBaseUrl = resolveBoxFlagsOpsBaseUrl();
  if (!opsBaseUrl) {
    const localEntry = savePendingBoxFlagLocally(payload);
    return {
      ok: true,
      mode: 'offline',
      id: localEntry.localId,
      status: 'saved_offline',
      payload,
    };
  }

  try {
    const res = await fetch(`${opsBaseUrl}/api/box-flags`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      let errDetail = `HTTP ${res.status}`;
      try {
        const errJson = (await res.json()) as { error?: string; message?: string };
        if (errJson?.error || errJson?.message) {
          errDetail = `${errDetail}: ${errJson.error || errJson.message}`;
        }
      } catch {
        // Ignore parse failure
      }
      const localEntry = savePendingBoxFlagLocally(payload);
      return {
        ok: true,
        mode: 'offline',
        id: localEntry.localId,
        status: 'saved_offline',
        errorMessage: `Ops server returned ${errDetail}. Saved locally for manual batch run.`,
        payload,
      };
    }

    const data = (await res.json()) as {
      ok?: boolean;
      id?: string;
      status?: string;
      dispatchSent?: boolean;
    };

    return {
      ok: Boolean(data.ok ?? true),
      mode: 'remote',
      id: data.id || `bf_${Date.now().toString(36)}`,
      status: data.status || 'pending',
      dispatchSent: Boolean(data.dispatchSent),
      payload,
    };
  } catch (err) {
    const localEntry = savePendingBoxFlagLocally(payload);
    const reason = err instanceof Error ? err.message : 'Network unavailable';
    return {
      ok: true,
      mode: 'offline',
      id: localEntry.localId,
      status: 'saved_offline',
      errorMessage: `Unable to reach Ops server (${reason}). Saved locally for manual batch run.`,
      payload,
    };
  }
}

export function downloadBoxFlagJson(payload: BoxFlagPayload): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const cleanJson = JSON.stringify(payload, null, 2);
  const blob = new Blob([cleanJson], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const safeMs = payload.manuscriptId.replace(/[^a-z0-9_-]/gi, '_');
  const safeBook = payload.book.replace(/[^a-z0-9_-]/gi, '_');
  const filename = `box-flag-${safeMs}-${safeBook}-${payload.chapter}-${payload.verse}-w${payload.wordIndex}.json`;

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
