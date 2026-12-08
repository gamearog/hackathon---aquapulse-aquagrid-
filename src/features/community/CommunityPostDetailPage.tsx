import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  FilePlus2,
  Flag,
  MapPin,
  MessageSquare,
  Send,
  ShieldAlert,
  ThumbsUp,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import type { CommunityPost } from '@/domain/entities';
import {
  ISSUE_CATEGORY_LABELS,
  containsSensitiveIdentityPattern,
} from '@/domain/schemas';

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

const PHONE_NUMBER_WARNING_PATTERN = /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/;

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const CommunityPostDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    user,
    snapshot,
    loading,
    pushToast,
    addComment,
    togglePostHelpful,
    togglePostFollow,
    confirmIncident,
    flagCommunityPost,
    moderateCommunityPost,
    submitReport,
    markPostConverted,
  } = useApp();

  const [commentBody, setCommentBody] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');

  const [modOpen, setModOpen] = useState(false);
  const [modStatus, setModStatus] = useState<CommunityPost['moderationStatus']>('visible');
  const [modReason, setModReason] = useState('');

  const [convertOpen, setConvertOpen] = useState(false);
  const [convertDescription, setConvertDescription] = useState('');
  const [convertLandmark, setConvertLandmark] = useState('');
  const [converting, setConverting] = useState(false);

  const isModerator = user?.role === 'admin' || user?.role === 'coordinator';
  const canInteract = Boolean(user && user.role !== 'guest');

  const post = useMemo(
    () => snapshot?.posts.find((p) => p.id === id) ?? null,
    [snapshot?.posts, id]
  );

  const locality = useMemo(
    () => (post ? snapshot?.localities.find((l) => l.id === post.localityId) ?? null : null),
    [snapshot?.localities, post]
  );

  const microZone = useMemo(
    () => (post ? snapshot?.microZones.find((z) => z.id === post.zoneId) ?? null : null),
    [snapshot?.microZones, post]
  );

  const linkedIncident = useMemo(
    () =>
      post?.linkedIncidentId
        ? snapshot?.incidents.find((inc) => inc.id === post.linkedIncidentId) ?? null
        : null,
    [snapshot?.incidents, post]
  );

  const nearbyIncidents = useMemo(() => {
    if (!post || !snapshot) return [];
    return snapshot.incidents.filter(
      (inc) => inc.localityId === post.localityId && inc.id !== post.linkedIncidentId
    );
  }, [snapshot, post]);

  const comments = useMemo(() => {
    if (!post || !snapshot) return [];
    return snapshot.comments
      .filter((c) => c.postId === post.id)
      .slice()
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  }, [snapshot, post]);

  const requireSignedIn = (): boolean => {
    if (canInteract) return true;
    pushToast({
      title: 'Demo account required',
      description: 'Select a Citizen or Admin demo account from the top bar to interact.',
      variant: 'error',
    });
    return false;
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    setCommentError(null);
    if (!post || !requireSignedIn()) return;

    const trimmed = commentBody.trim();
    if (trimmed.length < 2) {
      setCommentError('Please enter at least 2 characters.');
      return;
    }
    if (containsSensitiveIdentityPattern(trimmed)) {
      setCommentError(
        '12-digit Aadhaar-like numbers or personal ID strings are blocked. Remove them before posting.'
      );
      return;
    }

    setSubmittingComment(true);
    try {
      await addComment(post.id, trimmed);
      setCommentBody('');
      pushToast({ title: 'Comment added', variant: 'success' });
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Unable to post comment.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleConfirmIncident = async (incidentId: string) => {
    if (!requireSignedIn()) return;
    try {
      const res = await confirmIncident(incidentId);
      if (res.alreadyConfirmed) {
        pushToast({
          title: 'Already confirmed',
          description: 'Each demo account can confirm an incident once.',
          variant: 'default',
        });
      } else {
        pushToast({
          title: 'Confirmation recorded',
          description: `Confirmed ${incidentId} with your account.`,
          variant: 'success',
        });
      }
    } catch (err) {
      pushToast({
        title: 'Unable to confirm incident',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    }
  };

  const handleFlagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !requireSignedIn()) return;
    try {
      await flagCommunityPost(post.id, flagReason.trim() || 'Flagged for review');
      setFlagOpen(false);
      setFlagReason('');
      pushToast({ title: 'Post flagged for moderator review', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Flagging failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    }
  };

  const handleModSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !isModerator) return;
    try {
      await moderateCommunityPost(
        post.id,
        modStatus,
        modReason.trim() || `Updated status to ${modStatus}`
      );
      setModOpen(false);
      pushToast({ title: 'Moderation decision applied', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Moderation failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    }
  };

  const handleConvertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !canInteract) return;
    if (containsSensitiveIdentityPattern(convertDescription)) {
      pushToast({
        title: 'Sensitive pattern blocked',
        description: 'Remove 12-digit personal ID numbers before submitting.',
        variant: 'error',
      });
      return;
    }
    setConverting(true);
    try {
      const result = await submitReport({
        localityId: post.localityId,
        zoneId: post.zoneId,
        category: post.category,
        observedAt: post.observedAt,
        description: convertDescription.trim(),
        landmark: convertLandmark.trim() || undefined,
        idempotencyKey: `conv-${post.id}-${Date.now()}`,
        source: 'community_conversion',
        targetIncidentId: post.linkedIncidentId,
      });
      await markPostConverted(post.id, result.report.id);
      setConvertOpen(false);
      pushToast({
        title: `Converted to report ${result.report.trackingId}`,
        description: `Linked with incident ${result.incident.id}.`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Conversion failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    } finally {
      setConverting(false);
    }
  };

  if (loading && !snapshot) {
    return (
      <WorkspaceShell mode="community" title="Observation Thread">
        <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-8 text-center text-sm text-[var(--surface-ink-muted)]">
          Loading observation details...
        </div>
      </WorkspaceShell>
    );
  }

  if (!post) {
    return (
      <WorkspaceShell mode="community" title="Observation Not Found">
        <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-8 text-center space-y-3">
          <p className="font-editorial text-lg font-medium">
            This community observation could not be found
          </p>
          <Link
            to="/community"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#A13A0D] px-4 py-2 text-xs font-medium text-white ap-press"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Return to Community Feed</span>
          </Link>
        </div>
      </WorkspaceShell>
    );
  }

  const badge = POST_TYPE_BADGE[post.postType];
  const hasHelpful = Boolean(user && post.helpfulUserIds.includes(user.id));
  const isFollowing = Boolean(user && post.followerUserIds.includes(user.id));
  const isAuthor = Boolean(user && post.authorId === user.id);
  const hasConfirmedLinked = Boolean(
    user && linkedIncident?.confirmationUserIds.includes(user.id)
  );
  const commentHasAadhaar = containsSensitiveIdentityPattern(commentBody);
  const commentHasPhone = PHONE_NUMBER_WARNING_PATTERN.test(commentBody);

  return (
    <WorkspaceShell
      mode="community"
      title={post.title}
      subtitle={`${locality?.name ?? post.localityId} · ${ISSUE_CATEGORY_LABELS[post.category]}`}
    >
      <div className="space-y-6">
        <Link
          to="/community"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--surface-ink-muted)] hover:text-[var(--surface-ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Community Observations</span>
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Primary Thread Column */}
          <div className="lg:col-span-8 space-y-6">
            <article className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 sm:p-6 space-y-4">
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
                  Posted {formatDateTime(post.createdAt)}
                </span>
              </div>

              <div className="space-y-1">
                <h2 className="font-editorial text-xl sm:text-2xl font-medium leading-snug">
                  {post.title}
                </h2>
                <p className="text-xs text-[var(--surface-ink-muted)]">
                  By {post.authorAlias} · {locality?.name ?? post.localityId} (PIN{' '}
                  {locality?.postalCode ?? '—'}) · {microZone?.name ?? post.zoneId} (Synthetic Demo Zone) · Observed {formatDateTime(post.observedAt)}
                </p>
              </div>

              {post.moderationStatus === 'removed' ? (
                <div className="rounded-xl border border-[#B83B3B]/40 bg-[#B83B3B]/10 p-3 text-xs text-[var(--status-danger-text)]">
                  [Removed by moderator{post.moderationReason ? `: ${post.moderationReason}` : ''}]
                </div>
              ) : (
                <p className="text-sm leading-relaxed whitespace-pre-line">{post.body}</p>
              )}

              {post.moderationReason && post.moderationStatus !== 'removed' && (
                <p className="text-xs text-[var(--status-warning-text)]">
                  Moderator note: {post.moderationReason}
                </p>
              )}

              {/* Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-border)] pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!requireSignedIn()) return;
                      await togglePostHelpful(post.id);
                    }}
                    aria-pressed={hasHelpful}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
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
                    onClick={async () => {
                      if (!requireSignedIn()) return;
                      await togglePostFollow(post.id);
                    }}
                    aria-pressed={isFollowing}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                      isFollowing
                        ? 'border-[#A13A0D] bg-[#A13A0D]/10 text-[#A13A0D] dark:text-[#FF9960]'
                        : 'border-[var(--surface-border)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isFollowing ? 'Following topic' : 'Follow topic'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isAuthor && !post.convertedReportId && (
                    <button
                      type="button"
                      onClick={() => {
                        setConvertDescription(`${post.title}. ${post.body}`.slice(0, 1150));
                        setConvertLandmark('');
                        setConvertOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#A13A0D]/50 bg-[#A13A0D]/10 px-3 py-1.5 text-xs font-medium text-[#A13A0D] dark:text-[#FF9960] ap-press"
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
                      setFlagOpen((o) => !o);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--surface-border)] px-2.5 py-1.5 text-xs text-[var(--surface-ink-muted)] hover:text-[var(--surface-ink)] ap-press"
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Flag</span>
                  </button>

                  {isModerator && (
                    <button
                      type="button"
                      onClick={() => {
                        setModStatus(post.moderationStatus);
                        setModReason(post.moderationReason ?? '');
                        setModOpen((o) => !o);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#B7791F]/40 bg-[#B7791F]/10 px-2.5 py-1.5 text-xs font-medium text-[var(--status-warning-text)] ap-press"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Moderate</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Flag Form */}
              {flagOpen && (
                <form
                  onSubmit={handleFlagSubmit}
                  className="rounded-xl border border-[#B7791F]/40 bg-[var(--surface-bg)] p-3 space-y-2"
                >
                  <label htmlFor="detail-flag-reason" className="block text-xs font-medium">
                    Reason for flagging
                  </label>
                  <input
                    id="detail-flag-reason"
                    type="text"
                    required
                    value={flagReason}
                    onChange={(e) => setFlagReason(e.target.value)}
                    placeholder="Personal info, duplicate spam, or off-topic..."
                    className="w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setFlagOpen(false)}
                      className="rounded-lg border border-[var(--surface-border)] px-2.5 py-1 text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#B7791F] px-3 py-1 text-xs font-medium text-white"
                    >
                      Submit Flag
                    </button>
                  </div>
                </form>
              )}

              {/* Inline Moderator Form */}
              {modOpen && isModerator && (
                <form
                  onSubmit={handleModSubmit}
                  className="rounded-xl border border-[#A13A0D]/40 bg-[var(--surface-bg)] p-3 space-y-2"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      aria-label="Moderation decision"
                      value={modStatus}
                      onChange={(e) =>
                        setModStatus(e.target.value as CommunityPost['moderationStatus'])
                      }
                      className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                    >
                      <option value="visible">Restore visible</option>
                      <option value="redacted">Redact personal details</option>
                      <option value="removed">Remove post</option>
                    </select>
                    <input
                      type="text"
                      required
                      value={modReason}
                      onChange={(e) => setModReason(e.target.value)}
                      placeholder="Audit reason..."
                      aria-label="Moderation audit reason"
                      className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setModOpen(false)}
                      className="rounded-lg border border-[var(--surface-border)] px-2.5 py-1 text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#A13A0D] px-3 py-1 text-xs font-medium text-white"
                    >
                      Apply Moderation
                    </button>
                  </div>
                </form>
              )}
            </article>

            {/* Comments Thread */}
            <section
              aria-label="Community discussion comments"
              className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#A13A0D] dark:text-[#FF9960]" aria-hidden="true" />
                <h3 className="font-editorial text-lg font-medium">
                  Discussion ({comments.length})
                </h3>
              </div>

              {comments.length === 0 ? (
                <p className="text-xs text-[var(--surface-ink-muted)] rounded-xl border border-dashed border-[var(--surface-border)] p-4">
                  No replies yet. Share timing comparisons or restoration notes for {locality?.name ?? 'this locality'}.
                </p>
              ) : (
                <ul className="space-y-3">
                  {comments.map((cmt) => (
                    <li
                      key={cmt.id}
                      className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] p-3.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium">{cmt.authorAlias}</span>
                        <span className="font-tech text-[11px] tabular-nums text-[var(--surface-ink-muted)]">
                          {formatDateTime(cmt.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed">{cmt.body}</p>
                    </li>
                  ))}
                </ul>
              )}

              {/* Add Comment Form */}
              <form onSubmit={handleAddComment} className="space-y-2.5 pt-2 border-t border-[var(--surface-border)]">
                <label htmlFor="new-comment-input" className="block text-xs font-medium">
                  Add a neighbour reply (no personal phone numbers, house numbers, or ID numbers)
                </label>
                <textarea
                  id="new-comment-input"
                  rows={3}
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  disabled={!canInteract}
                  placeholder={
                    canInteract
                      ? 'Share your timing or observation in this locality...'
                      : 'Select a Citizen or Admin demo account to reply...'
                  }
                  className="w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-sm disabled:opacity-60"
                />

                {commentHasAadhaar && (
                  <p className="text-xs text-[var(--status-danger-text)]">
                    12-digit personal ID numbers are blocked by AquaPulse privacy safeguards.
                  </p>
                )}

                {commentHasPhone && !commentHasAadhaar && (
                  <p className="text-xs text-[var(--status-warning-text)]">
                    Privacy warning: avoid sharing personal phone numbers in public comments.
                  </p>
                )}

                {commentError && <p className="text-xs text-[var(--status-danger-text)]">{commentError}</p>}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!canInteract || submittingComment || commentHasAadhaar}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#A13A0D] px-4 py-2 text-xs font-medium text-white hover:bg-[#7C2B0A] disabled:opacity-50 ap-press"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{submittingComment ? 'Posting...' : 'Post Reply'}</span>
                  </button>
                </div>
              </form>
            </section>
          </div>

          {/* Right Context Sidebar: Linked Incident & Nearby Locality Incidents */}
          <aside className="lg:col-span-4 space-y-5">
            {linkedIncident && (
              <section className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-tech text-[11px] uppercase tracking-wider text-[var(--surface-ink-muted)]">
                    Linked Incident
                  </span>
                  <span className="rounded border border-[#FF9960]/40 px-1.5 py-0.5 font-tech text-[10px] text-[#A13A0D] dark:text-[#FF9960]">
                    Demo data
                  </span>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-tech text-xs font-semibold">{linkedIncident.id}</span>
                    <span className="rounded-full border border-[var(--surface-border)] px-2 py-0.5 font-tech text-[10px] uppercase">
                      {linkedIncident.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <h3 className="mt-1 font-editorial text-base font-medium leading-snug">
                    {linkedIncident.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--surface-ink-muted)]">
                    {linkedIncident.summary}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] p-3 text-xs space-y-1 font-tech tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[var(--surface-ink-muted)]">Distinct reporters</span>
                    <span>{linkedIncident.distinctReporterIds.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--surface-ink-muted)]">Account confirmations</span>
                    <span>{linkedIncident.confirmationUserIds.length}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleConfirmIncident(linkedIncident.id)}
                  disabled={hasConfirmedLinked}
                  className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium ap-press ${
                    hasConfirmedLinked
                      ? 'border-[#2F7A5B]/40 bg-[#2F7A5B]/10 text-[var(--status-success-text)] cursor-default'
                      : 'border-[#A13A0D] bg-[#A13A0D] text-white hover:bg-[#7C2B0A]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {hasConfirmedLinked
                      ? 'Confirmed by your account (1 per account)'
                      : 'I experienced this too — 1 per account'}
                  </span>
                </button>

                <Link
                  to={`/citizen/incidents/${linkedIncident.id}`}
                  className="block text-center text-xs font-medium text-[#A13A0D] dark:text-[#FF9960] hover:underline"
                >
                  Open full incident timeline
                </Link>
              </section>
            )}

            {/* Related Nearby Incidents in Same Locality */}
            <section className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#A13A0D] dark:text-[#FF9960]" aria-hidden="true" />
                <h3 className="font-editorial text-base font-medium">
                  Nearby in {locality?.name ?? post.localityId}
                </h3>
              </div>
              <p className="text-[11px] text-[var(--surface-ink-muted)]">
                Other demonstration incidents in this locality.
              </p>

              {nearbyIncidents.length === 0 ? (
                <p className="text-xs text-[var(--surface-ink-muted)] rounded-xl border border-dashed border-[var(--surface-border)] p-3">
                  No other incidents recorded in {locality?.name ?? 'this locality'}.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {nearbyIncidents.map((inc) => (
                    <li
                      key={inc.id}
                      className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] p-3 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-tech font-semibold">{inc.id}</span>
                        <span className="rounded-full border border-[var(--surface-border)] px-2 py-0.5 font-tech text-[10px] uppercase">
                          {inc.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="font-medium leading-snug">{inc.title}</p>
                      <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--surface-ink-muted)]">
                        <span>{ISSUE_CATEGORY_LABELS[inc.category]}</span>
                        <Link
                          to={`/citizen/incidents/${inc.id}`}
                          className="font-medium text-[#A13A0D] dark:text-[#FF9960] hover:underline"
                        >
                          Inspect
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </div>

      {/* Convert Own Post to Report Modal */}
      {convertOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-convert-title"
        >
          <form
            onSubmit={handleConvertSubmit}
            className="w-full max-w-lg rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-6 space-y-4 shadow-2xl"
          >
            <h3 id="detail-convert-title" className="font-editorial text-lg font-medium">
              Convert Observation to Structured Report
            </h3>
            <p className="text-xs text-[var(--surface-ink-muted)]">
              Confirm the prefilled report draft before submitting it to the locality verification queue.
            </p>
            <div>
              <label htmlFor="detail-convert-desc" className="block text-xs font-medium mb-1">
                Report Description
              </label>
              <textarea
                id="detail-convert-desc"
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
              <label htmlFor="detail-convert-landmark" className="block text-xs font-medium mb-1">
                Approximate Public Landmark (Optional)
              </label>
              <input
                id="detail-convert-landmark"
                type="text"
                maxLength={120}
                value={convertLandmark}
                onChange={(e) => setConvertLandmark(e.target.value)}
                placeholder="e.g., Near community overhead tank"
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
                  setConvertOpen(false);
                  navigate('/citizen/report', {
                    state: {
                      prefill: {
                        localityId: post.localityId,
                        zoneId: post.zoneId,
                        category: post.category,
                        observedAt: post.observedAt,
                        description: convertDescription,
                        landmark: convertLandmark,
                        sourcePostId: post.id,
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
                  onClick={() => setConvertOpen(false)}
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
