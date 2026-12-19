import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Loader2, Sparkles, X, AlertTriangle } from 'lucide-react';
import {
  dismissBboxFixNotification,
  fetchBboxFixStatus,
  loadPendingBboxFixes,
  upsertPendingBboxFix,
  type BboxFixStatusRecord,
} from '../utils/bboxFixClient';

const MAX_VERIFYING_AGE_MS = 10 * 60 * 1000;
const MAX_POLL_ATTEMPTS = 20;
const POLL_INTERVAL_MS = 4000;
const INITIAL_POLL_DELAY_MS = 2500;

export const BboxFixToastTray: React.FC = () => {
  const [items, setItems] = useState<BboxFixStatusRecord[]>(() => loadPendingBboxFixes());

  useEffect(() => {
    const sync = () => setItems(loadPendingBboxFixes());
    window.addEventListener('sources-bbox-fixes-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('sources-bbox-fixes-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const now = Date.now();
  const verifyingIds = items
    .filter(
      (item) =>
        item.status === 'verifying' &&
        Number.isFinite(item.createdAt) &&
        now - item.createdAt < MAX_VERIFYING_AGE_MS,
    )
    .map((item) => item.id)
    .join(',');

  useEffect(() => {
    if (!verifyingIds) return;
    const ids = verifyingIds.split(',').filter(Boolean);
    let stopped = false;
    let inFlight = false;
    let attempts = 0;
    let timer: number | null = null;

    const stopPolling = () => {
      stopped = true;
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    const poll = async () => {
      if (stopped || inFlight) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (attempts >= MAX_POLL_ATTEMPTS) {
        stopPolling();
        return;
      }
      attempts += 1;
      inFlight = true;
      try {
        for (const id of ids) {
          if (stopped) return;
          const latest = await fetchBboxFixStatus(id);
          if (latest && latest.status !== 'verifying') {
            upsertPendingBboxFix(latest);
          }
        }
        if (attempts >= MAX_POLL_ATTEMPTS) {
          stopPolling();
        }
      } finally {
        inFlight = false;
      }
    };

    timer = window.setInterval(() => {
      void poll();
    }, POLL_INTERVAL_MS);
    // Quick initial poll after 2.5s
    const initial = window.setTimeout(() => {
      void poll();
    }, INITIAL_POLL_DELAY_MS);
    return () => {
      stopPolling();
      window.clearTimeout(initial);
    };
  }, [verifyingIds]);

  // Show up to 3 most recent active/recent notifications (auto-hide items older than 2 hours)
  const visible = items
    .filter((item) => Date.now() - item.createdAt < 2 * 60 * 60 * 1000)
    .slice(0, 3);

  if (visible.length === 0) return null;

  return (
    <div className="bbox-toast-tray" aria-live="polite" data-testid="bbox-fix-toast-tray">
      {visible.map((item) => {
        const refLabel = `${item.bookName} ${item.chapter}:${item.verse} · ${item.originalWord || item.ancientLetters}`;
        return (
          <div
            key={item.id}
            className={`bbox-toast-card is-${item.status}`}
            role="status"
          >
            <div className="bbox-toast-head">
              <span className="bbox-toast-badge">
                {item.status === 'verifying' ? (
                  <>
                    <Loader2 size={13} className="bbox-spin" />
                    <span>Gemini Checking Alignment…</span>
                  </>
                ) : item.status === 'accepted' ? (
                  <>
                    <CheckCircle2 size={13} />
                    <span>Gemini Confirmed &amp; Accepted</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle size={13} />
                    <span>Gemini Suggested a Small Nudge</span>
                  </>
                )}
              </span>
              <button
                type="button"
                className="bbox-toast-close"
                onClick={() => dismissBboxFixNotification(item.id)}
                aria-label="Dismiss notification"
              >
                <X size={13} />
              </button>
            </div>

            <div className="bbox-toast-ref">{refLabel}</div>

            {item.status === 'verifying' && (
              <p className="bbox-toast-body">
                Gemini Vision is inspecting your adjusted box on the manuscript. Keep reading — we’ll
                notify you right here as soon as it’s confirmed.
              </p>
            )}

            {item.status === 'accepted' && (
              <>
                {item.geminiReason && (
                  <p className="bbox-toast-body">
                    <Sparkles size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                    {item.geminiReason}
                  </p>
                )}
                <div className="bbox-toast-eta">
                  <Clock size={12} />
                  <span>
                    {item.etaText ||
                      'Submitted automatically — will be updated for all users in ~3–5 minutes.'}
                  </span>
                </div>
              </>
            )}

            {(item.status === 'needs_adjustment' || item.status === 'error') && (
              <p className="bbox-toast-body">
                {item.geminiReason ||
                  'Gemini could not confirm the letters inside the box yet. Try nudging or stretching the box slightly and re-submitting.'}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};
