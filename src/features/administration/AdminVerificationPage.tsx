import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileImage,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import type { ReviewRecord } from '@/domain/entities';
import {
  ISSUE_CATEGORY_LABELS,
  REPORT_STATUS_LABELS,
  adminReviewSchema,
} from '@/domain/schemas';
import {
  AdminAccessBoundary,
  STATUS_BADGE_STYLES,
  formatIsoDateTime,
} from './AdminGovernancePages';

type QueueFilter = 'pending' | 'all' | 'verified_resolved' | 'disputed_rejected';

const PENDING_SET = new Set(['submitted', 'corroborated', 'under_review']);

export const AdminVerificationPage: React.FC = () => {
  const {
    user,
    snapshot,
    assignedZoneIdsForUser,
    reviewTarget,
    pushToast,
    theme,
  } = useApp();
  const isDark = theme === 'dark';

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedReportId = searchParams.get('reportId');

  const [queueFilter, setQueueFilter] = useState<QueueFilter>('pending');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const cardClass = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const allowedZoneSet = useMemo(
    () => new Set(assignedZoneIdsForUser),
    [assignedZoneIdsForUser]
  );

  const zoneLookup = useMemo(
    () => new Map((snapshot?.microZones ?? []).map((z) => [z.id, z])),
    [snapshot]
  );

  const scopedReports = useMemo(() => {
    if (!snapshot || !user) return [];
    const base =
      user.role === 'coordinator'
        ? snapshot.reports
        : snapshot.reports.filter((r) => allowedZoneSet.has(r.zoneId));

    return [...base].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [snapshot, user, allowedZoneSet]);

  const filteredQueue = useMemo(() => {
    return scopedReports.filter((r) => {
      if (queueFilter === 'pending') return PENDING_SET.has(r.status);
      if (queueFilter === 'verified_resolved') {
        return r.status === 'verified' || r.status === 'resolved';
      }
      if (queueFilter === 'disputed_rejected') {
        return r.status === 'disputed' || r.status === 'rejected' || r.status === 'expired';
      }
      return true;
    });
  }, [scopedReports, queueFilter]);

  // Check if a requestedReportId exists in snapshot and whether it violates scope
  const requestedReportRaw = useMemo(() => {
    if (!requestedReportId || !snapshot) return null;
    return snapshot.reports.find((r) => r.id === requestedReportId) ?? null;
  }, [requestedReportId, snapshot]);

  const scopeBlocked = useMemo(() => {
    if (!requestedReportRaw || !user) return false;
    if (user.role === 'coordinator') return false;
    return !allowedZoneSet.has(requestedReportRaw.zoneId);
  }, [requestedReportRaw, user, allowedZoneSet]);

  const selectedReport = useMemo(() => {
    if (scopeBlocked) return null;
    if (requestedReportId) {
      const found = scopedReports.find((r) => r.id === requestedReportId);
      if (found) return found;
    }
    return filteredQueue[0] ?? scopedReports[0] ?? null;
  }, [scopeBlocked, requestedReportId, scopedReports, filteredQueue]);

  useEffect(() => {
    if (selectedReport && requestedReportId && !PENDING_SET.has(selectedReport.status) && queueFilter === 'pending') {
      // Switch filter to all if a deep-linked report is already verified/resolved so it highlights in the list
      setQueueFilter('all');
    }
  }, [selectedReport, requestedReportId, queueFilter]);

  const linkedIncident = useMemo(() => {
    if (!selectedReport || !snapshot) return null;
    return snapshot.incidents.find((i) => i.id === selectedReport.incidentId) ?? null;
  }, [selectedReport, snapshot]);

  const attachedEvidence = useMemo(() => {
    if (!selectedReport || !snapshot) return [];
    const evIds = new Set(selectedReport.evidenceIds);
    return snapshot.evidence.filter((e) => evIds.has(e.id));
  }, [selectedReport, snapshot]);

  const contradictionData = useMemo(() => {
    if (!selectedReport || !snapshot) {
      return { affectedReports: 0, resolvedReports: 0, restorationPosts: 0 };
    }
    const zoneReports = snapshot.reports.filter(
      (r) => r.zoneId === selectedReport.zoneId
    );
    const affectedReports = zoneReports.filter(
      (r) => r.status !== 'resolved' && r.status !== 'rejected'
    ).length;
    const resolvedReports = zoneReports.filter(
      (r) => r.status === 'resolved'
    ).length;
    const restorationPosts = snapshot.posts.filter(
      (p) =>
        p.zoneId === selectedReport.zoneId &&
        p.postType === 'restoration_update' &&
        p.moderationStatus === 'visible'
    ).length;
    return { affectedReports, resolvedReports, restorationPosts };
  }, [selectedReport, snapshot]);

  const pastReviews = useMemo(() => {
    if (!selectedReport || !snapshot) return [];
    return snapshot.reviews.filter(
      (rev) =>
        (rev.targetType === 'report' && rev.targetId === selectedReport.id) ||
        (linkedIncident &&
          rev.targetType === 'incident' &&
          rev.targetId === linkedIncident.id)
    );
  }, [selectedReport, linkedIncident, snapshot]);

  const handleDecision = async (decision: ReviewRecord['decision']) => {
    if (!selectedReport) return;

    const parsed = adminReviewSchema.safeParse({
      targetType: 'report',
      targetId: selectedReport.id,
      decision,
      reason,
    });

    if (!parsed.success) {
      pushToast({
        title: 'Valid review reason required',
        description:
          parsed.error.issues[0]?.message ??
          'Please enter at least 5 characters explaining this decision.',
        variant: 'error',
      });
      return;
    }

    setSubmitting(true);
    try {
      await reviewTarget(parsed.data);
      setReason('');
      pushToast({
        title: `${selectedReport.trackingId} marked ${decision}`,
        description: 'Citizen reporter notified and audit trail updated.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Unable to record review',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminAccessBoundary
      title="Verification Inbox"
      subtitle="Mandatory-rationale triage with scope enforcement and contradiction comparison"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Queue Column */}
        <section className={`rounded-2xl border p-4 lg:col-span-5 flex flex-col ${cardClass}`}>
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-inherit">
            <div className="flex items-center gap-2">
              <ClipboardCheck
                className="h-4 w-4 text-[#514AA6] dark:text-[#8984D8]"
                aria-hidden="true"
              />
              <h2 className="font-editorial text-lg font-medium">
                Scoped Queue ({filteredQueue.length})
              </h2>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Queue filter">
            {(
              [
                ['pending', 'Pending'],
                ['all', 'All'],
                ['verified_resolved', 'Verified / Resolved'],
                ['disputed_rejected', 'Disputed / Rejected'],
              ] as Array<[QueueFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={queueFilter === key}
                onClick={() => setQueueFilter(key)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ap-press ${
                  queueFilter === key
                    ? 'border-[#514AA6] bg-[#514AA6] text-white dark:border-[#8984D8] dark:bg-[#8984D8] dark:text-[#111214]'
                    : isDark
                      ? 'border-[#34363C] bg-[#28292E] text-[#AEAFB5]'
                      : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#62646C]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {filteredQueue.length === 0 ? (
              <p className={`py-8 text-center text-xs ${mutedText}`}>
                No reports match this queue filter inside your assigned zones.
              </p>
            ) : (
              filteredQueue.map((rep) => {
                const isSelected = selectedReport?.id === rep.id;
                return (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => setSearchParams({ reportId: rep.id })}
                    className={`w-full rounded-xl border p-3 text-left transition-colors ap-press ${
                      isSelected
                        ? isDark
                          ? 'border-[#8984D8] bg-[#28292E]'
                          : 'border-[#514AA6] bg-[#E9E8E4]/80'
                        : isDark
                          ? 'border-[#34363C] bg-[#111214]/40 hover:bg-[#28292E]/60'
                          : 'border-[#D9D9D5] bg-[#F4F3EF]/60 hover:bg-[#E9E8E4]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-tech text-xs font-semibold">{rep.trackingId}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-tech text-[10px] uppercase ${STATUS_BADGE_STYLES[rep.status]}`}
                      >
                        {REPORT_STATUS_LABELS[rep.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium">
                      {ISSUE_CATEGORY_LABELS[rep.category]} ·{' '}
                      {zoneLookup.get(rep.zoneId)?.name ?? rep.zoneId}
                    </p>
                    <p className={`mt-0.5 text-xs line-clamp-2 ${mutedText}`}>
                      {rep.description}
                    </p>
                    <p className={`mt-1.5 font-tech text-[10px] tabular-nums ${mutedText}`}>
                      {rep.reporterAlias} · {formatIsoDateTime(rep.observedAt)}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Detail & Review Column */}
        <section className={`rounded-2xl border p-6 lg:col-span-7 ${cardClass}`}>
          {scopeBlocked && requestedReportRaw ? (
            <div className="rounded-xl border border-[#B83B3B]/40 bg-[#B83B3B]/10 p-5 flex items-start gap-3">
              <ShieldAlert
                className="h-5 w-5 text-[#B83B3B] dark:text-[#DC5858] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-editorial text-lg font-medium text-[#9E2F2F] dark:text-[#DC5858]">
                  Scope Boundary Enforced
                </h2>
                <p className="mt-1 text-xs leading-relaxed">
                  Report <strong>{requestedReportRaw.trackingId}</strong> belongs to micro-zone{' '}
                  <strong>{zoneLookup.get(requestedReportRaw.zoneId)?.name ?? requestedReportRaw.zoneId}</strong>,
                  which is outside your assigned administrator territory. Select a report from your
                  scoped queue on the left or switch to City Coordinator.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchParams({})}
                  className="mt-3 rounded-lg bg-[#B83B3B] px-3 py-1.5 text-xs font-medium text-white ap-press"
                >
                  Clear Selection
                </button>
              </div>
            </div>
          ) : !selectedReport ? (
            <div className="py-12 text-center">
              <p className={`text-sm ${mutedText}`}>
                Select a report from the verification queue to inspect evidence and record a review.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Report Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-inherit">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-tech text-sm font-semibold text-[#514AA6] dark:text-[#8984D8]">
                      {selectedReport.trackingId}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-tech text-[10px] uppercase ${STATUS_BADGE_STYLES[selectedReport.status]}`}
                    >
                      {REPORT_STATUS_LABELS[selectedReport.status]}
                    </span>
                    <span className={`font-tech text-xs ${mutedText}`}>
                      Source: {selectedReport.source}
                    </span>
                  </div>
                  <h2 className="mt-1.5 font-editorial text-xl font-medium">
                    {ISSUE_CATEGORY_LABELS[selectedReport.category]} in{' '}
                    {zoneLookup.get(selectedReport.zoneId)?.name ?? selectedReport.zoneId}
                  </h2>
                </div>
                <div className={`text-right font-tech text-xs tabular-nums ${mutedText}`}>
                  <span className="block">Observed: {formatIsoDateTime(selectedReport.observedAt)}</span>
                  <span className="block">Revision #{selectedReport.revisionCount}</span>
                </div>
              </div>

              {/* Description + Privacy Notice */}
              <div className="space-y-2">
                <p className="text-sm leading-relaxed">{selectedReport.description}</p>
                {selectedReport.landmark && (
                  <p className={`text-xs ${mutedText}`}>
                    <strong>Coarse landmark:</strong> {selectedReport.landmark}
                  </p>
                )}
                {selectedReport.correctionNote && (
                  <p className={`text-xs italic ${mutedText}`}>
                    <strong>Citizen correction note:</strong> {selectedReport.correctionNote}
                  </p>
                )}
                {selectedReport.resolutionFeedback && (
                  <p className="text-xs text-[#1E724A] dark:text-[#34B37B]">
                    <strong>Citizen resolution feedback:</strong> {selectedReport.resolutionFeedback}
                  </p>
                )}
                <div
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] ${
                    isDark ? 'border-[#34363C] bg-[#28292E]' : 'border-[#D9D9D5] bg-[#F4F3EF]'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#514AA6] dark:text-[#8984D8]" aria-hidden="true" />
                  <span>
                    Reporter: <strong>{selectedReport.reporterAlias}</strong> · Alias only (no residential address or Aadhaar stored)
                  </span>
                </div>
              </div>

              {/* Linked Incident + Contradiction Comparison */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div
                  className={`rounded-xl border p-3.5 ${
                    isDark ? 'border-[#34363C] bg-[#28292E]/50' : 'border-[#D9D9D5] bg-[#F4F3EF]/70'
                  }`}
                >
                  <p className={`font-tech text-[10px] uppercase tracking-wider ${mutedText}`}>
                    Linked Local Incident
                  </p>
                  {linkedIncident ? (
                    <>
                      <p className="mt-1 text-sm font-semibold">
                        {linkedIncident.id} · {linkedIncident.status.replace(/_/g, ' ')}
                      </p>
                      <p className={`mt-1 text-xs ${mutedText}`}>
                        Corroborated by{' '}
                        <strong className={isDark ? 'text-[#F4F3EF]' : 'text-[#17181B]'}>
                          {linkedIncident.distinctReporterIds.length}
                        </strong>{' '}
                        distinct account(s) across {linkedIncident.acceptedReportIds.length} accepted report(s).
                      </p>
                    </>
                  ) : (
                    <p className={`mt-1 text-xs ${mutedText}`}>No linked incident found.</p>
                  )}
                </div>

                <div
                  className={`rounded-xl border p-3.5 ${
                    isDark ? 'border-[#34363C] bg-[#28292E]/50' : 'border-[#D9D9D5] bg-[#F4F3EF]/70'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Scale className="h-3.5 w-3.5 text-[#514AA6] dark:text-[#8984D8]" aria-hidden="true" />
                    <p className={`font-tech text-[10px] uppercase tracking-wider ${mutedText}`}>
                      Zone Contradiction Check
                    </p>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-3 font-tech text-xs tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3 text-[#D99B38]" aria-hidden="true" />
                      {contradictionData.affectedReports} active affected
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3 text-[#34B37B]" aria-hidden="true" />
                      {contradictionData.resolvedReports} resolved · {contradictionData.restorationPosts} restored posts
                    </span>
                  </div>
                  <p className={`mt-1 text-[11px] ${mutedText}`}>
                    Compare ongoing disruption reports against restoration signals before verifying.
                  </p>
                </div>
              </div>

              {/* Evidence Metadata / Preview */}
              {attachedEvidence.length > 0 && (
                <div
                  className={`rounded-xl border p-4 space-y-3 ${
                    isDark ? 'border-[#34363C] bg-[#28292E]/50' : 'border-[#D9D9D5] bg-[#F4F3EF]/70'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileImage className="h-4 w-4 text-[#514AA6] dark:text-[#8984D8]" aria-hidden="true" />
                    <h3 className="text-xs font-semibold uppercase font-tech tracking-wider">
                      Attached Non-Sensitive Evidence ({attachedEvidence.length})
                    </h3>
                  </div>
                  {attachedEvidence.map((ev) => (
                    <div key={ev.id} className="flex flex-col sm:flex-row gap-3 items-start">
                      {ev.previewDataUrl && (
                        <img
                          src={ev.previewDataUrl}
                          alt={`Evidence attachment ${ev.fileName}`}
                          className="h-28 w-40 rounded-lg object-cover border border-inherit"
                        />
                      )}
                      <div className="text-xs space-y-1">
                        <p className="font-medium">{ev.fileName}</p>
                        <p className={`font-tech text-[11px] ${mutedText}`}>
                          {ev.mimeType} · {(ev.byteSize / 1024).toFixed(1)} KB · EXIF stripped:{' '}
                          {ev.metadataStripped ? 'Yes' : 'No'}
                        </p>
                        <p className={`font-tech text-[10px] break-all ${mutedText}`}>
                          SHA-256: {ev.sha256Hex}
                        </p>
                        {ev.blurWarning && (
                          <p className="text-[11px] text-[#975A16] dark:text-[#D99B38]">
                            Blur warning flagged during client-side check.
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Mandatory Reason Review Form */}
              <div className="pt-4 border-t border-inherit space-y-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="review-reason-input" className="text-xs font-semibold">
                    Mandatory Review Rationale (min 5 characters)
                  </label>
                  <span className={`font-tech text-[11px] tabular-nums ${mutedText}`}>
                    {reason.trim().length} / 500
                  </span>
                </div>
                <textarea
                  id="review-reason-input"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Document field check, corroboration evidence, or contradiction reasoning..."
                  className={`w-full rounded-xl border px-3 py-2 text-sm ${
                    isDark
                      ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                      : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                  }`}
                />

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDecision('accept')}
                    className="rounded-lg border border-[#514AA6]/40 bg-[#514AA6]/10 px-3.5 py-2 text-xs font-semibold text-[#514AA6] hover:bg-[#514AA6]/20 dark:border-[#8984D8]/40 dark:text-[#8984D8] ap-press disabled:opacity-40"
                  >
                    Accept (Under Review)
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDecision('verify')}
                    className="rounded-lg bg-[#228B5A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1C744B] ap-press disabled:opacity-40"
                  >
                    Verify
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDecision('dispute')}
                    className="rounded-lg bg-[#B7791F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#976319] ap-press disabled:opacity-40"
                  >
                    Dispute
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDecision('resolve')}
                    className="rounded-lg bg-[#514AA6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#433C91] dark:bg-[#8984D8] dark:text-[#111214] ap-press disabled:opacity-40"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDecision('reject')}
                    className="rounded-lg bg-[#B83B3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#9E2F2F] ap-press disabled:opacity-40"
                  >
                    Reject
                  </button>
                </div>
              </div>

              {/* Audit / Review History for Selected Report */}
              {pastReviews.length > 0 && (
                <div className="pt-4 border-t border-inherit space-y-2">
                  <h3 className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
                    Recorded Review History
                  </h3>
                  <ul className="space-y-2">
                    {pastReviews.map((rev) => (
                      <li
                        key={rev.id}
                        className={`rounded-lg border px-3 py-2 text-xs ${
                          isDark ? 'border-[#34363C] bg-[#28292E]/40' : 'border-[#D9D9D5] bg-[#F4F3EF]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold uppercase font-tech text-[11px]">
                            {rev.decision} · {rev.reviewerAlias}
                          </span>
                          <span className={`font-tech text-[10px] tabular-nums ${mutedText}`}>
                            {formatIsoDateTime(rev.createdAt)}
                          </span>
                        </div>
                        <p className={`mt-0.5 ${mutedText}`}>{rev.reason}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </AdminAccessBoundary>
  );
};
