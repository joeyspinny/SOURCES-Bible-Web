import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  BellOff,
  CheckCheck,
  CheckCircle2,
  Crown,
  Sparkles,
  X,
} from 'lucide-react';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeAuthEngagement,
  type EngagementNotification,
} from '../utils/authEngagementApi';
import '../styles/engagementHub.css';

export interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateDeepLink?: (deepLink: string, notification: EngagementNotification) => void;
}

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString();
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
  onNavigateDeepLink,
}) => {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const [notifications, setNotifications] = useState<EngagementNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    void fetchNotifications(40).then((res) => {
      if (cancelled) return;
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
      setOffline(Boolean(res.offline));
      setLoading(false);
    });
    const unsub = subscribeAuthEngagement((snap) => {
      setUnreadCount(snap.unreadNotifications);
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (dialogs.length > 0 && dialogs[dialogs.length - 1] !== backdropRef.current) {
        return;
      }
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleMarkAllRead = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await markAllNotificationsRead();
    } finally {
      setMarkingAll(false);
    }
  };

  const handleCardClick = async (item: EngagementNotification) => {
    if (!item.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      void markNotificationRead(item.id);
    }
    if (item.deepLink && onNavigateDeepLink) {
      onClose();
      onNavigateDeepLink(item.deepLink, { ...item, isRead: true });
    }
  };

  const renderBadge = (item: EngagementNotification) => {
    if (item.kind === 'mapping_accepted') {
      return (
        <span className="eh-notif-badge eh-notif-badge--accepted">
          +{item.xpAwarded || 50} XP
        </span>
      );
    }
    if (item.kind === 'feedback_acted_on') {
      return (
        <span className="eh-notif-badge eh-notif-badge--cocreator">
          +{item.xpAwarded || 100} XP · Co-Creator
        </span>
      );
    }
    if (item.kind === 'tier_up') {
      return (
        <span className="eh-notif-badge eh-notif-badge--tier">
          Tier Up
        </span>
      );
    }
    if (item.xpAwarded > 0) {
      return (
        <span className="eh-notif-badge eh-notif-badge--accepted">
          +{item.xpAwarded} XP
        </span>
      );
    }
    return null;
  };

  const renderIcon = (item: EngagementNotification) => {
    if (item.kind === 'mapping_accepted') {
      return (
        <span className="eh-notif-icon eh-notif-icon--accepted" aria-hidden="true">
          <CheckCircle2 size={16} />
        </span>
      );
    }
    if (item.kind === 'feedback_acted_on') {
      return (
        <span className="eh-notif-icon eh-notif-icon--cocreator" aria-hidden="true">
          <Sparkles size={16} />
        </span>
      );
    }
    return (
      <span className="eh-notif-icon eh-notif-icon--tier" aria-hidden="true">
        <Crown size={16} />
      </span>
    );
  };

  const drawerContent = (
    <div
      ref={backdropRef}
      className="eh-backdrop eh-backdrop--drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="eh-notifications-title"
      data-testid="notifications-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="eh-drawer">
        <div className="eh-drawer-handle" aria-hidden="true" />
        <header className="eh-drawer-header">
          <div className="eh-drawer-header-top">
            <div className="eh-drawer-title-group">
              <div className="eh-eyebrow">Contributor Updates</div>
              <div className="eh-notif-heading-row">
                <h2 id="eh-notifications-title" className="eh-drawer-title">
                  Notifications
                </h2>
                {unreadCount > 0 && (
                  <span className="eh-unread-pill">{unreadCount} unread</span>
                )}
              </div>
            </div>
            <div className="eh-drawer-header-actions">
              <button
                type="button"
                className="eh-subtle-btn"
                data-testid="notifications-mark-all-read"
                disabled={markingAll || unreadCount === 0}
                onClick={() => void handleMarkAllRead()}
              >
                <CheckCheck size={14} />
                <span>Mark all read</span>
              </button>
              <button
                type="button"
                className="eh-icon-btn"
                onClick={onClose}
                aria-label="Close notifications"
              >
                <X size={17} />
              </button>
            </div>
          </div>
        </header>

        <div className="eh-drawer-body">
          {offline && (
            <div className="eh-offline-pill">
              Offline · showing last synced notifications
            </div>
          )}

          {loading && notifications.length === 0 ? (
            <div className="eh-empty-state">
              <p className="eh-empty-desc">Checking for updates…</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="eh-empty-state" data-testid="notifications-empty-state">
              <div className="eh-empty-icon" aria-hidden="true">
                <BellOff size={22} />
              </div>
              <h3 className="eh-empty-title">Quiet archive for now</h3>
              <p className="eh-empty-desc">
                When a manuscript mapping fix you suggested is accepted, or product feedback you shared is acted on, you will see it here.
              </p>
            </div>
          ) : (
            <div className="eh-notif-list">
              {notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`eh-notif-card${!item.isRead ? ' is-unread' : ''}`}
                  data-testid={`notification-item-${item.id}`}
                  onClick={() => void handleCardClick(item)}
                >
                  {renderIcon(item)}
                  <div className="eh-notif-content">
                    <div className="eh-notif-top">
                      {renderBadge(item)}
                      <span className="eh-notif-time">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <div className="eh-notif-title">
                      {!item.isRead && <span className="eh-unread-dot" aria-hidden="true" />}
                      <span>{item.title}</span>
                    </div>
                    {item.body && <p className="eh-notif-body">{item.body}</p>}
                    {item.deepLink && (
                      <span className="eh-notif-link">
                        <span>Open in archive</span>
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(drawerContent, document.body)
    : drawerContent;
};

export default NotificationsDrawer;
