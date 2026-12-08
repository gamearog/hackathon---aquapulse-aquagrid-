import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  MessageSquarePlus,
  UserCheck,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import type { ReportStatus, WaterReport } from '@/domain/entities';
import {
  containsSensitiveIdentityPattern,
  ISSUE_CATEGORY_LABELS,
  REPORT_STATUS_LABELS,
  sanitizePlainText,
} from '@/domain/schemas';

function getStatusBadgeClass(status: ReportStatus, isDark: boolean): string {
  switch (status) {
    case 'verified':
    case 'resolved':
      return isDark
        ? 'border-[#2F7A5B]/60 bg-[#2F7A5B]/15 text-[#55B68D]'
        : 'border-[#2F7A5B]/50 bg-[#2F7A5B]/10 text-[#2F7A5B]';
    case 'disputed':
    case 'rejected':
    case 'expired':
      return isDark
        ? 'border-[#B83B3B]/60 bg-[#B83B3B]/15 text-[#E06D6D]'
        : 'border-[#B83B3B]/50 bg-[#B83B3B]/10 text-[#B83B3B]';
    case 'under_review':
    case 'corroborated':
      return isDark
        ? 'border-[#8984D8]/60 bg-[#8984D8]/15 text-[#8984D8]'
        : 'border-[#514AA6]/50 bg-[#514AA6]/10 text-[#514AA6]';
    default:
      return isDark
        ? 'border-[#B7791F]/60 bg-[#B7791F]/15 text-[#E0A750]'
        : 'border-[#B7791F]/50 bg-[#B7791F]/10 text-[#B7791F]';
  }
}

export const MyReportsPage: React.FC = () => {
  const { user, snapshot, theme, signInDemo, updateReport, pushToast } = useApp();
  const isDark = theme === 'dark';
  const isSignedIn = Boolean(user && user.role !== 'guest');

  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all');
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [editDescription, setEditDescription] = useState('');
  const [editCorrectionNote, setEditCorrectionNote] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [feedbackReportId, setFeedbackReportId] = useState<string | null>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [savingFeedback, setSavingFeedback] = useState(false);

  const surfaceCard = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const subtleCard = isDark
    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#E9E8E4] text-[#17181B]';
  const inputClass = isDark
    ? 'border-[#34363C] bg-[#111214] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';
  const accentText = isDark ? 'text-[#8984D8]' : 'text-[#514AA6]';

  const myReports = useMemo(() => {
    if (!snapshot || !user) return [];
    return snapshot.reports
      .filter((r) => r.reporterId === user.id)
      .filter((r) => (statusFilter === 'all' ? true : r.status === statusFilter))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [snapshot, user, statusFilter]);

  const handleCopyTrackingId = async (trackingId: string) => {
    try {
      await navigator.clipboard.writeText(trackingId);
      pushToast({
        title: `Copied ${trackingId}`,
        description: 'Tracking reference copied to clipboard.',
        variant: 'success',
      });
    } catch {
      pushToast({
        title: `Tracking ID: ${trackingId}`,
        description: 'Clipboard permission unavailable in this context.',
        variant: 'default',
      });
    }
  };

  const openCorrectionForm = (report: WaterReport) => {
    setEditingReportId(report.id);
    setEditDescription(report.description);
    setEditCorrectionNote(report.correctionNote ?? '');
    setEditError(null);
    setFeedbackReportId(null);
  };

  const handleSaveCorrection = async (e: React.FormEvent, report: WaterReport) => {
    e.preventDefault();
    const cleanDesc = sanitizePlainText(editDescription);
    const cleanNote = sanitizePlainText(editCorrectionNote);

    if (cleanDesc.length < 10) {
      setEditError('Description must be at least 10 characters.');
      return;
    }
    if (
      containsSensitiveIdentityPattern(cleanDesc) ||
      containsSensitiveIdentityPattern(cleanNote)
    ) {
      setEditError('Do not enter 12-digit Aadhaar-like numbers or personal ID strings.');
      return;
    }
    if (!cleanNote) {
      setEditError('Please add a brief correction note explaining the update.');
      return;
    }

    setSavingEdit(true);
    setEditError(null);
    try {
      const updated = await updateReport(report.id, {
        description: cleanDesc,
        correctionNote: cleanNote,
      });
      setEditingReportId(null);
      pushToast({
        title: `Updated ${updated.trackingId} (Revision #${updated.revisionCount})`,
        description: 'Revision logged without inflating distinct reporter count.',
        variant: 'success',
      });
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to save correction.');
    } finally {
      setSavingEdit(false);
    }
  };

  const openFeedbackForm = (report: WaterReport) => {
    setFeedbackReportId(report.id);
    setFeedbackText(report.resolutionFeedback ?? '');
    setEditingReportId(null);
  };

  const handleSaveFeedback = async (e: React.FormEvent, report: WaterReport) => {
    e.preventDefault();
    const clean = sanitizePlainText(feedbackText);
    if (clean.length < 4) {
      pushToast({
        title: 'Enter feedback',
        description: 'Please enter at least 4 characters for resolution feedback.',
        variant: 'error',
      });
      return;
    }
    if (containsSensitiveIdentityPattern(clean)) {
      pushToast({
        title: 'Sensitive ID blocked',
        description: 'Remove 12-digit personal ID patterns.',
        variant: 'error',
      });
      return;
    }
    setSavingFeedback(true);
    try {
      const updated = await updateReport(report.id, { resolutionFeedback: clean });
      setFeedbackReportId(null);
      pushToast({
        title: `Resolution feedback recorded for ${updated.trackingId}`,
        description: `Revision #${updated.revisionCount} saved.`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Failed to save feedback',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    } finally {
      setSavingFeedback(false);
    }
  };

  return (
    <WorkspaceShell
      mode="citizen"
      title="My Reports"
      subtitle="Track your submitted observations, revision history, and linked incidents"
    >
      <div className="space-y-6">
        {!isSignedIn ? (
          <section className={`rounded-2xl border p-6 space-y-4 ${surfaceCard}`}>
            <div className="flex items-start gap-3">
              <UserCheck className={`h-5 w-5 shrink-0 mt-0.5 ${accentText}`} aria-hidden="true" />
              <div>
                <h2 className="font-editorial text-lg font-medium">
                  Sign in to view your demonstration reports
                </h2>
                <p className={`text-sm mt-1 ${mutedText}`}>
                  Each demo citizen profile maintains its own authored report ledger in local
                  IndexedDB.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void signInDemo('demo-citizen-a')}
                className="rounded-xl bg-[#514AA6] px-4 py-2 text-xs font-medium text-white ap-press"
              >
                Sign in as Citizen A
              </button>
              <button
                type="button"
                onClick={() => void signInDemo('demo-citizen-b')}
                className={`rounded-xl border px-4 py-2 text-xs font-medium ap-press ${
                  isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                }`}
              >
                Sign in as Citizen B
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Top Controls */}
            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${surfaceCard}`}>
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="reports-status-filter" className={`text-xs font-medium ${mutedText}`}>
                  Filter status:
                </label>
                <select
                  id="reports-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | ReportStatus)}
                  className={`rounded-lg border px-3 py-1.5 text-xs ${inputClass}`}
                >
                  <option value="all">All statuses</option>
                  {(Object.keys(REPORT_STATUS_LABELS) as ReportStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {REPORT_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
                <span className={`font-tech text-xs ${mutedText}`}>
                  {myReports.length} report(s) for {user?.accountLabel}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  to="/citizen/copilot"
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                    isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                  }`}
                >
                  Open Copilot
                </Link>
                <Link
                  to="/citizen/report"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#514AA6] px-3.5 py-1.5 text-xs font-medium text-white ap-press"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  New Report
                </Link>
              </div>
            </div>

            {myReports.length === 0 ? (
              <div className={`rounded-2xl border p-8 text-center space-y-3 ${surfaceCard}`}>
                <p className="font-editorial text-lg font-medium">No reports match this view</p>
                <p className={`text-sm ${mutedText}`}>
                  Submit an observation through Pulse Copilot or the Manual Report form to track
                  its status here.
                </p>
                <div className="flex justify-center gap-3 pt-1">
                  <Link
                    to="/citizen/report"
                    className="rounded-xl bg-[#514AA6] px-4 py-2 text-xs font-medium text-white ap-press"
                  >
                    Submit Water Observation
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {myReports.map((report) => {
                  const locality = snapshot?.localities.find((l) => l.id === report.localityId);
                  const zone = snapshot?.microZones.find((z) => z.id === report.zoneId);
                  const incident = snapshot?.incidents.find((i) => i.id === report.incidentId);
                  const isEditing = editingReportId === report.id;
                  const isFeedbackOpen = feedbackReportId === report.id;

                  return (
                    <article
                      key={report.id}
                      className={`rounded-2xl border p-5 space-y-4 ${surfaceCard}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-tech text-base font-semibold">
                              {report.trackingId}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyTrackingId(report.trackingId)}
                              aria-label={`Copy tracking ID ${report.trackingId}`}
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ap-press ${
                                isDark
                                  ? 'border-[#34363C] hover:bg-[#28292E]'
                                  : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
                              }`}
                            >
                              <Copy className="h-3 w-3" aria-hidden="true" />
                              Copy ID
                            </button>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 font-tech text-[11px] ${getStatusBadgeClass(
                                report.status,
                                isDark
                              )}`}
                            >
                              {REPORT_STATUS_LABELS[report.status]}
                            </span>
                            <span className={`font-tech text-[11px] ${mutedText}`}>
                              Revision #{report.revisionCount}
                            </span>
                          </div>
                          <p className="text-sm font-medium">
                            {ISSUE_CATEGORY_LABELS[report.category]} · {locality?.name ?? report.localityId} (
                            {zone?.name ?? report.zoneId})
                          </p>
                        </div>

                        <div className={`text-right text-xs ${mutedText}`}>
                          <p className="font-tech">
                            Observed: {new Date(report.observedAt).toLocaleString()}
                          </p>
                          <p className="font-tech text-[11px]">
                            Source: {report.source.replace(/_/g, ' ')}
                          </p>
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed">{report.description}</p>

                      {report.landmark && (
                        <p className={`text-xs ${mutedText}`}>
                          Landmark: <span className="font-medium">{report.landmark}</span>
                        </p>
                      )}

                      {report.correctionNote && (
                        <div className={`rounded-xl border p-3 text-xs ${subtleCard}`}>
                          <span className="font-semibold">Latest Correction Note: </span>
                          {report.correctionNote}
                        </div>
                      )}

                      {report.resolutionFeedback && (
                        <div className="rounded-xl border border-[#2F7A5B]/50 bg-[#2F7A5B]/10 p-3 text-xs flex items-start gap-2">
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-[#2F7A5B] dark:text-[#55B68D] mt-0.5"
                            aria-hidden="true"
                          />
                          <div>
                            <span className="font-semibold">Resolution Feedback: </span>
                            {report.resolutionFeedback}
                          </div>
                        </div>
                      )}

                      {report.reviewReason && (
                        <div className={`rounded-xl border p-3 text-xs ${subtleCard}`}>
                          <span className="font-semibold">Reviewer Note: </span>
                          {report.reviewReason}
                        </div>
                      )}

                      <div className={`flex flex-wrap items-center justify-between gap-3 border-t pt-3 ${isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'}`}>
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <Link
                            to={`/citizen/incidents/${report.incidentId}`}
                            className={`inline-flex items-center gap-1 font-medium underline underline-offset-4 ${accentText}`}
                          >
                            Incident {report.incidentId}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                          {incident && (
                            <span className={`font-tech text-[11px] ${mutedText}`}>
                              ({incident.distinctReporterIds.length} distinct reporter(s) ·{' '}
                              {incident.status.replace(/_/g, ' ')})
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingReportId(null) : openCorrectionForm(report)
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                              isDark ? 'border-[#34363C] hover:bg-[#28292E]' : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
                            }`}
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            {isEditing ? 'Close Update Form' : 'Request Correction / Add Update'}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              isFeedbackOpen ? setFeedbackReportId(null) : openFeedbackForm(report)
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                              isDark ? 'border-[#34363C] hover:bg-[#28292E]' : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
                            }`}
                          >
                            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                            Resolution Feedback
                          </button>
                        </div>
                      </div>

                      {/* Inline Request Correction / Add Update Form */}
                      {isEditing && (
                        <form
                          onSubmit={(e) => void handleSaveCorrection(e, report)}
                          className={`rounded-xl border p-4 space-y-3 ${subtleCard}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-xs font-semibold uppercase tracking-wider font-tech">
                              Request Correction / Add Update
                            </h3>
                            <span className={`text-[11px] ${mutedText}`}>
                              Increments Revision #{report.revisionCount + 1} · does not inflate
                              unique reporter count
                            </span>
                          </div>
                          <div>
                            <label
                              htmlFor={`edit-desc-${report.id}`}
                              className="block text-xs font-medium mb-1"
                            >
                              Updated Description
                            </label>
                            <textarea
                              id={`edit-desc-${report.id}`}
                              rows={3}
                              value={editDescription}
                              onChange={(e) => setEditDescription(e.target.value)}
                              className={`w-full rounded-lg border px-3 py-2 text-xs ${inputClass}`}
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`edit-note-${report.id}`}
                              className="block text-xs font-medium mb-1"
                            >
                              Correction / Update Note
                            </label>
                            <input
                              id={`edit-note-${report.id}`}
                              type="text"
                              value={editCorrectionNote}
                              onChange={(e) => setEditCorrectionNote(e.target.value)}
                              placeholder="e.g., Pressure improved slightly after 11 AM, still intermittent."
                              className={`w-full rounded-lg border px-3 py-2 text-xs ${inputClass}`}
                            />
                          </div>
                          {editError && (
                            <p className="flex items-center gap-1.5 text-xs text-[#E06D6D]">
                              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              {editError}
                            </p>
                          )}
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingReportId(null)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                                isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                              }`}
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={savingEdit}
                              className="rounded-lg bg-[#514AA6] px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-50 ap-press"
                            >
                              {savingEdit ? 'Saving…' : 'Save Update'}
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Inline Resolution Feedback Form */}
                      {isFeedbackOpen && (
                        <form
                          onSubmit={(e) => void handleSaveFeedback(e, report)}
                          className={`rounded-xl border p-4 space-y-3 ${subtleCard}`}
                        >
                          <h3 className="text-xs font-semibold uppercase tracking-wider font-tech">
                            Resolution Feedback
                          </h3>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              'Supply restored with normal pressure.',
                              'Partial restoration — pressure remains low.',
                              'Issue still ongoing in this micro-zone.',
                            ].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setFeedbackText(preset)}
                                className={`rounded-full border px-2.5 py-1 text-[11px] ap-press ${surfaceCard}`}
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                          <div>
                            <label htmlFor={`fb-${report.id}`} className="sr-only">
                              Resolution feedback message
                            </label>
                            <input
                              id={`fb-${report.id}`}
                              type="text"
                              value={feedbackText}
                              onChange={(e) => setFeedbackText(e.target.value)}
                              placeholder="Share whether water supply or leakage has been resolved…"
                              className={`w-full rounded-lg border px-3 py-2 text-xs ${inputClass}`}
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setFeedbackReportId(null)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                                isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                              }`}
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={savingFeedback}
                              className="rounded-lg bg-[#2F7A5B] px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-50 ap-press"
                            >
                              {savingFeedback ? 'Saving…' : 'Submit Feedback'}
                            </button>
                          </div>
                        </form>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </WorkspaceShell>
  );
};
