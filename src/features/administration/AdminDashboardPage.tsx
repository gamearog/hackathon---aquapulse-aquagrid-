import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDownUp,
  BarChart3,
  Bell,
  Clock,
  ClipboardCheck,
  Network,
  TrendingUp,
  Truck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '@/app/AppContext';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { ISSUE_CATEGORY_LABELS, REPORT_STATUS_LABELS } from '@/domain/schemas';
import {
  AdminAccessBoundary,
  STATUS_BADGE_STYLES,
  formatIsoDateTime,
} from './AdminGovernancePages';

type DateRangeKey = '24h' | '7d' | 'all';
type SortField =
  | 'zoneName'
  | 'reportsCount'
  | 'acceptedCount'
  | 'uniqueReporters'
  | 'openIncidents'
  | 'pendingReviews';

const ACCEPTED_STATUSES = new Set([
  'submitted',
  'corroborated',
  'under_review',
  'verified',
  'resolved',
]);

const PENDING_STATUSES = new Set(['submitted', 'corroborated', 'under_review']);

export const AdminDashboardPage: React.FC = () => {
  const {
    user,
    snapshot,
    theme,
    unreadNotifications,
    assignedZoneIdsForUser,
  } = useApp();
  const navigate = useNavigate();
  const isDark = theme === 'dark';

  const [dateRange, setDateRange] = useState<DateRangeKey>('7d');
  const [sortField, setSortField] = useState<SortField>('pendingReviews');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const cardClass = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const allowedZoneSet = useMemo(
    () => new Set(assignedZoneIdsForUser),
    [assignedZoneIdsForUser]
  );

  const scopedZones = useMemo(() => {
    if (!snapshot || !user) return [];
    if (user.role === 'coordinator') return snapshot.microZones;
    return snapshot.microZones.filter((z) => allowedZoneSet.has(z.id));
  }, [snapshot, user, allowedZoneSet]);

  const scopedReportsAllTime = useMemo(() => {
    if (!snapshot || !user) return [];
    if (user.role === 'coordinator') return snapshot.reports;
    return snapshot.reports.filter((r) => allowedZoneSet.has(r.zoneId));
  }, [snapshot, user, allowedZoneSet]);

  const scopedIncidentsAllTime = useMemo(() => {
    if (!snapshot || !user) return [];
    if (user.role === 'coordinator') return snapshot.incidents;
    return snapshot.incidents.filter((i) => allowedZoneSet.has(i.zoneId));
  }, [snapshot, user, allowedZoneSet]);

  const referenceAnchorMs = useMemo(() => {
    if (!snapshot) return Date.now();
    const snapMs = Date.parse(snapshot.lastUpdatedAt) || 0;
    const latestReportMs = scopedReportsAllTime.reduce(
      (max, r) => Math.max(max, Date.parse(r.createdAt) || 0),
      0
    );
    return Math.max(snapMs, latestReportMs) || Date.now();
  }, [snapshot, scopedReportsAllTime]);

  const filteredReports = useMemo(() => {
    if (dateRange === 'all') return scopedReportsAllTime;
    const hours = dateRange === '24h' ? 24 : 24 * 7;
    const cutoff = referenceAnchorMs - hours * 3600 * 1000;
    return scopedReportsAllTime.filter((r) => (Date.parse(r.createdAt) || 0) >= cutoff);
  }, [scopedReportsAllTime, dateRange, referenceAnchorMs]);

  const filteredIncidents = useMemo(() => {
    if (dateRange === 'all') return scopedIncidentsAllTime;
    const hours = dateRange === '24h' ? 24 : 24 * 7;
    const cutoff = referenceAnchorMs - hours * 3600 * 1000;
    return scopedIncidentsAllTime.filter(
      (i) => (Date.parse(i.lastObservedAt) || Date.parse(i.createdAt) || 0) >= cutoff
    );
  }, [scopedIncidentsAllTime, dateRange, referenceAnchorMs]);

  const kpis = useMemo(() => {
    const newReports = filteredReports.filter(
      (r) => r.status === 'submitted' || r.status === 'corroborated'
    ).length;
    const acceptedList = filteredReports.filter((r) =>
      ACCEPTED_STATUSES.has(r.status)
    );
    const acceptedReports = acceptedList.length;
    const uniqueAccounts = new Set(acceptedList.map((r) => r.reporterId)).size;
    const openIncidents = filteredIncidents.filter(
      (i) => i.status !== 'resolved' && i.status !== 'rejected'
    ).length;
    const pendingReviews = filteredReports.filter((r) =>
      PENDING_STATUSES.has(r.status)
    ).length;

    return {
      newReports,
      acceptedReports,
      uniqueAccounts,
      openIncidents,
      pendingReviews,
    };
  }, [filteredReports, filteredIncidents]);

  const zoneRows = useMemo(() => {
    const rows = scopedZones.map((zone) => {
      const zoneReports = filteredReports.filter((r) => r.zoneId === zone.id);
      const zoneIncidents = filteredIncidents.filter((i) => i.zoneId === zone.id);
      const acceptedCount = zoneReports.filter((r) =>
        ACCEPTED_STATUSES.has(r.status)
      ).length;
      const uniqueReporters = new Set(zoneReports.map((r) => r.reporterId)).size;
      const openIncidents = zoneIncidents.filter(
        (i) => i.status !== 'resolved' && i.status !== 'rejected'
      ).length;
      const pendingReviews = zoneReports.filter((r) =>
        PENDING_STATUSES.has(r.status)
      ).length;

      let statusLabel: 'Action Needed' | 'Verified' | 'Nominal' = 'Nominal';
      if (pendingReviews > 0) statusLabel = 'Action Needed';
      else if (zoneIncidents.some((i) => i.status === 'verified')) statusLabel = 'Verified';

      return {
        zoneId: zone.id,
        zoneName: zone.name,
        localityId: zone.localityId,
        reportsCount: zoneReports.length,
        acceptedCount,
        uniqueReporters,
        openIncidents,
        pendingReviews,
        statusLabel,
      };
    });

    rows.sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortField === 'zoneName') {
        return a.zoneName.localeCompare(b.zoneName) * mul;
      }
      return (a[sortField] - b[sortField]) * mul;
    });

    return rows;
  }, [scopedZones, filteredReports, filteredIncidents, sortField, sortDir]);

  const pendingActionReports = useMemo(() => {
    return scopedReportsAllTime
      .filter((r) => PENDING_STATUSES.has(r.status))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 6);
  }, [scopedReportsAllTime]);

  const trendChartData = useMemo(() => {
    const byZone = scopedZones.slice(0, 8).map((z) => {
      const zReports = filteredReports.filter((r) => r.zoneId === z.id);
      return {
        zone: z.name.length > 14 ? `${z.name.slice(0, 12)}…` : z.name,
        Accepted: zReports.filter((r) => ACCEPTED_STATUSES.has(r.status)).length,
        Pending: zReports.filter((r) => PENDING_STATUSES.has(r.status)).length,
      };
    });
    return byZone;
  }, [scopedZones, filteredReports]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'zoneName' ? 'asc' : 'desc');
    }
  };

  const zoneNameLookup = useMemo(
    () => new Map((snapshot?.microZones ?? []).map((z) => [z.id, z.name])),
    [snapshot]
  );

  return (
    <AdminAccessBoundary
      title="Water intelligence, locality by locality"
      subtitle="Scoped operational command, report verification, and municipal planning simulations"
    >
      <div className="space-y-6">
        {/* Header Strip: Assigned zone tags, date range selector, freshness, unread badge */}
        <section
          aria-label="Operations filter and freshness strip"
          className={`rounded-2xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${cardClass}`}
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
                {user?.role === 'coordinator' ? 'Citywide Scope:' : 'Assigned Zones:'}
              </span>
              {scopedZones.slice(0, 6).map((z) => (
                <span
                  key={z.id}
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    isDark
                      ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                      : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                  }`}
                >
                  {z.name}
                </span>
              ))}
              {scopedZones.length > 6 && (
                <span className={`font-tech text-xs ${mutedText}`}>
                  +{scopedZones.length - 6} more zones
                </span>
              )}
            </div>
            <div className={`flex flex-wrap items-center gap-4 text-xs ${mutedText}`}>
              <span className="inline-flex items-center gap-1.5 font-tech tabular-nums">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Freshness: {snapshot ? formatIsoDateTime(snapshot.lastUpdatedAt) : '—'}
              </span>
              <Link
                to="/admin/notifications"
                className="inline-flex items-center gap-1.5 font-medium text-[#514AA6] dark:text-[#8984D8] hover:underline"
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-tech tabular-nums">{unreadNotifications.length}</span> unread alerts
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-1.5 self-start lg:self-center" role="group" aria-label="Time window filter">
            {(['24h', '7d', 'all'] as const).map((range) => {
              const active = dateRange === range;
              return (
                <button
                  key={range}
                  type="button"
                  onClick={() => setDateRange(range)}
                  aria-pressed={active}
                  className={`rounded-lg border px-3 py-1.5 font-tech text-xs uppercase tracking-wider ap-press ${
                    active
                      ? 'border-[#514AA6] bg-[#514AA6] text-white dark:border-[#8984D8] dark:bg-[#8984D8] dark:text-[#111214]'
                      : isDark
                        ? 'border-[#34363C] bg-[#28292E] text-[#AEAFB5] hover:text-[#F4F3EF]'
                        : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#62646C] hover:text-[#17181B]'
                  }`}
                >
                  {range === 'all' ? 'All' : range}
                </button>
              );
            })}
          </div>
        </section>

        {/* 5 KPI Cards */}
        <section aria-label="Key operational indicators" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'New Reports', value: kpis.newReports, note: 'Submitted & corroborated' },
            { label: 'Accepted Reports', value: kpis.acceptedReports, note: 'Non-rejected pipeline' },
            { label: 'Unique Reporters', value: kpis.uniqueAccounts, note: 'Distinct accounts' },
            { label: 'Open Incidents', value: kpis.openIncidents, note: 'Active local clusters' },
            { label: 'Pending Reviews', value: kpis.pendingReviews, note: 'Awaiting decision' },
          ].map((item) => (
            <div key={item.label} className={`rounded-2xl border p-5 ${cardClass}`}>
              <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
                {item.label}
              </p>
              <p className="mt-2 text-3xl font-semibold">
                <AnimatedNumber value={item.value} />
              </p>
              <p className={`mt-1 text-xs ${mutedText}`}>{item.note}</p>
            </div>
          ))}
        </section>

        {/* Main Grid: Assigned Locality Table + Action Queue */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <section className={`rounded-2xl border p-6 xl:col-span-2 ${cardClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-inherit">
              <div>
                <h2 className="font-editorial text-xl font-medium">Assigned Locality Matrix</h2>
                <p className={`text-xs ${mutedText}`}>
                  Click any micro-zone row to inspect locality registry metadata and per-zone reports.
                </p>
              </div>
              <Link
                to="/admin/localities"
                className="text-xs font-medium text-[#514AA6] dark:text-[#8984D8] hover:underline"
              >
                Full Registry
              </Link>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className={`border-b border-inherit font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
                    {(
                      [
                        ['zoneName', 'Zone'],
                        ['reportsCount', 'Reports'],
                        ['acceptedCount', 'Accepted'],
                        ['uniqueReporters', 'Unique Reporters'],
                        ['openIncidents', 'Open Incidents'],
                        ['pendingReviews', 'Pending Reviews'],
                      ] as Array<[SortField, string]>
                    ).map(([field, label]) => (
                      <th key={field} scope="col" className="py-2.5 pr-3">
                        <button
                          type="button"
                          onClick={() => handleSort(field)}
                          className="inline-flex items-center gap-1 hover:text-[#514AA6] dark:hover:text-[#8984D8]"
                        >
                          <span>{label}</span>
                          <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </th>
                    ))}
                    <th scope="col" className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-inherit">
                  {zoneRows.map((row) => (
                    <tr
                      key={row.zoneId}
                      onClick={() => navigate(`/admin/localities/${row.localityId}`)}
                      className={`cursor-pointer transition-colors ${
                        isDark ? 'hover:bg-[#28292E]/70' : 'hover:bg-[#E9E8E4]/60'
                      }`}
                    >
                      <td className="py-3 pr-3 font-medium">
                        <Link
                          to={`/admin/localities/${row.localityId}`}
                          onClick={(e) => e.stopPropagation()}
                          className="hover:underline"
                        >
                          {row.zoneName}
                        </Link>
                      </td>
                      <td className="py-3 pr-3 font-tech tabular-nums">{row.reportsCount}</td>
                      <td className="py-3 pr-3 font-tech tabular-nums">{row.acceptedCount}</td>
                      <td className="py-3 pr-3 font-tech tabular-nums">{row.uniqueReporters}</td>
                      <td className="py-3 pr-3 font-tech tabular-nums">{row.openIncidents}</td>
                      <td className="py-3 pr-3 font-tech tabular-nums">{row.pendingReviews}</td>
                      <td className="py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 font-tech text-[10px] uppercase ${
                            row.statusLabel === 'Action Needed'
                              ? 'border-[#B7791F]/40 bg-[#B7791F]/10 text-[#975A16] dark:border-[#D99B38]/40 dark:text-[#D99B38]'
                              : row.statusLabel === 'Verified'
                                ? 'border-[#228B5A]/40 bg-[#228B5A]/10 text-[#1E724A] dark:border-[#34B37B]/40 dark:text-[#34B37B]'
                                : isDark
                                  ? 'border-[#34363C] text-[#AEAFB5]'
                                  : 'border-[#D9D9D5] text-[#62646C]'
                          }`}
                        >
                          {row.statusLabel}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Action Queue Panel */}
          <section className={`rounded-2xl border p-6 flex flex-col justify-between ${cardClass}`}>
            <div>
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-inherit">
                <div className="flex items-center gap-2">
                  <ClipboardCheck
                    className="h-5 w-5 text-[#514AA6] dark:text-[#8984D8]"
                    aria-hidden="true"
                  />
                  <h2 className="font-editorial text-xl font-medium">Action Queue</h2>
                </div>
                <Link
                  to="/admin/verification"
                  className="text-xs font-medium text-[#514AA6] dark:text-[#8984D8] hover:underline"
                >
                  Open Inbox
                </Link>
              </div>

              {pendingActionReports.length === 0 ? (
                <p className={`py-8 text-center text-sm ${mutedText}`}>
                  All reports in your assigned scope have been verified or resolved.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {pendingActionReports.map((rep) => (
                    <li
                      key={rep.id}
                      className={`rounded-xl border p-3 ${
                        isDark
                          ? 'border-[#34363C] bg-[#28292E]/50'
                          : 'border-[#D9D9D5] bg-[#F4F3EF]/70'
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
                        {ISSUE_CATEGORY_LABELS[rep.category]} · {zoneNameLookup.get(rep.zoneId) ?? rep.zoneId}
                      </p>
                      <p className={`mt-0.5 text-xs line-clamp-2 ${mutedText}`}>
                        {rep.description}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className={`font-tech text-[10px] ${mutedText}`}>
                          {rep.reporterAlias}
                        </span>
                        <Link
                          to={`/admin/verification?reportId=${rep.id}`}
                          className="text-xs font-medium text-[#514AA6] dark:text-[#8984D8] hover:underline"
                        >
                          Review →
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {unreadNotifications.length > 0 && (
              <div className="mt-4 pt-4 border-t border-inherit">
                <p className={`font-tech text-[10px] uppercase tracking-wider ${mutedText}`}>
                  Latest Unread Notification
                </p>
                <p className="mt-1 text-xs font-medium">{unreadNotifications[0].title}</p>
                <Link
                  to={unreadNotifications[0].targetRoute}
                  className="mt-1 inline-block text-xs font-medium text-[#514AA6] dark:text-[#8984D8] hover:underline"
                >
                  Jump to alert target →
                </Link>
              </div>
            )}
          </section>
        </div>

        {/* Bottom Row: Compact Recharts Bar Trend + Planning Module Quick Links */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className={`rounded-2xl border p-6 lg:col-span-2 ${cardClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-editorial text-lg font-medium">
                  Zone Report Volume (Accepted vs Pending)
                </h2>
                <p className={`text-xs ${mutedText}`}>
                  Observed & verified report distribution across scoped micro-zones ({dateRange.toUpperCase()} window).
                </p>
              </div>
              <Link
                to="/admin/analytics"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#514AA6] dark:text-[#8984D8] hover:underline"
              >
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                Full Analytics
              </Link>
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={isDark ? '#34363C' : '#D9D9D5'}
                  />
                  <XAxis
                    dataKey="zone"
                    tick={{ fontSize: 11, fill: isDark ? '#AEAFB5' : '#62646C' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: isDark ? '#AEAFB5' : '#62646C' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#1B1C20' : '#FFFFFF',
                      borderColor: isDark ? '#34363C' : '#D9D9D5',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="Accepted"
                    fill={isDark ? '#8984D8' : '#514AA6'}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar dataKey="Pending" fill="#D99B38" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className={`rounded-2xl border p-6 space-y-3 ${cardClass}`}>
            <h2 className="font-editorial text-lg font-medium">Decision Support Modules</h2>
            <p className={`text-xs ${mutedText}`}>
              Synthetic planning tools labeled separately from observed civic reports.
            </p>
            <div className="space-y-2.5 pt-1">
              {[
                {
                  to: '/admin/network',
                  title: 'Synthetic Digital Twin',
                  desc: 'Simulate pipe disruptions & node shortfalls',
                  icon: Network,
                },
                {
                  to: '/admin/allocation',
                  title: 'Tanker Allocation Engine',
                  desc: 'Priority vs Equitable whole-trip planner',
                  icon: Truck,
                },
                {
                  to: '/admin/forecast',
                  title: 'Demand Forecasting',
                  desc: '365-day synthetic Ridge vs 7-day MA',
                  icon: TrendingUp,
                },
                {
                  to: '/admin/analytics',
                  title: 'Full Analytics & Tables',
                  desc: 'Charts + keyboard-accessible data tables',
                  icon: BarChart3,
                },
              ].map((mod) => {
                const Icon = mod.icon;
                return (
                  <Link
                    key={mod.to}
                    to={mod.to}
                    className={`flex items-center gap-3 rounded-xl border p-3 transition-colors ap-press ${
                      isDark
                        ? 'border-[#34363C] bg-[#28292E]/50 hover:border-[#8984D8]'
                        : 'border-[#D9D9D5] bg-[#F4F3EF]/70 hover:border-[#514AA6]'
                    }`}
                  >
                    <Icon
                      className="h-4 w-4 shrink-0 text-[#514AA6] dark:text-[#8984D8]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold">{mod.title}</p>
                      <p className={`text-[11px] truncate ${mutedText}`}>{mod.desc}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </AdminAccessBoundary>
  );
};
