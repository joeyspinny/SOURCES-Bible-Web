import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  GitCommitHorizontal,
  GitPullRequest,
  Heart,
  MessageSquareHeart,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  fetchImprovementsFeed,
  toggleImprovementLike,
  type ImprovementFeedFilter,
  type ImprovementFeedItem,
  type ImprovementFeedSort,
  type ImprovementFeedStats,
} from '../utils/authEngagementApi';
import '../styles/campaignHub.css';

export interface ImprovementsFeedPanelProps {
  isActive?: boolean;
  onNavigateDeepLink?: (deepLink: string) => void;
  highlightItemId?: string | null;
  variant?: 'drawer' | 'embedded';
}

const FILTER_OPTIONS: Array<{
  key: 'all' | 'app' | 'mappings' | 'needs_review';
  label: string;
}> = [
  { key: 'all', label: 'All' },
  { key: 'app', label: 'In-App Improvements' },
  { key: 'mappings', label: 'Verse Mappings' },
  { key: 'needs_review', label: 'Needs 2nd Witness' },
];

const SORT_OPTIONS: Array<{ key: ImprovementFeedSort; label: string }> = [
  { key: 'newest', label: 'Newest' },
  { key: 'most_liked', label: 'Most Liked' },
  { key: 'needs_review', label: 'Needs Review First' },
];

const DEFAULT_STATS: ImprovementFeedStats = {
  mappingsVerified: 0,
  mappingsProposed: 0,
  feedbackShipped: 0,
  pullRequestsShipped: 0,
  totalAppChanges: 0,
  totalLikes: 0,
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

function getKindMeta(item: ImprovementFeedItem): {
  label: string;
  className: string;
  icon: React.ReactNode;
} {
  if (item.kind === 'pull_request') {
    return {
      label: item.prNumber ? `Pull Request #${item.prNumber}` : 'Pull Request',
      className: 'ch-feed-kind--pr',
      icon: <GitPullRequest size={12} aria-hidden="true" />,
    };
  }
  if (item.kind === 'app_commit') {
    const shortSha = item.commitSha ? item.commitSha.slice(0, 7) : '';
    return {
      label: shortSha ? `App Fix · ${shortSha}` : 'App Fix',
      className: 'ch-feed-kind--commit',
      icon: <GitCommitHorizontal size={12} aria-hidden="true" />,
    };
  }
  if (item.needsSecondWitness || item.kind === 'mapping_proposed') {
    return {
      label: 'Needs 2nd Witness',
      className: 'eh-feed-kind--witness',
      icon: <Eye size={12} aria-hidden="true" />,
    };
  }
  if (item.kind === 'mapping_shipped') {
    return {
      label: 'Mapping Shipped',
      className: 'eh-feed-kind--mapping',
      icon: <CheckCircle2 size={12} aria-hidden="true" />,
    };
  }
  if (item.kind === 'feedback_shipped') {
    return {
      label: 'Feedback Shipped',
      className: 'eh-feed-kind--feedback',
      icon: <MessageSquareHeart size={12} aria-hidden="true" />,
    };
  }
  return {
    label: 'App Release',
    className: 'eh-feed-kind--release',
    icon: <Sparkles size={12} aria-hidden="true" />,
  };
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand below
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export const ImprovementsFeedPanel: React.FC<ImprovementsFeedPanelProps> = ({
  isActive = true,
  onNavigateDeepLink,
  highlightItemId = null,
  variant = 'drawer',
}) => {
  const [filter, setFilter] = useState<ImprovementFeedFilter>('all');
  const [sort, setSort] = useState<ImprovementFeedSort>('newest');
  const [items, setItems] = useState<ImprovementFeedItem[]>([]);
  const [stats, setStats] = useState<ImprovementFeedStats>(DEFAULT_STATS);
  const [nextReviewDeepLink, setNextReviewDeepLink] = useState<string>(
    '?campaign=community-second-witness',
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [offline, setOffline] = useState<boolean>(false);
  const [likingId, setLikingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeNudge, setActiveNudge] = useState<{
    itemId: string;
    deepLink: string;
  } | null>(null);

  const itemRefs = useRef<Map<string, HTMLElement>>(new Map());
  const scrolledHighlightRef = useRef<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const loadFeed = useCallback(
    async (
      activeFilter: ImprovementFeedFilter,
      activeSort: ImprovementFeedSort,
      targetItemId: string | null,
    ) => {
      setLoading(true);
      try {
        const res = await fetchImprovementsFeed(activeFilter, 40, {
          sort: activeSort,
          itemId: activeFilter === 'all' ? targetItemId : null,
        });
        setItems(res.items);
        setStats(res.stats);
        setNextReviewDeepLink(
          res.nextReviewDeepLink || '?campaign=community-second-witness',
        );
        setOffline(Boolean(res.offline));
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!isActive) return;
    void loadFeed(filter, sort, highlightItemId);
  }, [isActive, filter, sort, highlightItemId, loadFeed]);

  // Reset scroll tracking when highlightItemId changes
  useEffect(() => {
    scrolledHighlightRef.current = null;
  }, [highlightItemId]);

  // Smoothly scroll highlighted item into view only if it sits outside the current viewport
  useEffect(() => {
    if (!isActive || !highlightItemId) return;
    if (scrolledHighlightRef.current === highlightItemId) return;
    const targetEl = itemRefs.current.get(highlightItemId);
    if (!targetEl) return;
    scrolledHighlightRef.current = highlightItemId;
    if (typeof window !== 'undefined' && typeof targetEl.scrollIntoView === 'function') {
      const rect = targetEl.getBoundingClientRect();
      if (rect.top < 64 || rect.top > window.innerHeight - 140) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [isActive, highlightItemId, items]);

  const handleFilterChange = (nextFilter: ImprovementFeedFilter) => {
    if (nextFilter === filter) return;
    setFilter(nextFilter);
  };

  const handleSortChange = (nextSort: ImprovementFeedSort) => {
    if (nextSort === sort) return;
    setSort(nextSort);
  };

  const handleToggleLike = async (item: ImprovementFeedItem) => {
    if (likingId === item.id) return;
    const prevLiked = item.likedByMe;
    const prevCount = item.likeCount;
    const optimisticLiked = !prevLiked;
    const optimisticCount = Math.max(0, prevCount + (optimisticLiked ? 1 : -1));
    const fallbackDeepLink =
      (item.needsSecondWitness ? item.reviewDeepLink || item.deepLink : null) ||
      nextReviewDeepLink ||
      '?campaign=community-second-witness';

    setItems((prev) =>
      prev.map((entry) =>
        entry.id === item.id
          ? { ...entry, likedByMe: optimisticLiked, likeCount: optimisticCount }
          : entry,
      ),
    );
    setStats((prev) => ({
      ...prev,
      totalLikes: Math.max(0, prev.totalLikes + (optimisticLiked ? 1 : -1)),
    }));
    if (optimisticLiked) {
      setActiveNudge({ itemId: item.id, deepLink: fallbackDeepLink });
    } else if (activeNudge?.itemId === item.id) {
      setActiveNudge(null);
    }

    setLikingId(item.id);
    try {
      const res = await toggleImprovementLike(item.id, {
        likedByMe: prevLiked,
        likeCount: prevCount,
        needsSecondWitness: item.needsSecondWitness,
        reviewDeepLink: item.reviewDeepLink,
        deepLink: item.deepLink,
        fallbackNextReviewDeepLink: nextReviewDeepLink,
      });

      setItems((prev) =>
        prev.map((entry) =>
          entry.id === item.id
            ? { ...entry, likedByMe: res.liked, likeCount: res.likeCount }
            : entry,
        ),
      );
      if (res.liked && res.suggestedReviewDeepLink) {
        setActiveNudge({ itemId: item.id, deepLink: res.suggestedReviewDeepLink });
      } else if (!res.liked) {
        setActiveNudge((curr) => (curr?.itemId === item.id ? null : curr));
      }
    } finally {
      setLikingId(null);
    }
  };

  const handleCopyItemLink = async (itemId: string) => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://sources-bible.pages.dev';
    const shareUrl = `${origin}/?improvements=1&item=${encodeURIComponent(itemId)}`;
    await copyTextToClipboard(shareUrl);
    setCopiedId(itemId);
    if (typeof window !== 'undefined') {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId((curr) => (curr === itemId ? null : curr));
      }, 2000);
    }
  };

  const handleJumpDeepLink = (deepLink: string | null | undefined) => {
    if (!deepLink) return;
    if (onNavigateDeepLink) {
      onNavigateDeepLink(deepLink);
    } else if (typeof window !== 'undefined') {
      const target = deepLink.startsWith('?') || deepLink.startsWith('/') ? deepLink : `?${deepLink}`;
      window.location.assign(target);
    }
  };

  const appChangesCount = stats.totalAppChanges || stats.feedbackShipped;

  return (
    <div
      className={`eh-stack ch-feed-panel${variant === 'embedded' ? ' ch-feed-panel--embedded' : ''}`}
      role="tabpanel"
      aria-label="App Improvements & Verse Mappings Feed"
      data-testid="improvements-feed-panel"
    >
      {offline && (
        <div className="eh-offline-pill">
          Showing cached archive improvements · syncs automatically when online
        </div>
      )}

      {/* Compact 3-Metric Volume Summary */}
      <section className="eh-feed-summary-card" aria-label="Archive improvement volume">
        <div className="eh-stats-grid">
          <div className="eh-stat-cell">
            <span className="eh-stat-num" data-testid="feed-stat-verified">
              {stats.mappingsVerified}
            </span>
            <span className="eh-stat-label">Verified Mappings</span>
          </div>
          <div className="eh-stat-cell">
            <span className="eh-stat-num" data-testid="feed-stat-proposed">
              {stats.mappingsProposed}
            </span>
            <span className="eh-stat-label">Needs 2nd Witness</span>
          </div>
          <div className="eh-stat-cell">
            <span className="eh-stat-num" data-testid="feed-stat-shipped">
              {appChangesCount}
            </span>
            <span className="eh-stat-label">App &amp; PR Updates</span>
          </div>
        </div>
      </section>

      {/* Filter & Sort Toolbar */}
      <div className="ch-feed-toolbar">
        <div className="eh-feed-filters" role="group" aria-label="Filter improvements feed">
          {FILTER_OPTIONS.map((opt) => {
            const isSelected =
              filter === opt.key || (opt.key === 'app' && filter === 'product');
            return (
              <button
                key={opt.key}
                type="button"
                className={`eh-feed-filter-btn${isSelected ? ' is-active' : ''}`}
                aria-pressed={isSelected}
                data-testid={`feed-filter-${opt.key}`}
                onClick={() => handleFilterChange(opt.key)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <label className="ch-feed-sort-wrap">
          <ArrowUpDown size={13} aria-hidden="true" className="ch-feed-sort-icon" />
          <select
            className="ch-feed-sort-select"
            data-testid="feed-sort-select"
            aria-label="Sort improvements feed"
            value={sort}
            onChange={(e) => handleSortChange(e.target.value as ImprovementFeedSort)}
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Feed Cards */}
      {loading && items.length === 0 ? (
        <div className="eh-empty-inline">Loading recent app &amp; mapping improvements…</div>
      ) : items.length === 0 ? (
        <div className="eh-empty-state" data-testid="feed-empty-state">
          <h3 className="eh-empty-title">No items in this view yet</h3>
          <p className="eh-empty-desc">
            {filter === 'needs_review'
              ? 'Every proposed alignment has been witnessed for now.'
              : 'Recent pull requests, app fixes, and verse mapping reviews will appear here.'}
          </p>
          {onNavigateDeepLink && (
            <button
              type="button"
              className="eh-primary-btn eh-primary-btn--compact"
              onClick={() =>
                handleJumpDeepLink(nextReviewDeepLink || '?campaign=community-second-witness')
              }
            >
              <span>Open Validation Campaigns</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      ) : (
        <div className="eh-feed-list">
          {items.map((item) => {
            const kindMeta = getKindMeta(item);
            const isHighlighted = Boolean(highlightItemId && item.id === highlightItemId);
            const isRepoChange =
              item.kind === 'pull_request' ||
              item.kind === 'app_commit' ||
              item.kind === 'app_release';
            const isPublicAuthor = Boolean(item.authorIsPublic && item.authorName);
            const attributionLabel = isPublicAuthor
              ? item.authorName!
              : isRepoChange
                ? 'SOURCES Team'
                : 'Community Contributor';
            const reviewTarget = item.reviewDeepLink || item.deepLink;
            const showNudge = Boolean(
              activeNudge && activeNudge.itemId === item.id && item.likedByMe,
            );
            const contextChip = [
              item.verseRef,
              item.manuscriptName || item.manuscript || item.manuscriptId,
              item.wordText,
            ]
              .filter(Boolean)
              .join(' · ');
            const isCopied = copiedId === item.id;

            return (
              <article
                key={item.id}
                ref={(el) => {
                  if (el) {
                    itemRefs.current.set(item.id, el);
                  } else {
                    itemRefs.current.delete(item.id);
                  }
                }}
                className={`eh-feed-card ch-feed-card${
                  item.needsSecondWitness ? ' is-needs-witness' : ''
                }${isHighlighted ? ' is-highlighted' : ''}`}
                data-testid="feed-item-card"
                data-item-id={item.id}
                data-feed-item-id={item.id}
              >
                <div className="eh-feed-card-top">
                  <div className="ch-feed-badges">
                    <span className={`eh-feed-kind ${kindMeta.className}`}>
                      {kindMeta.icon}
                      <span>{kindMeta.label}</span>
                    </span>
                    {item.repoName && (
                      <span className="ch-feed-repo-chip" data-testid="feed-repo-chip">
                        {item.repoName}
                      </span>
                    )}
                    {isHighlighted && (
                      <span className="ch-feed-linked-badge" data-testid="feed-linked-badge">
                        Linked Item
                      </span>
                    )}
                  </div>
                  <span className="eh-feed-time">{formatRelativeTime(item.createdAt)}</span>
                </div>

                <h3 className="eh-feed-title">{item.title}</h3>
                {item.summary && <p className="eh-feed-summary">{item.summary}</p>}

                {(contextChip || attributionLabel) && (
                  <div className="eh-feed-meta-row">
                    {contextChip && <span className="eh-feed-chip">{contextChip}</span>}
                    <span
                      className={`eh-feed-author${isPublicAuthor ? ' is-public' : ''}`}
                      data-testid="feed-item-author"
                    >
                      {isPublicAuthor && <UserCheck size={12} aria-hidden="true" />}
                      <span>{attributionLabel}</span>
                    </span>
                  </div>
                )}

                <div className="eh-feed-actions ch-feed-actions">
                  <div className="ch-feed-actions-left">
                    <button
                      type="button"
                      className={`eh-feed-like-btn${item.likedByMe ? ' is-liked' : ''}`}
                      aria-pressed={item.likedByMe}
                      data-testid="feed-like-btn"
                      onClick={() => void handleToggleLike(item)}
                    >
                      <Heart
                        size={14}
                        fill={item.likedByMe ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                      <span>Like</span>
                      <span className="eh-feed-like-count">{item.likeCount}</span>
                    </button>

                    <button
                      type="button"
                      className={`ch-feed-copy-btn${isCopied ? ' is-copied' : ''}`}
                      data-testid="feed-copy-link-btn"
                      onClick={() => void handleCopyItemLink(item.id)}
                    >
                      {isCopied ? (
                        <Check size={13} aria-hidden="true" />
                      ) : (
                        <Copy size={13} aria-hidden="true" />
                      )}
                      <span>{isCopied ? 'Copied!' : 'Copy Link'}</span>
                    </button>
                  </div>

                  <div className="ch-feed-actions-right">
                    {item.githubUrl && (
                      <a
                        href={item.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ch-feed-github-link"
                        data-testid="feed-github-link"
                      >
                        <span>View on GitHub</span>
                        <ExternalLink size={12} aria-hidden="true" />
                      </a>
                    )}

                    {item.needsSecondWitness && reviewTarget && (
                      <button
                        type="button"
                        className="eh-feed-review-btn"
                        data-testid="feed-review-btn"
                        onClick={() => handleJumpDeepLink(reviewTarget)}
                      >
                        <span>2nd Witness Review</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    )}

                    {!item.needsSecondWitness && item.deepLink && onNavigateDeepLink && (
                      <button
                        type="button"
                        className="eh-feed-inspect-btn"
                        data-testid="feed-inspect-btn"
                        onClick={() => handleJumpDeepLink(item.deepLink)}
                      >
                        <span>Inspect</span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {showNudge && activeNudge && (
                  <div className="eh-feed-nudge" data-testid="feed-like-review-nudge">
                    <span className="eh-feed-nudge-text">
                      Liked! Jump into a 2nd-witness review?
                    </span>
                    <button
                      type="button"
                      className="eh-feed-nudge-btn"
                      data-testid="feed-nudge-review-btn"
                      onClick={() => handleJumpDeepLink(activeNudge.deepLink)}
                    >
                      <span>Review Mapping</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ImprovementsFeedPanel;
