import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Bell,
  Check,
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
  getAuthEngagementSnapshot,
  logoutSession,
  subscribeAuthEngagement,
  updateAuthProfile,
  type AuthEngagementSnapshot,
  type LeaderboardResponse,
} from '../utils/authEngagementApi';
import { OptionalLoginPrompt } from './OptionalLoginPrompt';
import { ImprovementsFeedPanel } from './ImprovementsFeedPanel';
import '../styles/engagementHub.css';

export type EngagementDrawerTab = 'journey' | 'feed' | 'leaderboard';

export interface EngagementProfileDrawerProps {
  isOpen: boolean;
  initialTab?: EngagementDrawerTab;
  onClose: () => void;
  onRequestSignIn?: () => void;
  onNavigateAction?: (actionKey: string) => void;
  onNavigateDeepLink?: (deepLink: string) => void;
  onOpenNotifications?: () => void;
}

const TIER_ICONS: Record<number, React.ReactNode> = {
  1: <Sparkles size={15} />,
  2: <CheckCircle2 size={15} />,
  3: <Award size={15} />,
  4: <Shield size={15} />,
  5: <Crown size={15} />,
};

export const EngagementProfileDrawer: React.FC<EngagementProfileDrawerProps> = ({
  isOpen,
  initialTab = 'journey',
  onClose,
  onRequestSignIn,
  onNavigateAction,
  onNavigateDeepLink,
  onOpenNotifications,
}) => {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<EngagementDrawerTab>(initialTab);
  const [snapshot, setSnapshot] = useState<AuthEngagementSnapshot>(() =>
    getAuthEngagementSnapshot(),
  );
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(null);
  const [loadingBoard, setLoadingBoard] = useState(false);

  const [nameInput, setNameInput] = useState(snapshot.engagement.displayName);
  const [savingName, setSavingName] = useState(false);
  const [savingOptIn, setSavingOptIn] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [internalSignInOpen, setInternalSignInOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setProfileNotice(null);
      setProfileError(null);
      void fetchAuthMe();
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    const unsub = subscribeAuthEngagement((next) => {
      setSnapshot(next);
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

  const { authenticated, user, engagement, unreadNotifications, offline } = snapshot;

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
                {onOpenNotifications && (
                  <button
                    type="button"
                    className="eh-icon-btn eh-icon-btn--bell"
                    onClick={() => {
                      onClose();
                      onOpenNotifications();
                    }}
                    aria-label={
                      unreadNotifications > 0
                        ? `Notifications (${unreadNotifications} unread)`
                        : 'Notifications'
                    }
                    title="Notifications"
                  >
                    <Bell size={16} />
                    {unreadNotifications > 0 && (
                      <span className="eh-badge-dot">{unreadNotifications}</span>
                    )}
                  </button>
                )}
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

            <div className="eh-tabs" role="tablist" aria-label="Contributor views">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'journey'}
                className={`eh-tab-btn${activeTab === 'journey' ? ' is-active' : ''}`}
                data-testid="engagement-tab-journey"
                onClick={() => setActiveTab('journey')}
              >
                Journey
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'feed'}
                className={`eh-tab-btn${activeTab === 'feed' ? ' is-active' : ''}`}
                data-testid="engagement-tab-feed"
                onClick={() => setActiveTab('feed')}
              >
                Feed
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
            {offline && activeTab !== 'feed' && (
              <div className="eh-offline-pill">
                Showing cached local progress · syncs automatically when online
              </div>
            )}

            {activeTab === 'feed' ? (
              <ImprovementsFeedPanel
                isActive={isOpen && activeTab === 'feed'}
                onNavigateDeepLink={(deepLink) => {
                  onClose();
                  onNavigateDeepLink?.(deepLink);
                }}
              />
            ) : activeTab === 'journey' ? (
              <div className="eh-stack" role="tabpanel" aria-label="Journey">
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
