import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  FilePlus2,
  Flag,
  MessageSquare,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  ThumbsUp,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import type { CommunityPost, IssueCategory } from '@/domain/entities';
import {
  ISSUE_CATEGORIES,
  ISSUE_CATEGORY_LABELS,
  containsSensitiveIdentityPattern,
} from '@/domain/schemas';

type PostTypeFilter = 'all' | CommunityPost['postType'];

const POST_TYPE_BADGE: Record<
  CommunityPost['postType'],
  { label: string; className: string }
> = {
  observation: {
    label: 'Citizen Observation',
    className:
      'border-[var(--surface-border)] bg-[var(--surface-subtle)] text-[var(--surface-ink)]',
  },
  official_notice: {
    label: 'Official Demo Notice',
    className:
      'border-[#A13A0D]/40 bg-[#A13A0D]/10 text-[#A13A0D] dark:border-[#FF9960]/40 dark:bg-[#FF9960]/15 dark:text-[#FF9960]',
  },
  restoration_update: {
    label: 'Restoration Update',
    className:
      'border-[#2F7A5B]/40 bg-[#2F7A5B]/10 text-[var(--status-success-text)]',
  },
};

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const CommunityFeedPage: React.FC = () => {
  const {
    user,
    snapshot,
    loading,
    pushToast,
    togglePostHelpful,
    togglePostFollow,
    confirmIncident,
    flagCommunityPost,
    moderateCommunityPost,
    submitReport,
    markPostConverted,
  } = useApp();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [localityFilter, setLocalityFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<IssueCategory | 'all'>('all');
  const [postTypeFilter, setPostTypeFilter] = useState<PostTypeFilter>('all');

  // Flag dialog state
  const [flagTargetId, setFlagTargetId] = useState<string | null>(null);
  const [flagReason, setFlagReason] = useState('');

  // Moderator action state
  const [modTargetId, setModTargetId] = useState<string | null>(null);
  const [modStatus, setModStatus] = useState<CommunityPost['moderationStatus']>('visible');
  const [modReason, setModReason] = useState('');

  // Convert own post to structured report modal state
  const [convertPost, setConvertPost] = useState<CommunityPost | null>(null);
  const [convertDescription, setConvertDescription] = useState('');
  const [convertLandmark, setConvertLandmark] = useState('');
  const [converting, setConverting] = useState(false);

  const isModerator = user?.role === 'admin' || user?.role === 'coordinator';
  const canInteract = Boolean(user && user.role !== 'guest');

  const localityMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const loc of snapshot?.localities ?? []) {
      map.set(loc.id, loc.name);
    }
    return map;
  }, [snapshot?.localities]);

  const zoneMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const z of snapshot?.microZones ?? []) {
      map.set(z.id, z.name);
    }
    return map;
  }, [snapshot?.microZones]);

  const incidentMap = useMemo(() => {
    const map = new Map<string, NonNullable<typeof snapshot>['incidents'][number]>();
    for (const inc of snapshot?.incidents ?? []) {
      map.set(inc.id, inc);
    }
    return map;
  }, [snapshot?.incidents]);

  const commentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of snapshot?.comments ?? []) {
      map.set(c.postId, (map.get(c.postId) ?? 0) + 1);
    }
    return map;
  }, [snapshot?.comments]);

  const filteredPosts = useMemo(() => {
    const posts = snapshot?.posts ?? [];
    const q = searchQuery.trim().toLowerCase();

    return posts.filter((post) => {
      if (post.moderationStatus === 'removed' && !isModerator && post.authorId !== user?.id) {
        return false;
      }
      if (localityFilter !== 'all' && post.localityId !== localityFilter) return false;
      if (categoryFilter !== 'all' && post.category !== categoryFilter) return false;
      if (postTypeFilter !== 'all' && post.postType !== postTypeFilter) return false;
      if (q) {
        const locName = (localityMap.get(post.localityId) ?? '').toLowerCase();
        const matches =
          post.title.toLowerCase().includes(q) ||
          post.body.toLowerCase().includes(q) ||
          locName.includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [
    snapshot?.posts,
    localityFilter,
    categoryFilter,
    postTypeFilter,
    searchQuery,
    isModerator,
    user?.id,
    localityMap,
  ]);

  const requireSignedIn = (): boolean => {
    if (canInteract) return true;
    pushToast({
      title: 'Demo account required',
      description: 'Choose a Citizen or Admin demo role from the top bar to interact.',
      variant: 'error',
    });
    return false;
  };

  const handleHelpful = async (postId: string) => {
    if (!requireSignedIn()) return;
    try {
      await togglePostHelpful(postId);
    } catch (err) {
      pushToast({
        title: 'Unable to update reaction',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    }
  };

  const handleFollow = async (postId: string) => {
    if (!requireSignedIn()) return;
    try {
      await togglePostFollow(postId);
    } catch (err) {
      pushToast({
        title: 'Unable to update topic follow',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    }
  };

  const handleConfirmIncident = async (incidentId: string) => {
    if (!requireSignedIn()) return;
    try {
      const res = await confirmIncident(incidentId);
      if (res.alreadyConfirmed) {
        pushToast({
          title: 'Already confirmed',
          description: 'Each demo account can confirm an incident only once.',
          variant: 'default',
        });
      } else {
        pushToast({
          title: 'Incident confirmation recorded',
          description: `Added your account confirmation to ${incidentId}.`,
          variant: 'success',
        });
      }
    } catch (err) {
      pushToast({
        title: 'Confirmation failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    }
  };

  const handleSubmitFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flagTargetId || !requireSignedIn()) return;
    try {
      await flagCommunityPost(flagTargetId, flagReason.trim() || 'Requested moderator review');
      pushToast({
        title: 'Post flagged for review',
        description: 'A locality moderator can inspect, redact, or restore this observation.',
        variant: 'success',
      });
      setFlagTargetId(null);
      setFlagReason('');
    } catch (err) {
      pushToast({
        title: 'Unable to flag post',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    }
  };

  const handleSubmitModeration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modTargetId || !isModerator) return;
    try {
      await moderateCommunityPost(
        modTargetId,
        modStatus,
        modReason.trim() || `Moderation status set to ${modStatus}`
      );
      pushToast({
        title: 'Moderation decision logged',
        description: `Post updated to "${modStatus}" and recorded in the audit log.`,
        variant: 'success',
      });
      setModTargetId(null);
      setModReason('');
    } catch (err) {
      pushToast({
        title: 'Moderation failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    }
  };

  const openConvertModal = (post: CommunityPost) => {
    setConvertPost(post);
    setConvertDescription(`${post.title}. ${post.body}`.slice(0, 1150));
    setConvertLandmark('');
  };

  const handleConfirmConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertPost || !canInteract) return;
    if (containsSensitiveIdentityPattern(convertDescription)) {
      pushToast({
        title: 'Sensitive pattern blocked',
        description: 'Remove 12-digit personal ID numbers before submitting a structured report.',
        variant: 'error',
      });
      return;
    }

    setConverting(true);
    try {
      const result = await submitReport({
        localityId: convertPost.localityId,
        zoneId: convertPost.zoneId,
        category: convertPost.category,
        observedAt: convertPost.observedAt,
        description: convertDescription.trim(),
        landmark: convertLandmark.trim() || undefined,
        idempotencyKey: `conv-${convertPost.id}-${Date.now()}`,
        source: 'community_conversion',
        targetIncidentId: convertPost.linkedIncidentId,
      });
      await markPostConverted(convertPost.id, result.report.id);
      pushToast({
        title: `Converted to report ${result.report.trackingId}`,
        description: `Linked with incident ${result.incident.id} for formal review.`,
        variant: 'success',
      });
      setConvertPost(null);
    } catch (err) {
      pushToast({
        title: 'Conversion failed',
        description: err instanceof Error ? err.message : 'Unable to convert post to report.',
        variant: 'error',
      });
    } finally {
      setConverting(false);
    }
  };

  return (
    <WorkspaceShell
      mode="community"
      title="Community"
      subtitle="Local water observations, notices, and restoration updates across Jabalpur."
    >
      <div className="community-refined space-y-7">
        <section className="community-intro">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#A13A0D] dark:text-[#FF9960]" aria-hidden="true" />
              <h2 className="community-display">
                Around your neighbourhood
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-[var(--surface-ink-muted)] max-w-2xl">
              Compare water supply, pressure and restoration updates from across Jabalpur. Keep reports at neighbourhood level.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canInteract ? (
              <Link
                to="/community/new"
                className="inline-flex items-center gap-2 rounded-xl bg-[#A13A0D] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#7C2B0A] ap-press"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Share Observation</span>
              </Link>
            ) : (
              <Link
                to="/sign-in?return=community"
                className="inline-flex items-center gap-2 rounded-xl border border-[#A13A0D] px-4 py-2 text-xs font-medium text-[#A13A0D] dark:text-[#FF9960] hover:bg-[#A13A0D]/10 ap-press"
              >
                <span>Sign in to post</span>
              </Link>
            )}
          </div>
        </section>

        <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,19rem)]">
          <aside aria-label="Filter community posts" className="min-w-0 xl:sticky xl:top-24 xl:col-start-2 xl:row-start-1">
            <div className="community-filters">
              <div className="flex items-center justify-between gap-2 xl:mb-4">
                <h2 className="hidden text-sm font-semibold xl:block">Filters</h2>
                <button
                  type="button"
                  aria-expanded={mobileFiltersOpen}
                  aria-controls="community-filter-controls"
                  onClick={() => setMobileFiltersOpen((open) => !open)}
                  className="min-h-10 rounded-md text-sm font-semibold xl:hidden"
                >
                  {mobileFiltersOpen ? 'Hide filters' : 'Show filters'}
                </button>
                <button
                  type="button"
                  className="rounded px-2 py-1 text-xs font-medium text-[var(--surface-ink-muted)] hover:bg-[var(--surface-subtle)]"
                  onClick={() => {
                    setSearchQuery('');
                    setLocalityFilter('all');
                    setCategoryFilter('all');
                    setPostTypeFilter('all');
                  }}
                >
                  Clear filters
                </button>
              </div>
              <div
                id="community-filter-controls"
                className={(mobileFiltersOpen ? 'mt-3 grid' : 'hidden') + ' min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid xl:grid-cols-1'}
              >
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--surface-ink-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search observations..."
                    aria-label="Search community posts"
                    className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] pl-8 pr-3 py-2 text-xs text-[var(--surface-ink)] placeholder:text-[var(--surface-ink-muted)]"
                  />
                </div>
    
                <select
                  value={localityFilter}
                  onChange={(e) => setLocalityFilter(e.target.value)}
                  aria-label="Filter by locality"
                  className="min-w-0 w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs text-[var(--surface-ink)]"
                >
                  <option value="all">All Jabalpur localities</option>
                  {(snapshot?.localities ?? []).map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} ({loc.postalCode})
                    </option>
                  ))}
                </select>
    
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as IssueCategory | 'all')}
                  aria-label="Filter by issue category"
                  className="min-w-0 w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs text-[var(--surface-ink)]"
                >
                  <option value="all">All categories</option>
                  {ISSUE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {ISSUE_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
    
                {/* Post type segmented filter */}
                <div role="group" aria-label="Filter by post type" className="grid grid-cols-2 gap-1 rounded-lg sm:col-span-2 xl:col-span-1 border border-[var(--surface-border)] bg-[var(--surface-bg)] p-1">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'observation', label: 'Observations' },
                      { id: 'official_notice', label: 'Official Demo Notices' },
                      { id: 'restoration_update', label: 'Restoration Updates' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={postTypeFilter === tab.id}
                      onClick={() => setPostTypeFilter(tab.id)}
                      className={`min-h-9 rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors ${
                        postTypeFilter === tab.id
                          ? 'bg-[#A13A0D] text-white'
                          : 'text-[var(--surface-ink-muted)] hover:text-[var(--surface-ink)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>
  
          <section aria-label="Community feed" className="min-w-0 xl:col-start-1 xl:row-start-1">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Latest observations</h2>
              <p aria-live="polite" className="text-xs text-[var(--surface-ink-muted)]">
                {snapshot && (filteredPosts.length + (filteredPosts.length === 1 ? " post" : " posts"))}
              </p>
            </div>
            {loading && !snapshot ? (
              <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-8 text-center text-sm text-[var(--surface-ink-muted)]">
                Loading community observations...
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--surface-border)] bg-[var(--surface-card)] p-8 text-center space-y-2">
                <p className="font-editorial text-base font-medium">
                  No community posts match your filters
                </p>
                <p className="text-xs text-[var(--surface-ink-muted)]">
                  Try clearing a locality or category filter, or publish a new observation.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredPosts.map((post) => {
                  const badge = POST_TYPE_BADGE[post.postType];
                  const locName = localityMap.get(post.localityId) ?? post.localityId;
                  const zoneName = zoneMap.get(post.zoneId) ?? post.zoneId;
                  const linkedIncident = post.linkedIncidentId
                    ? incidentMap.get(post.linkedIncidentId)
                    : undefined;
                  const hasHelpful = Boolean(user && post.helpfulUserIds.includes(user.id));
                  const isFollowing = Boolean(user && post.followerUserIds.includes(user.id));
                  const hasConfirmedIncident = Boolean(
                    user && linkedIncident?.confirmationUserIds.includes(user.id)
                  );
                  const isOwnPost = Boolean(user && post.authorId === user.id);
                  const commentCount = commentCounts.get(post.id) ?? 0;
    
                  return (
                    <article
                      key={post.id}
                      className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 space-y-4"
                    >
                      {/* Meta Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          <span className="rounded-full border border-[var(--surface-border)] px-2.5 py-0.5 text-[11px] text-[var(--surface-ink-muted)]">
                            {ISSUE_CATEGORY_LABELS[post.category]}
                          </span>
                          {post.moderationStatus !== 'visible' && (
                            <span className="rounded-full border border-[#B7791F]/40 bg-[#B7791F]/10 px-2.5 py-0.5 font-tech text-[10px] uppercase text-[var(--status-warning-text)]">
                              {post.moderationStatus}
                            </span>
                          )}
                        </div>
                        <span className="font-tech text-[11px] tabular-nums text-[var(--surface-ink-muted)]">
                          Observed {formatShortDate(post.observedAt)}
                        </span>
                      </div>
    
                      {/* Title & Body */}
                      <div className="space-y-1.5">
                        <Link
                          to={`/community/post/${post.id}`}
                          className="block font-editorial break-words text-lg font-medium hover:text-[#A13A0D] dark:hover:text-[#FF9960] transition-colors"
                        >
                          {post.title}
                        </Link>
                        <p className="text-xs text-[var(--surface-ink-muted)]">
                          {post.authorAlias} · {locName} · {zoneName} (Synthetic Demo Zone)
                        </p>
                        {post.moderationStatus === 'removed' ? (
                          <p className="mt-2 rounded-lg border border-[#B83B3B]/30 bg-[#B83B3B]/10 px-3 py-2 text-xs text-[var(--status-danger-text)]">
                            [Removed by moderator{post.moderationReason ? `: ${post.moderationReason}` : ''}]
                          </p>
                        ) : (
                          <p className="mt-2 break-words text-sm leading-relaxed text-[var(--surface-ink)]">
                            {post.body}
                          </p>
                        )}
                        {post.moderationReason && post.moderationStatus !== 'removed' && (
                          <p className="text-[11px] text-[var(--status-warning-text)]">
                            Moderator note: {post.moderationReason}
                          </p>
                        )}
                      </div>
    
                      {/* Linked Incident Box */}
                      {linkedIncident && (
                        <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] p-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-tech text-[11px] font-semibold">
                                Linked Incident {linkedIncident.id}
                              </span>
                              <span className="rounded-full border border-[var(--surface-border)] px-2 py-0.5 font-tech text-[10px] uppercase">
                                {linkedIncident.status.replace(/_/g, ' ')}
                              </span>
                              <span className="font-tech text-[10px] text-[var(--surface-ink-muted)]">
                                Demo data · {linkedIncident.confirmationUserIds.length} confirmation(s)
                              </span>
                            </div>
                            <p className="text-xs text-[var(--surface-ink-muted)] truncate">
                              {linkedIncident.title}
                            </p>
                          </div>
    
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleConfirmIncident(linkedIncident.id)}
                              disabled={hasConfirmedIncident}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ap-press ${
                                hasConfirmedIncident
                                  ? 'border-[#2F7A5B]/40 bg-[#2F7A5B]/10 text-[var(--status-success-text)] cursor-default'
                                  : 'border-[var(--surface-border)] bg-[var(--surface-card)] hover:bg-[var(--surface-subtle)]'
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>
                                {hasConfirmedIncident
                                  ? 'Confirmed (1 per account)'
                                  : 'I experienced this too'}
                              </span>
                            </button>
                            <Link
                              to={`/citizen/incidents/${linkedIncident.id}`}
                              className="text-xs font-medium text-[#A13A0D] dark:text-[#FF9960] hover:underline"
                            >
                              View incident
                            </Link>
                          </div>
                        </div>
                      )}
    
                      {/* Card Actions Footer */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-border)] pt-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleHelpful(post.id)}
                            aria-pressed={hasHelpful}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ap-press ${
                              hasHelpful
                                ? 'border-[#A13A0D] bg-[#A13A0D]/10 text-[#A13A0D] dark:text-[#FF9960]'
                                : 'border-[var(--surface-border)] hover:bg-[var(--surface-subtle)]'
                            }`}
                          >
                            <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Helpful</span>
                            <span className="font-tech tabular-nums">({post.helpfulUserIds.length})</span>
                          </button>
    
                          <button
                            type="button"
                            onClick={() => handleFollow(post.id)}
                            aria-pressed={isFollowing}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ap-press ${
                              isFollowing
                                ? 'border-[#A13A0D] bg-[#A13A0D]/10 text-[#A13A0D] dark:text-[#FF9960]'
                                : 'border-[var(--surface-border)] hover:bg-[var(--surface-subtle)]'
                            }`}
                          >
                            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isFollowing ? 'Following topic' : 'Follow topic'}</span>
                          </button>
    
                          <Link
                            to={`/community/post/${post.id}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--surface-border)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-subtle)] ap-press"
                          >
                            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="font-tech tabular-nums">{commentCount}</span>
                            <span>Comments</span>
                          </Link>
                        </div>
    
                        <div className="flex flex-wrap items-center gap-2">
                          {isOwnPost && !post.convertedReportId && (
                            <button
                              type="button"
                              onClick={() => openConvertModal(post)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#A13A0D]/50 bg-[#A13A0D]/10 px-2.5 py-1.5 text-xs font-medium text-[#A13A0D] dark:text-[#FF9960] hover:bg-[#A13A0D]/20 ap-press"
                            >
                              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Convert Own Post to Report</span>
                            </button>
                          )}
    
                          {post.convertedReportId && (
                            <Link
                              to="/citizen/reports"
                              className="inline-flex items-center gap-1 rounded-full border border-[#2F7A5B]/40 bg-[#2F7A5B]/10 px-2.5 py-1 text-[11px] font-medium text-[var(--status-success-text)]"
                            >
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              <span>Converted to Report</span>
                            </Link>
                          )}
    
                          <button
                            type="button"
                            onClick={() => {
                              if (!requireSignedIn()) return;
                              setFlagTargetId(post.id);
                              setFlagReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--surface-border)] px-2.5 py-1.5 text-xs text-[var(--surface-ink-muted)] hover:text-[var(--surface-ink)] hover:bg-[var(--surface-subtle)] ap-press"
                          >
                            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Flag</span>
                          </button>
    
                          {isModerator && (
                            <button
                              type="button"
                              onClick={() => {
                                setModTargetId(post.id);
                                setModStatus(post.moderationStatus);
                                setModReason(post.moderationReason ?? '');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#B7791F]/40 bg-[#B7791F]/10 px-2.5 py-1.5 text-xs font-medium text-[var(--status-warning-text)] ap-press"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Moderate</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Flag Post Modal */}
      {flagTargetId && (
        <div
          className="fixed inset-0 z-50 grid overflow-y-auto bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="flag-dialog-title"
        >
          <form
            onSubmit={handleSubmitFlag}
            className="m-auto w-full max-w-md rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-6 space-y-4 shadow-2xl"
          >
            <h3 id="flag-dialog-title" className="font-editorial text-lg font-medium">
              Flag observation for moderator review
            </h3>
            <p className="text-xs text-[var(--surface-ink-muted)]">
              Flag posts containing personal phone numbers, residential addresses, Aadhaar numbers, or off-topic content.
            </p>
            <div>
              <label htmlFor="flag-reason-input" className="block text-xs font-medium mb-1">
                Reason
              </label>
              <textarea
                id="flag-reason-input"
                rows={3}
                required
                value={flagReason}
                onChange={(e) => setFlagReason(e.target.value)}
                placeholder="e.g., Contains personal phone number or exact house address..."
                className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFlagTargetId(null)}
                className="rounded-lg border border-[var(--surface-border)] px-3 py-1.5 text-xs font-medium ap-press"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#B7791F] px-3 py-1.5 text-xs font-medium text-white ap-press"
              >
                Submit Flag
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Moderator Controls Modal */}
      {modTargetId && isModerator && (
        <div
          className="fixed inset-0 z-50 grid overflow-y-auto bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mod-dialog-title"
        >
          <form
            onSubmit={handleSubmitModeration}
            className="m-auto w-full max-w-md rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-6 space-y-4 shadow-2xl"
          >
            <h3 id="mod-dialog-title" className="font-editorial text-lg font-medium">
              Moderate Community Post
            </h3>
            <div className="space-y-3">
              <div>
                <label htmlFor="mod-status-select" className="block text-xs font-medium mb-1">
                  Moderation Action
                </label>
                <select
                  id="mod-status-select"
                  value={modStatus}
                  onChange={(e) =>
                    setModStatus(e.target.value as CommunityPost['moderationStatus'])
                  }
                  className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs"
                >
                  <option value="visible">Restore visible</option>
                  <option value="redacted">Redact personal details</option>
                  <option value="removed">Remove post</option>
                </select>
              </div>
              <div>
                <label htmlFor="mod-reason-input" className="block text-xs font-medium mb-1">
                  Audit Reason
                </label>
                <textarea
                  id="mod-reason-input"
                  rows={3}
                  required
                  value={modReason}
                  onChange={(e) => setModReason(e.target.value)}
                  placeholder="Record why this moderation decision was applied..."
                  className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModTargetId(null)}
                className="rounded-lg border border-[var(--surface-border)] px-3 py-1.5 text-xs font-medium ap-press"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#A13A0D] px-3 py-1.5 text-xs font-medium text-white ap-press"
              >
                Apply Decision
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Convert Own Post to Report Modal */}
      {convertPost && (
        <div
          className="fixed inset-0 z-50 grid overflow-y-auto bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="convert-dialog-title"
        >
          <form
            onSubmit={handleConfirmConversion}
            className="m-auto w-full max-w-lg rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-6 space-y-4 shadow-2xl"
          >
            <div className="space-y-1">
              <h3 id="convert-dialog-title" className="font-editorial text-lg font-medium">
                Convert Observation to Structured Water Report
              </h3>
              <p className="text-xs text-[var(--surface-ink-muted)]">
                Review the prefilled report draft below before submitting. This maintains human-in-the-loop approval and links your report for locality review.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] p-3 text-xs space-y-1">
              <p>
                <span className="text-[var(--surface-ink-muted)]">Locality / Zone:</span>{' '}
                <strong>{localityMap.get(convertPost.localityId) ?? convertPost.localityId}</strong> ·{' '}
                {zoneMap.get(convertPost.zoneId) ?? convertPost.zoneId}
              </p>
              <p>
                <span className="text-[var(--surface-ink-muted)]">Category:</span>{' '}
                <strong>{ISSUE_CATEGORY_LABELS[convertPost.category]}</strong>
              </p>
            </div>

            <div>
              <label htmlFor="convert-desc" className="block text-xs font-medium mb-1">
                Report Description
              </label>
              <textarea
                id="convert-desc"
                rows={4}
                required
                minLength={10}
                maxLength={1200}
                value={convertDescription}
                onChange={(e) => setConvertDescription(e.target.value)}
                className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label htmlFor="convert-landmark" className="block text-xs font-medium mb-1">
                Approximate Public Landmark (Optional, no house numbers)
              </label>
              <input
                id="convert-landmark"
                type="text"
                maxLength={120}
                value={convertLandmark}
                onChange={(e) => setConvertLandmark(e.target.value)}
                placeholder="e.g., Near community water tank"
                className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs"
              />
            </div>

            {containsSensitiveIdentityPattern(convertDescription) && (
              <div className="flex items-center gap-2 rounded-lg border border-[#B83B3B]/40 bg-[#B83B3B]/10 p-2.5 text-xs text-[var(--status-danger-text)]">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Remove 12-digit personal ID numbers before submitting.</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const target = convertPost;
                  setConvertPost(null);
                  navigate('/citizen/report', {
                    state: {
                      prefill: {
                        localityId: target.localityId,
                        zoneId: target.zoneId,
                        category: target.category,
                        observedAt: target.observedAt,
                        description: convertDescription,
                        landmark: convertLandmark,
                        sourcePostId: target.id,
                      },
                    },
                  });
                }}
                className="text-xs font-medium text-[#A13A0D] dark:text-[#FF9960] hover:underline"
              >
                Open in full report form instead
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConvertPost(null)}
                  className="rounded-lg border border-[var(--surface-border)] px-3 py-1.5 text-xs font-medium ap-press"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={converting}
                  className="rounded-lg bg-[#A13A0D] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#7C2B0A] disabled:opacity-60 ap-press"
                >
                  {converting ? 'Submitting...' : 'Confirm & Submit Report'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </WorkspaceShell>
  );
};
