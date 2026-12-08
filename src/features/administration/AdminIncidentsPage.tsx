import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, GitBranch, Layers } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import type { IncidentStatus, IssueCategory, ReviewRecord } from '@/domain/entities';
import {
  ISSUE_CATEGORIES,
  ISSUE_CATEGORY_LABELS,
  adminReviewSchema,
} from '@/domain/schemas';
import {
  AdminAccessBoundary,
  STATUS_BADGE_STYLES,
  formatIsoDateTime,
} from './AdminGovernancePages';

export const AdminIncidentsPage: React.FC = () => {
  const {
    user,
    snapshot,
    assignedZoneIdsForUser,
    reviewTarget,
    pushToast,
    theme,
  } = useApp();
  const isDark = theme === 'dark';

  const [statusFilter, setStatusFilter] = useState<'all' | IncidentStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | IssueCategory>('all');
  const [search, setSearch] = useState('');
  const [incidentReasons, setIncidentReasons] = useState<Record<string, string>>({});
  const [groupReasons, setGroupReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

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

  const scopedIncidents = useMemo(() => {
    if (!snapshot || !user) return [];
    const base =
      user.role === 'coordinator'
        ? snapshot.incidents
        : snapshot.incidents.filter((inc) => allowedZoneSet.has(inc.zoneId));

    const q = search.trim().toLowerCase();
    return base
      .filter((inc) => {
        if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
        if (categoryFilter !== 'all' && inc.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          inc.id.toLowerCase().includes(q) ||
          inc.title.toLowerCase().includes(q) ||
          inc.summary.toLowerCase().includes(q) ||
          (zoneLookup.get(inc.zoneId)?.name ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Date.parse(b.lastObservedAt) - Date.parse(a.lastObservedAt));
  }, [snapshot, user, allowedZoneSet, statusFilter, categoryFilter, search, zoneLookup]);

  const scopedRelatedGroups = useMemo(() => {
    if (!snapshot || !user) return [];
    if (user.role === 'coordinator') return snapshot.relatedGroups;
    return snapshot.relatedGroups.filter((g) =>
      g.zoneIds.some((zId) => allowedZoneSet.has(zId))
    );
  }, [snapshot, user, allowedZoneSet]);

  const submitReview = async (
    targetType: ReviewRecord['targetType'],
    targetId: string,
    decision: ReviewRecord['decision'],
    reason: string
  ) => {
    const parsed = adminReviewSchema.safeParse({
      targetType,
      targetId,
      decision,
      reason,
    });
    if (!parsed.success) {
      pushToast({
        title: 'Review reason required',
        description: parsed.error.issues[0]?.message ?? 'Enter at least 5 characters.',
        variant: 'error',
      });
      return;
    }

    setBusyId(targetId);
    try {
      await reviewTarget(parsed.data);
      pushToast({
        title: `Recorded ${decision} for ${targetId}`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Review action failed',
        description: err instanceof Error ? err.message : 'Unable to save review.',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminAccessBoundary
      title="Local Incidents & Cross-Zone Correlations"
      subtitle="Micro-zone incident triage alongside non-merged cross-zone candidate correlations"
    >
      <div className="space-y-6">
        {/* Cross-Zone Related Incident Groups Panel */}
        <section
          aria-label="Cross-Zone Related Incident Groups"
          className={`rounded-2xl border p-6 ${cardClass}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-inherit">
            <div className="flex items-center gap-2">
              <GitBranch
                className="h-5 w-5 text-[#514AA6] dark:text-[#8984D8]"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-editorial text-xl font-medium">
                  Cross-Zone Related Incident Groups
                </h2>
                <p className={`text-xs ${mutedText}`}>
                  Separate micro-zone incidents are never auto-merged. Candidate correlations are flagged here with deduplicated account counts.
                </p>
              </div>
            </div>
            <span className="rounded-full border border-[#B7791F]/40 bg-[#B7791F]/10 px-3 py-1 font-tech text-[11px] font-medium text-[#975A16] dark:border-[#D99B38]/40 dark:text-[#D99B38]">
              Suspected correlation — not confirmed shared cause
            </span>
          </div>

          {scopedRelatedGroups.length === 0 ? (
            <p className={`py-6 text-sm ${mutedText}`}>
              No active multi-zone candidate correlations detected within the current matching window.
              When compatible active incidents appear in 2 or more micro-zones, a candidate group appears here automatically.
            </p>
          ) : (
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {scopedRelatedGroups.map((group) => {
                const reasonValue = groupReasons[group.id] ?? '';
                return (
                  <article
                    key={group.id}
                    className={`rounded-xl border p-4 space-y-3 ${
                      isDark
                        ? 'border-[#34363C] bg-[#28292E]/60'
                        : 'border-[#D9D9D5] bg-[#F4F3EF]/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-full border border-[#B7791F]/40 bg-[#B7791F]/10 px-2.5 py-0.5 font-tech text-[10px] font-semibold text-[#975A16] dark:border-[#D99B38]/40 dark:text-[#D99B38]">
                          {group.correlationLabel}
                        </span>
                        <h3 className="mt-1.5 text-sm font-semibold">{group.title}</h3>
                      </div>
                      <span className="rounded-md border border-inherit px-2 py-0.5 font-tech text-[10px] uppercase">
                        {group.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <p className={`text-xs leading-relaxed ${mutedText}`}>{group.rationale}</p>

                    <div className="flex flex-wrap items-center gap-2 font-tech text-xs tabular-nums">
                      <span className="rounded-md border border-inherit px-2 py-0.5">
                        Deduplicated accounts: {group.distinctAccountCount}
                      </span>
                      <span className="rounded-md border border-inherit px-2 py-0.5">
                        Member incidents: {group.incidentIds.join(', ')}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {group.zoneIds.map((zId) => (
                        <span
                          key={zId}
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] ${
                            isDark
                              ? 'border-[#34363C] bg-[#1B1C20]'
                              : 'border-[#D9D9D5] bg-[#FFFFFF]'
                          }`}
                        >
                          {zoneLookup.get(zId)?.name ?? zId}
                        </span>
                      ))}
                    </div>

                    {group.reviewReason && (
                      <p className={`text-xs italic ${mutedText}`}>
                        Last review ({group.reviewedBy}): {group.reviewReason}
                      </p>
                    )}

                    <div className="pt-2 border-t border-inherit space-y-2">
                      <label htmlFor={`group-reason-${group.id}`} className="sr-only">
                        Review rationale for {group.title}
                      </label>
                      <input
                        id={`group-reason-${group.id}`}
                        type="text"
                        value={reasonValue}
                        onChange={(e) =>
                          setGroupReasons((prev) => ({
                            ...prev,
                            [group.id]: e.target.value,
                          }))
                        }
                        placeholder="Mandatory rationale (min 5 chars) to confirm or dismiss correlation..."
                        className={`w-full rounded-lg border px-3 py-1.5 text-xs ${
                          isDark
                            ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
                            : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]'
                        }`}
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyId === group.id}
                          onClick={() =>
                            void submitReview(
                              'related_group',
                              group.id,
                              'verify',
                              reasonValue
                            )
                          }
                          className="rounded-lg bg-[#514AA6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#433C91] disabled:opacity-40 dark:bg-[#8984D8] dark:text-[#111214] ap-press"
                        >
                          Mark Reviewed Correlated
                        </button>
                        <button
                          type="button"
                          disabled={busyId === group.id}
                          onClick={() =>
                            void submitReview(
                              'related_group',
                              group.id,
                              'reject',
                              reasonValue
                            )
                          }
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                            isDark
                              ? 'border-[#34363C] hover:bg-[#1B1C20]'
                              : 'border-[#D9D9D5] hover:bg-[#FFFFFF]'
                          }`}
                        >
                          Dismiss Correlation
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Local Scoped Incidents List */}
        <section className={`rounded-2xl border p-6 ${cardClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-inherit">
            <div className="flex items-center gap-2">
              <ClipboardList
                className="h-5 w-5 text-[#514AA6] dark:text-[#8984D8]"
                aria-hidden="true"
              />
              <h2 className="font-editorial text-xl font-medium">
                Local Micro-Zone Incidents ({scopedIncidents.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="inc-search" className="sr-only">
                Search incidents
              </label>
              <input
                id="inc-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, title, zone..."
                className={`rounded-lg border px-3 py-1.5 text-xs ${
                  isDark
                    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                }`}
              />
              <select
                aria-label="Filter incident status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | IncidentStatus)
                }
                className={`rounded-lg border px-3 py-1.5 text-xs ${
                  isDark
                    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                }`}
              >
                <option value="all">All statuses</option>
                <option value="unverified">Unverified</option>
                <option value="under_review">Under review</option>
                <option value="verified">Verified</option>
                <option value="disputed">Disputed</option>
                <option value="resolved">Resolved</option>
                <option value="rejected">Rejected</option>
              </select>
              <select
                aria-label="Filter incident category"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as 'all' | IssueCategory)
                }
                className={`rounded-lg border px-3 py-1.5 text-xs ${
                  isDark
                    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                }`}
              >
                <option value="all">All categories</option>
                {ISSUE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {ISSUE_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {scopedIncidents.length === 0 ? (
            <p className={`py-8 text-center text-sm ${mutedText}`}>
              No incidents match the active filters within your assigned scope.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {scopedIncidents.map((inc) => {
                const zoneName = zoneLookup.get(inc.zoneId)?.name ?? inc.zoneId;
                const reasonVal = incidentReasons[inc.id] ?? '';
                const firstReportId = inc.reportIds[0];

                return (
                  <article
                    key={inc.id}
                    className={`rounded-xl border p-4 space-y-3 ${
                      isDark
                        ? 'border-[#34363C] bg-[#28292E]/50'
                        : 'border-[#D9D9D5] bg-[#F4F3EF]/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-tech text-xs font-semibold text-[#514AA6] dark:text-[#8984D8]">
                            {inc.id}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 font-tech text-[10px] uppercase ${STATUS_BADGE_STYLES[inc.status]}`}
                          >
                            {inc.status.replace(/_/g, ' ')}
                          </span>
                          <span className={`font-tech text-xs ${mutedText}`}>
                            {zoneName} · {ISSUE_CATEGORY_LABELS[inc.category]}
                          </span>
                        </div>
                        <h3 className="mt-1 text-base font-semibold">{inc.title}</h3>
                      </div>

                      {firstReportId && (
                        <Link
                          to={`/admin/verification?reportId=${firstReportId}`}
                          className="text-xs font-medium text-[#514AA6] dark:text-[#8984D8] hover:underline"
                        >
                          Verify Reports →
                        </Link>
                      )}
                    </div>

                    <p className={`text-xs leading-relaxed ${mutedText}`}>{inc.summary}</p>

                    <div className={`flex flex-wrap items-center gap-3 font-tech text-[11px] tabular-nums ${mutedText}`}>
                      <span className="inline-flex items-center gap-1">
                        <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                        Accepted reports: {inc.acceptedReportIds.length}
                      </span>
                      <span>Distinct accounts: {inc.distinctReporterIds.length}</span>
                      <span>Confirmations: {inc.confirmationUserIds.length}</span>
                      <span>Last observed: {formatIsoDateTime(inc.lastObservedAt)}</span>
                    </div>

                    <p className={`text-xs ${mutedText}`}>
                      <strong>Grouping rationale:</strong> {inc.groupingRationale}
                    </p>

                    {inc.reviewReason && (
                      <p className={`text-xs italic ${mutedText}`}>
                        Review note ({inc.reviewedBy ?? 'admin'}): {inc.reviewReason}
                      </p>
                    )}

                    <div className="pt-2 border-t border-inherit flex flex-col sm:flex-row gap-2">
                      <label htmlFor={`inc-reason-${inc.id}`} className="sr-only">
                        Review reason for {inc.id}
                      </label>
                      <input
                        id={`inc-reason-${inc.id}`}
                        type="text"
                        value={reasonVal}
                        onChange={(e) =>
                          setIncidentReasons((prev) => ({
                            ...prev,
                            [inc.id]: e.target.value,
                          }))
                        }
                        placeholder="Mandatory review reason (min 5 chars)..."
                        className={`flex-1 rounded-lg border px-3 py-1.5 text-xs ${
                          isDark
                            ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
                            : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]'
                        }`}
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['verify', 'Verify'],
                            ['dispute', 'Dispute'],
                            ['resolve', 'Resolve'],
                          ] as Array<[ReviewRecord['decision'], string]>
                        ).map(([dec, label]) => (
                          <button
                            key={dec}
                            type="button"
                            disabled={busyId === inc.id}
                            onClick={() =>
                              void submitReview('incident', inc.id, dec, reasonVal)
                            }
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ap-press disabled:opacity-40 ${
                              isDark
                                ? 'border-[#34363C] bg-[#1B1C20] hover:bg-[#28292E]'
                                : 'border-[#D9D9D5] bg-[#FFFFFF] hover:bg-[#E9E8E4]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AdminAccessBoundary>
  );
};
