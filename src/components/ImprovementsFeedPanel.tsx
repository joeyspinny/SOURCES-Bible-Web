import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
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
  type ImprovementFeedStats,
} from '../utils/authEngagementApi';

export interface ImprovementsFeedPanelProps {
  isActive: boolean;
  onNavigateDeepLink?: (deepLink: string) => void;
}

const FILTER_OPTIONS: Array<{ key: ImprovementFeedFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'needs_review', label: '2nd Witness' },
  { key: 'mappings', label: 'Mappings' },
  { key: 'product', label: 'Product' },
];

const DEFAULT_STATS: ImprovementFeedStats = {
  mappingsVerified: 0,
  mappingsProposed: 0,
  feedbackShipped: 0,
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

export const ImprovementsFeedPanel: React.FC<ImprovementsFeedPanelProps> = ({
  isActive,
  onNavigateDeepLink,
}) => {
  const [filter, setFilter] = useState<ImprovementFeedFilter>('all');
  const [items, setItems] = useState<ImprovementFeedItem[]>([]);
  const [stats, setStats] = useState<ImprovementFeedStats>(DEFAULT_STATS);
  const [nextReviewDeepLink, setNextReviewDeepLink] = useState<string>('?campaign=community-second-witness');
  const [loading, setLoading] = useState<boolean>(false);
  const [offline, setOffline] = useState<boolean>(false);
  const [likingId, setLikingId] = useState<string | null>(null);
  const [activeNudge, setActiveNudge] = useState<{
    itemId: string;
    deepLink: string;
  } | null>(null);

  const loadFeed = useCallback(async (activeFilter: ImprovementFeedFilter) => {
    setLoading(true);
    try {
      const res = await fetchImprovementsFeed(activeFilter, 40);
      setItems(res.items);
      setStats(res.stats);
      setNextReviewDeepLink(res.nextReviewDeepLink || '?campaign=community-second-witness');
      setOffline(Boolean(res.offline));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isActive) return;
    void loadFeed(filter);
  }, [isActive, filter, loadFeed]);

  const handleFilterChange = (nextFilter: ImprovementFeedFilter) => {
    if (nextFilter === filter) return;
    setFilter(nextFilter);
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

    // Optimistic card + volume update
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

  const handleJumpDeepLink = (deepLink: string | null | undefined) => {
    if (!deepLink || !onNavigateDeepLink) return;
    onNavigateDeepLink(deepLink);
  };

  return (
    <div className="eh-stack" role="tabpanel" aria-label="Shipped Improvements Feed" data-testid="improvements-feed-panel">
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
              {stats.feedbackShipped}
            </span>
            <span className="eh-stat-label">Product Shipped</span>
          </div>
        </div>
      </section>

      {/* Filter Pills */}
      <div className="eh-feed-filters" role="group" aria-label="Filter improvements feed">
        {FILTER_OPTIONS.map((opt) => {
          const isSelected = filter === opt.key;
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

      {/* Feed Cards */}
      {loading && items.length === 0 ? (
        <div className="eh-empty-inline">Loading recent archive improvements…</div>
      ) : items.length === 0 ? (
        <div className="eh-empty-state" data-testid="feed-empty-state">
          <h3 className="eh-empty-title">No items in this view yet</h3>
          <p className="eh-empty-desc">
            {filter === 'needs_review'
              ? 'Every proposed alignment has been witnessed for now.'
              : 'Recent word alignment reviews and shipped product improvements will appear here.'}
          </p>
          {onNavigateDeepLink && (
            <button
              type="button"
              className="eh-primary-btn eh-primary-btn--compact"
              onClick={() => handleJumpDeepLink(nextReviewDeepLink || '?campaign=community-second-witness')}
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
            const isPublicAuthor = Boolean(item.authorIsPublic && item.authorName);
            const attributionLabel = isPublicAuthor
              ? item.authorName!
              : 'Community Contributor';
            const reviewTarget = item.reviewDeepLink || item.deepLink;
            const showNudge = Boolean(activeNudge && activeNudge.itemId === item.id && item.likedByMe);
            const contextChip = [item.verseRef, item.manuscriptName || item.manuscriptId]
              .filter(Boolean)
              .join(' · ');

            return (
              <article
                key={item.id}
                className={`eh-feed-card${item.needsSecondWitness ? ' is-needs-witness' : ''}`}
                data-testid="feed-item-card"
                data-feed-item-id={item.id}
              >
                <div className="eh-feed-card-top">
                  <span className={`eh-feed-kind ${kindMeta.className}`}>
                    {kindMeta.icon}
                    <span>{kindMeta.label}</span>
                  </span>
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

                <div className="eh-feed-actions">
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

                  {item.needsSecondWitness && reviewTarget && onNavigateDeepLink ? (
                    <button
                      type="button"
                      className="eh-feed-review-btn"
                      data-testid="feed-review-btn"
                      onClick={() => handleJumpDeepLink(reviewTarget)}
                    >
                      <span>2nd Witness Review</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  ) : item.deepLink && onNavigateDeepLink ? (
                    <button
                      type="button"
                      className="eh-feed-inspect-btn"
                      data-testid="feed-inspect-btn"
                      onClick={() => handleJumpDeepLink(item.deepLink)}
                    >
                      <span>Inspect</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                {showNudge && activeNudge && (
                  <div className="eh-feed-nudge" data-testid="feed-like-review-nudge">
                    <span className="eh-feed-nudge-text">
                      Liked! Jump into a 2nd-witness review?
                    </span>
                    {onNavigateDeepLink && (
                      <button
                        type="button"
                        className="eh-feed-nudge-btn"
                        data-testid="feed-nudge-review-btn"
                        onClick={() => handleJumpDeepLink(activeNudge.deepLink)}
                      >
                        <span>Review Mapping</span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    )}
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
