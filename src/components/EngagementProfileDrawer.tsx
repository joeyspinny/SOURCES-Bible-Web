import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Crown,
  EyeOff,
  LogIn,
  LogOut,
  Shield,
  Sparkles,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  ENGAGEMENT_TIERS,
  fetchAuthMe,
  fetchLeaderboard,
  fetchNotifications,
  getAuthEngagementSnapshot,
  logoutSession,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeAuthEngagement,
  updateAuthProfile,
  type AuthEngagementSnapshot,
  type EngagementNotification,
  type LeaderboardResponse,
} from '../utils/authEngagementApi';
import { OptionalLoginPrompt } from './OptionalLoginPrompt';
import '../styles/engagementHub.css';

export type EngagementDrawerTab = 'journey' | 'leaderboard' | 'feed';

export interface EngagementProfileDrawerProps {
  isOpen: boolean;
  initialTab?: EngagementDrawerTab;
  onClose: () => void;
  onRequestSignIn?: () => void;
  onNavigateAction?: (actionKey: string) => void;
  onNavigateDeepLink?: (deepLink: string) => void;
  onOpenNotifications?: () => void;
  onOpenAppImprovements?: (itemId?: string) => void;
}

const TIER_ICONS: Record<number, React.ReactNode> = {
  1: <Sparkles size={15} />,
  2: <CheckCircle2 size={15} />,
  3: <Award size={15} />,
  4: <Shield size={15} />,
  5: <Crown size={15} />,
};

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

export const EngagementProfileDrawer: React.FC<EngagementProfileDrawerProps> = ({
  isOpen,
  initialTab = 'journey',
  onClose,
  onRequestSignIn,
  onNavigateAction,
  onNavigateDeepLink,
  onOpenAppImprovements,
}) => {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<'journey' | 'leaderboard'>(
    initialTab === 'leaderboard' ? 'leaderboard' : 'journey',
  );
  const [snapshot, setSnapshot] = useState<AuthEngagementSnapshot>(() =>
    getAuthEngagementSnapshot(),
  );
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(null);
  const [loadingBoard, setLoadingBoard] = useState(false);

  const [notifications, setNotifications] = useState<EngagementNotification[]>([]);
  const [notifUnreadCount, setNotifUnreadCount] = useState<number>(
    () => getAuthEngagementSnapshot().unreadNotifications,
  );
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [markingAllRead, setMarkingAllRead] = useState(false);

  const [nameInput, setNameInput] = useState(snapshot.engagement.displayName);
  const [savingName, setSavingName] = useState(false);
  const [savingOptIn, setSavingOptIn] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [internalSignInOpen, setInternalSignInOpen] = useState(false);

  const onCloseRef = useRef(onClose);
  const onOpenAppImprovementsRef = useRef(onOpenAppImprovements);
  onCloseRef.current = onClose;
  onOpenAppImprovementsRef.current = onOpenAppImprovements;

  useEffect(() => {
    if (!isOpen) return;
    if (initialTab === 'feed' && onOpenAppImprovementsRef.current) {
      onCloseRef.current();
      onOpenAppImprovementsRef.current();
      return;
    }
    let cancelled = false;
    setActiveTab(initialTab === 'leaderboard' ? 'leaderboard' : 'journey');
    setProfileNotice(null);
    setProfileError(null);
    void fetchAuthMe();
    setLoadingNotifs(true);
    void fetchNotifications(40).then((res) => {
      if (cancelled) return;
      setNotifications(res.notifications);
      setNotifUnreadCount(res.unreadCount);
      setLoadingNotifs(false);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, initialTab]);

  useEffect(() => {
    const unsub = subscribeAuthEngagement((next) => {
      setSnapshot(next);
      setNotifUnreadCount(next.unreadNotifications);
      setNameInput((prev) => {
        if (!prev.trim()) return next.engagement.displayName;
        return prev;
      });
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (isOpen) {
      setNameInput(snapshot.engagement.displayName);
    }
    // Sync only when drawer opens or authenticated user name changes externally
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, snapshot.user?.displayName]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'leaderboard') return;
    let cancelled = false;
    setLoadingBoard(true);
    void fetchLeaderboard(30).then((res) => {
      if (!cancelled) {
        setLeaderboard(res);
        setLoadingBoard(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeTab, snapshot.engagement.showOnLeaderboard, snapshot.engagement.displayName]);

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

  const { authenticated, user, engagement, offline } = snapshot;

  const handleMarkAllRead = async () => {
    if (markingAllRead || notifUnreadCount === 0) return;
    setMarkingAllRead(true);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setNotifUnreadCount(0);
    try {
      await markAllNotificationsRead();
    } finally {
      setMarkingAllRead(false);
    }
  };

  const handleNotificationClick = (item: EngagementNotification) => {
    if (!item.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
      );
      setNotifUnreadCount((c) => Math.max(0, c - 1));
      void markNotificationRead(item.id);
    }
    if (item.deepLink && onNavigateDeepLink) {
      onClose();
      onNavigateDeepLink(item.deepLink);
    }
  };

  const renderNotifBadge = (item: EngagementNotification) => {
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
      return <span className="eh-notif-badge eh-notif-badge--tier">Tier Up</span>;
    }
    if (item.xpAwarded > 0) {
      return (
        <span className="eh-notif-badge eh-notif-badge--accepted">+{item.xpAwarded} XP</span>
      );
    }
    return null;
  };

  const renderNotifIcon = (item: EngagementNotification) => {
    if (item.kind === 'mapping_accepted') {
      return (
        <span className="eh-notif-icon eh-notif-icon--accepted" aria-hidden="true">
          <CheckCircle2 size={15} />
        </span>
      );
    }
    if (item.kind === 'feedback_acted_on') {
      return (
        <span className="eh-notif-icon eh-notif-icon--cocreator" aria-hidden="true">
          <Sparkles size={15} />
        </span>
      );
    }
    return (
      <span className="eh-notif-icon eh-notif-icon--tier" aria-hidden="true">
        <Crown size={15} />
      </span>
    );
  };

  const handleToggleLeaderboardOptIn = async () => {
    if (savingOptIn) return;
    setSavingOptIn(true);
    setProfileError(null);
    setProfileNotice(null);
    const nextVal = !engagement.showOnLeaderboard;
    try {
      const res = await updateAuthProfile({ showOnLeaderboard: nextVal });
      if (res.ok) {
        setProfileNotice(
          nextVal
            ? 'Your contributor name is now visible on the community leaderboard.'
            : 'Anonymous mode enabled. You still appear on the shared leaderboard under an anonymous placeholder.',
        );
      } else if (res.error) {
        setProfileError(res.error);
      }
      const freshBoard = await fetchLeaderboard(30);
      setLeaderboard(freshBoard);
    } finally {
      setSavingOptIn(false);
    }
  };

  const handleSaveDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingName) return;
    setSavingName(true);
    setProfileError(null);
    setProfileNotice(null);
    try {
      const res = await updateAuthProfile({ displayName: nameInput });
      if (res.ok) {
        setNameInput(res.engagement.displayName);
        setProfileNotice('Display name saved.');
        if (activeTab === 'leaderboard') {
          const freshBoard = await fetchLeaderboard(30);
          setLeaderboard(freshBoard);
        }
      } else {
        setProfileError(res.error || 'Could not update display name.');
      }
    } finally {
      setSavingName(false);
    }
  };

  const handleOpenSignIn = () => {
    if (onRequestSignIn) {
      onRequestSignIn();
    } else {
      setInternalSignInOpen(true);
    }
  };

  const completedMilestonesCount = engagement.milestones.filter((m) => m.completed).length;

  const drawerContent = (
    <>
      <div
        ref={backdropRef}
        className="eh-backdrop eh-backdrop--drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="eh-profile-drawer-title"
        data-testid="engagement-profile-drawer"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <aside className="eh-drawer eh-drawer--wide">
          <div className="eh-drawer-handle" aria-hidden="true" />
          <header className="eh-drawer-header">
            <div className="eh-drawer-header-top">
              <div className="eh-drawer-title-group">
                <div className="eh-tier-chip">
                  {TIER_ICONS[engagement.tierLevel] ?? <Sparkles size={14} />}
                  <span>
                    Tier {engagement.tierLevel} · {engagement.tierName}
                  </span>
                </div>
                <h2 id="eh-profile-drawer-title" className="eh-drawer-title">
                  {engagement.displayName}
                </h2>
              </div>
              <div className="eh-drawer-header-actions">
                <button
                  type="button"
                  className="eh-icon-btn"
                  onClick={onClose}
                  aria-label="Close contributor profile"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            <div className="eh-tabs eh-tabs--two" role="tablist" aria-label="Contributor views">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'journey'}
                className={`eh-tab-btn${activeTab === 'journey' ? ' is-active' : ''}`}
                data-testid="engagement-tab-journey"
                onClick={() => setActiveTab('journey')}
              >
                Profile
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'leaderboard'}
                className={`eh-tab-btn${activeTab === 'leaderboard' ? ' is-active' : ''}`}
                data-testid="engagement-tab-leaderboard"
                onClick={() => setActiveTab('leaderboard')}
              >
                Leaderboard
              </button>
            </div>
          </header>

          <div className="eh-drawer-body">
            {offline && (
              <div className="eh-offline-pill">
                Showing cached local progress · syncs automatically when online
              </div>
            )}

            {activeTab === 'journey' ? (
              <div className="eh-stack" role="tabpanel" aria-label="Profile">
                {/* Current Tier Hero Card */}
                <section className="eh-hero-card">
                  <div className="eh-hero-top">
                    <div>
                      <div className="eh-eyebrow">Current Standing</div>
                      <div className="eh-hero-tier-row">
                        <span className="eh-hero-tier-name">{engagement.tierName}</span>
                        <span className="eh-xp-pill">{engagement.xp} XP</span>
                      </div>
                      <p className="eh-hero-tagline">{engagement.tier.tagline}</p>
                    </div>
                  </div>

                  <div className="eh-progress-wrap">
                    <div
                      className="eh-progress-track"
                      role="progressbar"
                      aria-valuenow={engagement.progressPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="eh-progress-fill"
                        style={{ width: `${engagement.progressPct}%` }}
                      />
                    </div>
                    <div className="eh-progress-caption">
                      {engagement.nextTier ? (
                        <span>
                          <strong>{engagement.xpToNextTier} XP</strong> to{' '}
                          <strong>{engagement.nextTier.name}</strong> (Tier {engagement.nextTier.level})
                        </span>
                      ) : (
                        <span>Highest honor unlocked — Co-Creator</span>
                      )}
                      <span className="eh-mono-pct">{engagement.progressPct}%</span>
                    </div>
                  </div>

                  <div className="eh-stats-grid">
                    <div className="eh-stat-cell">
                      <span className="eh-stat-num">{engagement.counts.validations}</span>
                      <span className="eh-stat-label">Validations</span>
                    </div>
                    <div className="eh-stat-cell">
                      <span className="eh-stat-num">{engagement.counts.acceptedFixes}</span>
                      <span className="eh-stat-label">Accepted Fixes</span>
                    </div>
                    <div className="eh-stat-cell">
                      <span className="eh-stat-num">{engagement.counts.feedbackActedOn}</span>
                      <span className="eh-stat-label">Feedback Acted On</span>
                    </div>
                  </div>
                </section>

                {/* Notifications & Updates Inbox */}
                <section
                  className="eh-section-card"
                  data-testid="profile-notifications-section"
                  aria-label="Notifications & Updates"
                >
                  <div className="eh-section-head eh-notif-section-head">
                    <div className="eh-notif-heading-row">
                      <h3 className="eh-section-title">
                        <Bell size={15} aria-hidden="true" />
                        <span>Notifications &amp; Updates</span>
                      </h3>
                      {notifUnreadCount > 0 && (
                        <span className="eh-unread-pill" data-testid="profile-notifs-unread-pill">
                          {notifUnreadCount} unread
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="eh-subtle-btn eh-subtle-btn--compact"
                      data-testid="notifications-mark-all-read"
                      disabled={markingAllRead || notifUnreadCount === 0}
                      onClick={() => void handleMarkAllRead()}
                    >
                      <CheckCheck size={13} aria-hidden="true" />
                      <span>Mark all read</span>
                    </button>
                  </div>

                  {loadingNotifs && notifications.length === 0 ? (
                    <div className="eh-empty-inline">Checking for updates…</div>
                  ) : notifications.length === 0 ? (
                    <div
                      className="eh-empty-state eh-empty-state--compact"
                      data-testid="notifications-empty-state"
                    >
                      <div className="eh-empty-icon" aria-hidden="true">
                        <BellOff size={18} />
                      </div>
                      <h4 className="eh-empty-title">Quiet archive for now</h4>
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
                          onClick={() => handleNotificationClick(item)}
                        >
                          {renderNotifIcon(item)}
                          <div className="eh-notif-content">
                            <div className="eh-notif-top">
                              {renderNotifBadge(item)}
                              <span className="eh-notif-time">
                                {formatRelativeTime(item.createdAt)}
                              </span>
                            </div>
                            <div className="eh-notif-title">
                              {!item.isRead && (
                                <span className="eh-unread-dot" aria-hidden="true" />
                              )}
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

                  {onOpenAppImprovements && (
                    <button
                      type="button"
                      className="eh-improvements-link-btn"
                      data-testid="profile-open-improvements-btn"
                      onClick={() => {
                        onClose();
                        onOpenAppImprovements();
                      }}
                    >
                      <span className="eh-improvements-link-copy">
                        <Sparkles size={14} aria-hidden="true" />
                        <span>Browse App &amp; Mapping Improvements</span>
                      </span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  )}
                </section>

                {/* 5-Level Engagement Ladder */}
                <section className="eh-section-card">
                  <div className="eh-section-head">
                    <h3 className="eh-section-title">5-Level Contribution Ladder</h3>
                    <span className="eh-section-meta">Explorer → Co-Creator</span>
                  </div>
                  <ol className="eh-ladder-list">
                    {ENGAGEMENT_TIERS.map((tier) => {
                      const isCurrent = tier.level === engagement.tierLevel;
                      const isUnlocked = tier.level <= engagement.tierLevel;
                      return (
                        <li
                          key={tier.id}
                          className={`eh-ladder-item${isCurrent ? ' is-current' : ''}${
                            isUnlocked ? ' is-unlocked' : ''
                          }`}
                        >
                          <div className="eh-ladder-marker" aria-hidden="true">
                            {isUnlocked ? <Check size={12} /> : <span>{tier.level}</span>}
                          </div>
                          <div className="eh-ladder-content">
                            <div className="eh-ladder-row">
                              <span className="eh-ladder-name">
                                {tier.name}
                                {isCurrent && <span className="eh-current-tag">Current</span>}
                              </span>
                              <span className="eh-ladder-xp">{tier.minXp}+ XP</span>
                            </div>
                            <p className="eh-ladder-desc">{tier.unlockSummary}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>

                {/* Interactive Onboarding Checklist */}
                <section className="eh-section-card">
                  <div className="eh-section-head">
                    <h3 className="eh-section-title">Next Steps</h3>
                    <span className="eh-section-meta">
                      {completedMilestonesCount}/{engagement.milestones.length} completed
                    </span>
                  </div>
                  <div className="eh-checklist">
                    {engagement.milestones.map((m) => {
                      const clickable = Boolean(onNavigateAction && m.actionKey);
                      return (
                        <button
                          key={m.key}
                          type="button"
                          className={`eh-check-item${m.completed ? ' is-done' : ''}`}
                          disabled={!clickable}
                          onClick={() => {
                            if (clickable && m.actionKey) {
                              onClose();
                              onNavigateAction?.(m.actionKey);
                            }
                          }}
                        >
                          <span className="eh-check-circle" aria-hidden="true">
                            {m.completed && <Check size={12} />}
                          </span>
                          <span className="eh-check-text">
                            <span className="eh-check-label">{m.label}</span>
                            <span className="eh-check-desc">{m.description}</span>
                          </span>
                          <span className="eh-check-right">
                            <span className="eh-check-xp">+{m.xp} XP</span>
                            {clickable && !m.completed && (
                              <ChevronRight size={14} className="eh-check-arrow" aria-hidden="true" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {onNavigateAction && (
                    <button
                      type="button"
                      className="eh-text-link eh-replay-intro-link"
                      data-testid="profile-replay-intro-btn"
                      onClick={() => {
                        onClose();
                        onNavigateAction('replay_intro');
                      }}
                    >
                      Replay Narrative Intro Essay →
                    </button>
                  )}
                </section>

                {/* Compact Optional Account Card */}
                <section className="eh-account-card">
                  {authenticated && user ? (
                    <div className="eh-account-row">
                      <div className="eh-account-info">
                        {user.avatarUrl ? (
                          <img
                            src={user.avatarUrl}
                            alt=""
                            className="eh-avatar-img"
                          />
                        ) : (
                          <span className="eh-avatar-fallback" aria-hidden="true">
                            <User size={16} />
                          </span>
                        )}
                        <div className="eh-account-meta">
                          <div className="eh-account-name">{user.displayName}</div>
                          <div className="eh-account-sub">
                            Signed in via {user.provider}
                            {user.email ? ` · ${user.email}` : ''}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="eh-subtle-btn"
                        data-testid="auth-logout-btn"
                        onClick={() => void logoutSession()}
                      >
                        <LogOut size={14} />
                        <span>Sign out</span>
                      </button>
                    </div>
                  ) : (
                    <div className="eh-account-row">
                      <div className="eh-account-info">
                        <span className="eh-avatar-fallback" aria-hidden="true">
                          <User size={16} />
                        </span>
                        <div className="eh-account-meta">
                          <div className="eh-account-name">Guest Scholar</div>
                          <div className="eh-account-sub">
                            Optional sign-in syncs progress &amp; notifications
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="eh-primary-btn eh-primary-btn--compact"
                        data-testid="drawer-open-signin-btn"
                        onClick={handleOpenSignIn}
                      >
                        <LogIn size={14} />
                        <span>Sign in</span>
                      </button>
                    </div>
                  )}
                </section>
              </div>
            ) : (
              <div className="eh-stack" role="tabpanel" aria-label="Leaderboard">
                {/* Explicit Privacy-First Leaderboard Opt-In Toggle */}
                <section className="eh-section-card">
                  <div className="eh-optin-row">
                    <div className="eh-optin-text">
                      <div className="eh-optin-title">Show my name on leaderboard</div>
                      <p className="eh-optin-desc">
                        Off by default. When off, you still appear on the shared leaderboard under an anonymous placeholder.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={engagement.showOnLeaderboard}
                      aria-label="Show my name on leaderboard"
                      data-testid="leaderboard-optin-toggle"
                      className={`eh-switch${engagement.showOnLeaderboard ? ' is-on' : ''}`}
                      disabled={savingOptIn}
                      onClick={() => void handleToggleLeaderboardOptIn()}
                    >
                      <span className="eh-switch-thumb" />
                    </button>
                  </div>

                  <form className="eh-name-form" onSubmit={handleSaveDisplayName}>
                    <label htmlFor="eh-display-name-input" className="eh-field-label">
                      Contributor Display Name
                    </label>
                    <div className="eh-name-input-row">
                      <input
                        id="eh-display-name-input"
                        type="text"
                        maxLength={32}
                        className="eh-input"
                        data-testid="leaderboard-display-name-input"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder="Your display name"
                      />
                      <button
                        type="submit"
                        className="eh-subtle-btn"
                        data-testid="leaderboard-display-name-save"
                        disabled={savingName || nameInput.trim().length < 2}
                      >
                        {savingName ? 'Saving…' : 'Save'}
                      </button>
                    </div>
                  </form>

                  {profileNotice && <div className="eh-inline-success">{profileNotice}</div>}
                  {profileError && (
                    <div className="eh-inline-error" role="alert">
                      {profileError}
                    </div>
                  )}
                </section>

                {/* Private Standing Card when Opted Out */}
                {!engagement.showOnLeaderboard && (
                  <section className="eh-private-standing" data-testid="leaderboard-private-standing">
                    <div className="eh-private-head">
                      <EyeOff size={15} aria-hidden="true" />
                      <span>Your Standing (Anonymous on Board)</span>
                    </div>
                    <div className="eh-private-body">
                      <div>
                        <div className="eh-private-name">{engagement.displayName}</div>
                        <div className="eh-private-meta">
                          Tier {engagement.tierLevel} {engagement.tierName} ·{' '}
                          {engagement.counts.acceptedFixes} accepted fixes ·{' '}
                          {engagement.counts.feedbackActedOn} acted-on feedback
                        </div>
                      </div>
                      <div className="eh-xp-pill">{engagement.xp} XP</div>
                    </div>
                  </section>
                )}

                {/* Unified Community Leaderboard */}
                <section className="eh-section-card" data-testid="community-leaderboard-section">
                  <div className="eh-section-head eh-board-head">
                    <div className="eh-section-title-group">
                      <h3 className="eh-section-title">
                        <Trophy size={15} aria-hidden="true" />
                        <span>Community Leaderboard</span>
                      </h3>
                      <p className="eh-section-subtitle">
                        Desktop &amp; Mobile combined · Private members appear anonymously
                      </p>
                    </div>
                    <span
                      className="eh-section-meta eh-board-count-pill"
                      data-testid="leaderboard-count-badge"
                    >
                      {leaderboard ? `${leaderboard.entries.length} ranked` : 'Loading…'}
                    </span>
                  </div>

                  {loadingBoard && !leaderboard ? (
                    <div className="eh-empty-inline">Loading contributor standings…</div>
                  ) : leaderboard && leaderboard.entries.length > 0 ? (
                    <ol className="eh-board-list">
                      {leaderboard.entries.map((entry) => (
                        <li
                          key={`${entry.rank}-${entry.actorUid || entry.userId || entry.displayName}`}
                          className={`eh-board-row${entry.isSelf ? ' is-self' : ''}${
                            entry.isAnonymous ? ' is-anonymous' : ''
                          }`}
                        >
                          <span className="eh-board-rank">#{entry.rank}</span>
                          <div className="eh-board-info">
                            <div className="eh-board-name">
                              <span className="eh-board-name-text">{entry.displayName}</span>
                              {entry.isAnonymous && (
                                <span className="eh-anon-tag" data-testid="leaderboard-anon-pill">
                                  Anonymous
                                </span>
                              )}
                              {entry.isSelf && (
                                <span className="eh-current-tag" data-testid="leaderboard-self-pill">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="eh-board-meta">
                              Tier {entry.tierLevel} {entry.tierName} · {entry.acceptedFixesCount} fixes ·{' '}
                              {entry.feedbackActedOnCount} acted-on
                            </div>
                          </div>
                          <span className="eh-xp-pill">{entry.xp} XP</span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <div className="eh-empty-inline">
                      No contributor standings available yet. Validate a manuscript word or share feedback to appear on the community leaderboard.
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </aside>
      </div>

      {!onRequestSignIn && (
        <OptionalLoginPrompt
          isOpen={internalSignInOpen}
          reason="manual"
          onClose={() => setInternalSignInOpen(false)}
          onSignedIn={() => {
            setInternalSignInOpen(false);
            void fetchAuthMe(true);
          }}
        />
      )}
    </>
  );

  return typeof document !== 'undefined'
    ? createPortal(drawerContent, document.body)
    : drawerContent;
};

export default EngagementProfileDrawer;
