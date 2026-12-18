import React, { useEffect, useState } from 'react';
import { useLanguage } from '../i18n';
import { CheckCircle2, Clock, Loader2, Sparkles, X, AlertTriangle } from 'lucide-react';
import {
  dismissBboxFixNotification,
  fetchBboxFixStatus,
  loadPendingBboxFixes,
  upsertPendingBboxFix,
  type BboxFixStatusRecord,
} from '../utils/bboxFixClient';

export const BboxFixToastTray: React.FC = () => {
  const { t } = useLanguage();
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

  const verifyingIds = items
    .filter((item) => item.status === 'verifying')
    .map((item) => item.id)
    .join(',');

  useEffect(() => {
    if (!verifyingIds) return;
    const ids = verifyingIds.split(',').filter(Boolean);
    let stopped = false;

    const poll = async () => {
      for (const id of ids) {
        if (stopped) return;
        const latest = await fetchBboxFixStatus(id);
        if (latest && latest.status !== 'verifying') {
          upsertPendingBboxFix(latest);
        }
      }
    };

    const timer = window.setInterval(poll, 3200);
    // Quick initial poll after 2.2s
    const initial = window.setTimeout(poll, 2200);
    return () => {
      stopped = true;
      window.clearInterval(timer);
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
                    <span>{t('bbox.checking')}</span>
                  </>
                ) : item.status === 'accepted' ? (
                  <>
                    <CheckCircle2 size={13} />
                    <span>{t('bbox.accepted')}</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle size={13} />
                    <span>{t('bbox.nudge')}</span>
                  </>
                )}
              </span>
              <button
                type="button"
                className="bbox-toast-close"
                onClick={() => dismissBboxFixNotification(item.id)}
                aria-label={t('bbox.dismiss')}
              >
                <X size={13} />
              </button>
            </div>

            <div className="bbox-toast-ref">{refLabel}</div>

            {item.status === 'verifying' && (
              <p className="bbox-toast-body">
                {t('bbox.verifyingBody')}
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
                      t('bbox.eta')}
                  </span>
                </div>
              </>
            )}

            {(item.status === 'needs_adjustment' || item.status === 'error') && (
              <p className="bbox-toast-body">
                {item.geminiReason ||
                  t('bbox.needsAdjust')}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};
