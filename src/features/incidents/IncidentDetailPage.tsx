import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  Hand,
  Lock,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import type { IncidentStatus } from '@/domain/entities';
import { ISSUE_CATEGORY_LABELS, REPORT_STATUS_LABELS } from '@/domain/schemas';

function getIncidentBadgeClass(status: IncidentStatus, isDark: boolean): string {
  switch (status) {
    case 'verified':
    case 'resolved':
      return isDark
        ? 'border-[#2F7A5B]/60 bg-[#2F7A5B]/15 text-[#55B68D]'
        : 'border-[#2F7A5B]/50 bg-[#2F7A5B]/10 text-[#2F7A5B]';
    case 'disputed':
    case 'rejected':
      return isDark
        ? 'border-[#B83B3B]/60 bg-[#B83B3B]/15 text-[#E06D6D]'
        : 'border-[#B83B3B]/50 bg-[#B83B3B]/10 text-[#B83B3B]';
    case 'under_review':
      return isDark
        ? 'border-[#8984D8]/60 bg-[#8984D8]/15 text-[#8984D8]'
        : 'border-[#514AA6]/50 bg-[#514AA6]/10 text-[#514AA6]';
    default:
      return isDark
        ? 'border-[#B7791F]/60 bg-[#B7791F]/15 text-[#E0A750]'
        : 'border-[#B7791F]/50 bg-[#B7791F]/10 text-[#B7791F]';
  }
}

export const IncidentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, snapshot, theme, signInDemo, confirmIncident, pushToast } = useApp();
  const isDark = theme === 'dark';
  const isSignedIn = Boolean(user && user.role !== 'guest');

  const [confirming, setConfirming] = useState(false);

  const surfaceCard = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const subtleCard = isDark
    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#E9E8E4] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';
  const accentText = isDark ? 'text-[#8984D8]' : 'text-[#514AA6]';

  const incident = useMemo(
    () => snapshot?.incidents.find((inc) => inc.id === id),
    [snapshot, id]
  );

  const locality = useMemo(
    () =>
      incident ? snapshot?.localities.find((l) => l.id === incident.localityId) : undefined,
    [snapshot, incident]
  );

  const zone = useMemo(
    () => (incident ? snapshot?.microZones.find((z) => z.id === incident.zoneId) : undefined),
    [snapshot, incident]
  );

  const linkedReports = useMemo(() => {
    if (!snapshot || !incident) return [];
    return snapshot.reports
      .filter((r) => r.incidentId === incident.id)
      .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt));
  }, [snapshot, incident]);

  const relatedGroups = useMemo(() => {
    if (!snapshot || !incident) return [];
    return snapshot.relatedGroups.filter((g) => g.incidentIds.includes(incident.id));
  }, [snapshot, incident]);

  const userAlreadyConfirmed = Boolean(
    user && incident?.confirmationUserIds.includes(user.id)
  );

  const handleConfirm = async () => {
    if (!incident) return;
    if (!isSignedIn) {
      pushToast({
        title: 'Sign in required',
        description: 'Choose a demonstration account to confirm an incident.',
        variant: 'error',
      });
      return;
    }
    setConfirming(true);
    try {
      const res = await confirmIncident(incident.id);
      if (res.alreadyConfirmed) {
        pushToast({
          title: 'Already confirmed by this account',
          description: 'Confirmation is strictly limited to one per account.',
          variant: 'default',
        });
      } else {
        pushToast({
          title: 'Confirmation recorded',
          description: `Thank you — ${incident.id} community confirmation count updated.`,
          variant: 'success',
        });
      }
    } catch (err) {
      pushToast({
        title: 'Unable to confirm incident',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    } finally {
      setConfirming(false);
    }
  };

  const handleCopyPublicSummary = async () => {
    if (!incident) return;
    const summaryText = [
      `AquaPulse Privacy-Safe Public Summary (Jabalpur Demo)`,
      `Incident: ${incident.id} — ${incident.title}`,
      `Status: ${incident.status.replace(/_/g, ' ').toUpperCase()}`,
      `Category: ${ISSUE_CATEGORY_LABELS[incident.category]}`,
      `Area: ${locality?.name ?? incident.localityId} (${zone?.label ?? incident.zoneId})`,
      `Counts: ${incident.distinctReporterIds.length} distinct reporting account(s), ${incident.acceptedReportIds.length} accepted report(s), ${incident.confirmationUserIds.length} community confirmation(s)`,
      `First observed: ${new Date(incident.firstObservedAt).toLocaleString()}`,
      `Last observed: ${new Date(incident.lastObservedAt).toLocaleString()}`,
      `Note: Private evidence, personal identifiers, and exact residential coordinates are excluded.`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summaryText);
      pushToast({
        title: 'Copied privacy-safe summary',
        description: 'Ready to share without personal identifiers or private attachments.',
        variant: 'success',
      });
    } catch {
      pushToast({
        title: 'Clipboard unavailable',
        description: 'Unable to access clipboard in this browser context.',
        variant: 'error',
      });
    }
  };

  if (!incident) {
    return (
      <WorkspaceShell
        mode="citizen"
        title="Incident Not Found"
        subtitle="The requested incident ID could not be located in local demonstration storage"
      >
        <div className={`rounded-2xl border p-6 space-y-4 ${surfaceCard}`}>
          <p className="text-sm">
            No incident matching <code className="font-tech">{id}</code> exists in the current
            IndexedDB snapshot.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/citizen/locality"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#514AA6] px-4 py-2 text-xs font-medium text-white ap-press"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to My Locality
            </Link>
            <Link
              to="/explore"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-medium ap-press ${
                isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
              }`}
            >
              Explore Jabalpur Map
            </Link>
          </div>
        </div>
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell
      mode="citizen"
      title={`${incident.id}: ${incident.title}`}
      subtitle={`${locality?.name ?? incident.localityId} · ${zone?.label ?? incident.zoneId}`}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/citizen/locality"
            className={`inline-flex items-center gap-1.5 text-xs font-medium ${accentText} hover:underline`}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Locality Overview
          </Link>

          <button
            type="button"
            onClick={() => void handleCopyPublicSummary()}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium ap-press ${surfaceCard}`}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Privacy-Safe Public Summary
          </button>
        </div>

        {/* Core Incident Card */}
        <section className={`rounded-2xl border p-6 space-y-5 ${surfaceCard}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-tech text-sm font-semibold">{incident.id}</span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-tech text-[11px] uppercase ${getIncidentBadgeClass(
                    incident.status,
                    isDark
                  )}`}
                >
                  {incident.status.replace(/_/g, ' ')}
                </span>
                <span className={`font-tech text-xs ${mutedText}`}>
                  {ISSUE_CATEGORY_LABELS[incident.category]}
                </span>
              </div>
              <h2 className="font-editorial text-xl font-medium">{incident.title}</h2>
              <p className={`text-xs flex items-center gap-1.5 ${mutedText}`}>
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {locality?.name ?? incident.localityId} ({locality?.postalCode}) ·{' '}
                {zone?.label ?? incident.zoneId}
                {incident.landmark ? ` · Coarse landmark: ${incident.landmark}` : ''}
              </p>
            </div>

            <div className={`text-xs space-y-1 text-right ${mutedText}`}>
              <p className="inline-flex items-center gap-1 font-tech">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Data updated: {new Date(incident.updatedAt).toLocaleString()}
              </p>
              <p className="font-tech text-[11px]">
                First observed: {new Date(incident.firstObservedAt).toLocaleString()}
              </p>
              <p className="font-tech text-[11px]">
                Last observed: {new Date(incident.lastObservedAt).toLocaleString()}
              </p>
            </div>
          </div>

          <p className="text-sm leading-relaxed">{incident.summary}</p>

          {/* Distinct Metrics Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className={`rounded-xl border p-3.5 ${subtleCard}`}>
              <p className={`text-[11px] font-tech uppercase tracking-wider ${mutedText}`}>
                Accepted Reports
              </p>
              <p className="font-tech text-2xl font-semibold mt-1">
                {incident.acceptedReportIds.length}
              </p>
              <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                Total submitted/accepted records
              </p>
            </div>

            <div className={`rounded-xl border p-3.5 ${subtleCard}`}>
              <p className={`text-[11px] font-tech uppercase tracking-wider ${mutedText}`}>
                Distinct Reporting Accounts
              </p>
              <p className="font-tech text-2xl font-semibold mt-1">
                {incident.distinctReporterIds.length}
              </p>
              <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                Revisions never inflate this count
              </p>
            </div>

            <div className={`rounded-xl border p-3.5 ${subtleCard}`}>
              <p className={`text-[11px] font-tech uppercase tracking-wider ${mutedText}`}>
                Community Confirmations
              </p>
              <p className="font-tech text-2xl font-semibold mt-1">
                {incident.confirmationUserIds.length}
              </p>
              <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                Unique one-per-account confirmations
              </p>
            </div>
          </div>

          {/* Grouping Rationale & Review Status */}
          <div className={`rounded-xl border p-4 space-y-2 text-xs ${subtleCard}`}>
            <p>
              <span className="font-semibold">Grouping Rationale: </span>
              {incident.groupingRationale}
            </p>
            {incident.reviewReason && (
              <p className="flex items-start gap-1.5">
                <ShieldCheck className={`h-4 w-4 shrink-0 mt-0.5 ${accentText}`} aria-hidden="true" />
                <span>
                  <span className="font-semibold">Reviewer Note: </span>
                  {incident.reviewReason}
                  {incident.reviewedAt
                    ? ` (${new Date(incident.reviewedAt).toLocaleString()})`
                    : ''}
                </span>
              </p>
            )}
          </div>

          {/* One-per-account Confirmation Action */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {!isSignedIn ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={mutedText}>Sign in to confirm this observation:</span>
                <button
                  type="button"
                  onClick={() => void signInDemo('demo-citizen-a')}
                  className="rounded-lg bg-[#514AA6] px-3 py-1.5 font-medium text-white ap-press"
                >
                  Use Citizen A
                </button>
                <button
                  type="button"
                  onClick={() => void signInDemo('demo-citizen-b')}
                  className={`rounded-lg border px-3 py-1.5 font-medium ap-press ${
                    isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                  }`}
                >
                  Use Citizen B
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={userAlreadyConfirmed || confirming}
                onClick={() => void handleConfirm()}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium ap-press ${
                  userAlreadyConfirmed
                    ? 'border border-[#2F7A5B]/50 bg-[#2F7A5B]/15 text-[#2F7A5B] dark:text-[#55B68D] cursor-default'
                    : 'bg-[#514AA6] text-white hover:bg-[#433C91]'
                }`}
              >
                {userAlreadyConfirmed ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Confirmed by your account ({user?.accountLabel})
                  </>
                ) : (
                  <>
                    <Hand className="h-4 w-4" aria-hidden="true" />
                    {confirming ? 'Recording…' : 'I experienced this too'}
                  </>
                )}
              </button>
            )}

            <Link
              to="/citizen/report"
              className={`text-xs font-medium underline underline-offset-4 ${accentText}`}
            >
              Submit your own detailed observation
            </Link>
          </div>
        </section>

        {/* Cross-Zone Suspected Correlations */}
        {relatedGroups.length > 0 && (
          <section className={`rounded-2xl border p-5 space-y-3 ${surfaceCard}`}>
            <div className="flex items-center gap-2 text-[#B7791F]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h3 className="font-editorial text-base font-medium text-current">
                Related Cross-Zone Cluster Candidate
              </h3>
            </div>
            {relatedGroups.map((group) => (
              <div key={group.id} className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${subtleCard}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{group.title}</span>
                  <span className="rounded-full border border-[#B7791F]/50 px-2 py-0.5 font-tech text-[10px] text-[#B7791F]">
                    {group.correlationLabel}
                  </span>
                </div>
                <p className={mutedText}>{group.rationale}</p>
                <p className="font-tech text-[11px]">
                  Zones: {group.zoneIds.join(', ')} · Deduplicated accounts:{' '}
                  {group.distinctAccountCount}
                </p>
              </div>
            ))}
          </section>
        )}

        {/* Linked Reports (Private Evidence Redacted) */}
        <section className={`rounded-2xl border p-5 space-y-4 ${surfaceCard}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className={`h-4 w-4 ${accentText}`} aria-hidden="true" />
              <h3 className="font-editorial text-lg font-medium">
                Linked Citizen Reports ({linkedReports.length})
              </h3>
            </div>
            <span className={`inline-flex items-center gap-1 text-[11px] font-tech ${mutedText}`}>
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Private evidence images redacted in shared incident view
            </span>
          </div>

          {linkedReports.length === 0 ? (
            <p className={`text-xs ${mutedText}`}>No linked reports recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {linkedReports.map((rep) => (
                <article
                  key={rep.id}
                  className={`rounded-xl border p-4 space-y-2 text-xs ${subtleCard}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-tech font-semibold">{rep.trackingId}</span>
                      <span className="font-medium">{rep.reporterAlias}</span>
                      <span className="rounded-full border border-current/25 px-2 py-0.5 font-tech text-[10px]">
                        {REPORT_STATUS_LABELS[rep.status]}
                      </span>
                      <span className={`font-tech text-[11px] ${mutedText}`}>
                        Rev #{rep.revisionCount}
                      </span>
                    </div>
                    <span className={`font-tech text-[11px] ${mutedText}`}>
                      {new Date(rep.observedAt).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed">{rep.description}</p>

                  {rep.evidenceIds.length > 0 && (
                    <p className={`inline-flex items-center gap-1.5 font-tech text-[11px] ${mutedText}`}>
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      {rep.evidenceIds.length} evidence attachment(s) on record — private media
                      redacted from public incident view (visible only to uploader &amp; assigned
                      administrators).
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </WorkspaceShell>
  );
};
