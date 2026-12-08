const DEFAULT_OPS_URL = 'https://sources-bible-ops.sources-bible.workers.dev';
const PENDING_FIXES_STORAGE_KEY = 'sources_bbox_pending_fixes_v1';
const LOCAL_OVERRIDES_STORAGE_KEY = 'sources_bbox_local_overrides_v1';

export interface BboxRectPct {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BboxRectPx {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SubmitBboxFixPayload {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  manuscriptId: string;
  manuscriptName: string;
  folio: string;
  column: number;
  wordIdx: number;
  ancientLetters: string;
  originalWord: string;
  gloss: string;
  oldBoxPct: BboxRectPct;
  newBoxPct: BboxRectPct;
  oldBoxPx: BboxRectPx;
  newBoxPx: BboxRectPx;
  annotatedCropDataUrl: string;
  reporterEmail?: string;
  shareUrl?: string;
}

export interface BboxFixStatusRecord {
  id: string;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  manuscriptId: string;
  wordIdx: number;
  originalWord: string;
  ancientLetters: string;
  status: 'verifying' | 'accepted' | 'needs_adjustment' | 'error';
  geminiVerified?: boolean;
  geminiConfidence?: number;
  geminiReason?: string;
  commitSha?: string | null;
  etaText?: string;
  shareUrl?: string;
  createdAt: number;
  updatedAt?: number;
}

function getOpsBaseUrl(): string {
  const configured = (import.meta.env.VITE_OPS_URL as string | undefined)?.trim();
  return (configured || DEFAULT_OPS_URL).replace(/\/$/, '');
}

export function getLocalBboxOverrideKey(
  bookId: string,
  chapter: number,
  verse: number,
  manuscriptId: string,
  wordIdx: number
): string {
  return `${bookId}:${chapter}:${verse}:${manuscriptId}:${wordIdx}`;
}

export function loadLocalBboxOverrides(): Record<string, { pct: BboxRectPct; px: BboxRectPx }> {
  try {
    const raw = window.localStorage.getItem(LOCAL_OVERRIDES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveLocalBboxOverride(
  key: string,
  pct: BboxRectPct,
  px: BboxRectPx
): void {
  try {
    const map = loadLocalBboxOverrides();
    map[key] = { pct, px };
    window.localStorage.setItem(LOCAL_OVERRIDES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPendingBboxFixes(): BboxFixStatusRecord[] {
  try {
    const raw = window.localStorage.getItem(PENDING_FIXES_STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function savePendingBboxFixes(items: BboxFixStatusRecord[]): void {
  try {
    window.localStorage.setItem(PENDING_FIXES_STORAGE_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertPendingBboxFix(record: BboxFixStatusRecord): void {
  const existing = loadPendingBboxFixes().filter((item) => item.id !== record.id);
  existing.unshift(record);
  savePendingBboxFixes(existing);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sources-bbox-fixes-changed'));
  }
}

export function dismissBboxFixNotification(id: string): void {
  const filtered = loadPendingBboxFixes().filter((item) => item.id !== id);
  savePendingBboxFixes(filtered);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sources-bbox-fixes-changed'));
  }
}

/**
 * Generates a crisp annotated crop PNG of the manuscript around the proposed bounding box
 * so Gemini Vision can visually confirm that the box cleanly frames the exact ancient ink strokes.
 */
export async function buildAnnotatedBboxCropDataUrl(
  imageSrc: string,
  newBoxPct: BboxRectPct,
  oldBoxPct: BboxRectPct
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;

        // Generous surrounding context window (~3x box size) so Gemini sees neighboring words & lines
        const padX = Math.max(newBoxPct.w * 1.4, 14);
        const padY = Math.max(newBoxPct.h * 2.1, 10);
        const cx1 = Math.max(0, newBoxPct.x - padX);
        const cy1 = Math.max(0, newBoxPct.y - padY);
        const cx2 = Math.min(100, newBoxPct.x + newBoxPct.w + padX);
        const cy2 = Math.min(100, newBoxPct.y + newBoxPct.h + padY);

        const sx = (cx1 / 100) * iw;
        const sy = (cy1 / 100) * ih;
        const sw = Math.max(20, ((cx2 - cx1) / 100) * iw);
        const sh = Math.max(20, ((cy2 - cy1) / 100) * ih);

        const outW = 720;
        const outH = Math.max(200, Math.min(540, Math.round((sh / sw) * outW)));
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }

        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

        // Draw previous box faintly in dashed slate-blue for comparison
        const ox = (((oldBoxPct.x / 100) * iw - sx) / sw) * outW;
        const oy = (((oldBoxPct.y / 100) * ih - sy) / sh) * outH;
        const ow = (((oldBoxPct.w / 100) * iw) / sw) * outW;
        const oh = (((oldBoxPct.h / 100) * ih) / sh) * outH;
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = 'rgba(90, 145, 220, 0.72)';
        ctx.lineWidth = 2;
        ctx.strokeRect(ox, oy, ow, oh);
        ctx.restore();

        // Draw contributor's proposed new box crisply in bright gold/green
        const nx = (((newBoxPct.x / 100) * iw - sx) / sw) * outW;
        const ny = (((newBoxPct.y / 100) * ih - sy) / sh) * outH;
        const nw = (((newBoxPct.w / 100) * iw) / sw) * outW;
        const nh = (((newBoxPct.h / 100) * ih) / sh) * outH;

        ctx.fillStyle = 'rgba(246, 202, 89, 0.14)';
        ctx.fillRect(nx, ny, nw, nh);
        ctx.strokeStyle = '#FFBE2E';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(nx, ny, nw, nh);

        resolve(canvas.toDataURL('image/jpeg', 0.86));
      } catch {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = imageSrc;
  });
}

export async function submitBboxFix(
  payload: SubmitBboxFixPayload
): Promise<BboxFixStatusRecord> {
  const endpoint = `${getOpsBaseUrl()}/api/bbox-fix`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.item) {
    throw new Error(data?.error || `Submission failed (HTTP ${res.status})`);
  }
  const record = data.item as BboxFixStatusRecord;
  upsertPendingBboxFix(record);
  return record;
}

export async function fetchBboxFixStatus(id: string): Promise<BboxFixStatusRecord | null> {
  try {
    const endpoint = `${getOpsBaseUrl()}/api/bbox-fix/${encodeURIComponent(id)}`;
    const res = await fetch(endpoint, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return (data?.item as BboxFixStatusRecord) ?? null;
  } catch {
    return null;
  }
}
