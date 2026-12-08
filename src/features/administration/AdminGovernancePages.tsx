import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  FileText,
  Network,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Truck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import type { IncidentStatus, ReportStatus } from '@/domain/entities';

export const STATUS_BADGE_STYLES: Record<ReportStatus | IncidentStatus, string> = {
  submitted: 'border-[#514AA6]/40 bg-[#514AA6]/10 text-[#514AA6] dark:border-[#8984D8]/40 dark:bg-[#8984D8]/15 dark:text-[#8984D8]',
  corroborated: 'border-[#514AA6]/40 bg-[#514AA6]/15 text-[#514AA6] dark:border-[#8984D8]/40 dark:bg-[#8984D8]/20 dark:text-[#8984D8]',
  unverified: 'border-[#B7791F]/40 bg-[#B7791F]/10 text-[#975A16] dark:border-[#D99B38]/40 dark:bg-[#D99B38]/15 dark:text-[#D99B38]',
  under_review: 'border-[#B7791F]/40 bg-[#B7791F]/10 text-[#975A16] dark:border-[#D99B38]/40 dark:bg-[#D99B38]/15 dark:text-[#D99B38]',
  verified: 'border-[#228B5A]/40 bg-[#228B5A]/10 text-[#1E724A] dark:border-[#34B37B]/40 dark:bg-[#34B37B]/15 dark:text-[#34B37B]',
  resolved: 'border-[#228B5A]/40 bg-[#228B5A]/15 text-[#1E724A] dark:border-[#34B37B]/40 dark:bg-[#34B37B]/20 dark:text-[#34B37B]',
  disputed: 'border-[#B83B3B]/40 bg-[#B83B3B]/10 text-[#9E2F2F] dark:border-[#DC5858]/40 dark:bg-[#DC5858]/15 dark:text-[#DC5858]',
  rejected: 'border-[#B83B3B]/40 bg-[#B83B3B]/15 text-[#9E2F2F] dark:border-[#DC5858]/40 dark:bg-[#DC5858]/20 dark:text-[#DC5858]',
  expired: 'border-[#62646C]/40 bg-[#62646C]/10 text-[#62646C] dark:border-[#AEAFB5]/30 dark:bg-[#AEAFB5]/10 dark:text-[#AEAFB5]',
};

export function formatIsoDateTime(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  return new Date(ms).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AdminAccessBoundary: React.FC<{
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => {
  const { user, demoProfiles, signInDemo, snapshot, loading, theme, assignedZoneIdsForUser } =
    useApp();
  const isDark = theme === 'dark';

  const cardClass = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  if (loading || !snapshot) {
    return (
      <WorkspaceShell mode="admin" title={title} subtitle={subtitle}>
        <div className={`rounded-2xl border p-8 ${cardClass}`}>
          <p className={`text-sm ${mutedText}`}>Loading AquaPulse workspace snapshot...</p>
        </div>
      </WorkspaceShell>
    );
  }

  if (!user || (user.role !== 'admin' && user.role !== 'coordinator')) {
    const adminProfiles = demoProfiles.filter(
      (p) => p.role === 'admin' || p.role === 'coordinator'
    );
    return (
      <WorkspaceShell mode="admin" title={title} subtitle={subtitle}>
        <section
          aria-label="Administration access boundary"
          className={`rounded-2xl border p-6 sm:p-8 max-w-3xl ${cardClass}`}
        >
          <div className="flex items-start gap-3">
            <ShieldAlert
              className={`h-6 w-6 shrink-0 mt-0.5 ${isDark ? 'text-[#8984D8]' : 'text-[#514AA6]'}`}
              aria-hidden="true"
            />
            <div>
              <span className="font-tech text-[11px] uppercase tracking-wider text-[#514AA6] dark:text-[#8984D8]">
                Access Boundary · Role Required
              </span>
              <h2 className="mt-1 font-editorial text-2xl font-medium">
                Administration views require an assigned Locality Admin or City Coordinator role
              </h2>
              <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                You are currently browsing as{' '}
                <strong className={isDark ? 'text-[#F4F3EF]' : 'text-[#17181B]'}>
                  {user ? user.accountLabel : 'Guest (Read-only)'}
                </strong>
                . Per Thesis Section 05, citizen and guest accounts cannot access operational review queues,
                zone-scoped triage, or governance actions. Switch to a demonstration administrator account
                below to inspect this workspace.
              </p>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                {adminProfiles.map((prof) => (
                  <button
                    key={prof.id}
                    type="button"
                    onClick={() => void signInDemo(prof.id)}
                    className={`rounded-xl border p-4 text-left transition-colors ap-press ${
                      isDark
                        ? 'border-[#34363C] bg-[#28292E] hover:border-[#8984D8]'
                        : 'border-[#D9D9D5] bg-[#F4F3EF] hover:border-[#514AA6]'
                    }`}
                  >
                    <p className="font-tech text-[10px] uppercase tracking-wider text-[#514AA6] dark:text-[#8984D8]">
                      {prof.role === 'coordinator' ? 'Citywide Coordinator' : 'Scoped Admin'}
                    </p>
                    <p className="mt-1 text-sm font-semibold">{prof.accountLabel}</p>
                    <p className={`mt-0.5 text-xs ${mutedText}`}>{prof.alias}</p>
                    <p className={`mt-2 font-tech text-[11px] ${mutedText}`}>
                      {prof.role === 'coordinator'
                        ? 'All Jabalpur micro-zones'
                        : `${prof.assignedZoneIds.length} assigned zones`}
                    </p>
                  </button>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  to="/citizen/copilot"
                  className={`rounded-lg border px-4 py-2 text-xs font-medium ap-press ${
                    isDark
                      ? 'border-[#34363C] hover:bg-[#28292E]'
                      : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
                  }`}
                >
                  Return to Citizen Copilot
                </Link>
                <Link
                  to="/explore"
                  className={`rounded-lg border px-4 py-2 text-xs font-medium ap-press ${
                    isDark
                      ? 'border-[#34363C] hover:bg-[#28292E]'
                      : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
                  }`}
                >
                  Open Jabalpur Explorer
                </Link>
              </div>
            </div>
          </div>
        </section>
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell mode="admin" title={title} subtitle={subtitle}>
      <div
        className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
          isDark
            ? 'border-[#34363C] bg-[#1B1C20] text-[#AEAFB5]'
            : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#62646C]'
        }`}
      >
        <div className="flex items-center gap-2">
          <ShieldCheck
            className={`h-4 w-4 shrink-0 ${isDark ? 'text-[#8984D8]' : 'text-[#514AA6]'}`}
            aria-hidden="true"
          />
          {user.role === 'admin' ? (
            <span>
              <strong className={isDark ? 'text-[#F4F3EF]' : 'text-[#17181B]'}>
                Scoped Demo View:
              </strong>{' '}
              showing assigned zones only ({assignedZoneIdsForUser.length} micro-zones) — production requires server-side RLS.
            </span>
          ) : (
            <span>
              <strong className={isDark ? 'text-[#F4F3EF]' : 'text-[#17181B]'}>
                Citywide Coordinator View:
              </strong>{' '}
              aggregated oversight across all {snapshot.microZones.length} Jabalpur micro-zones.
            </span>
          )}
        </div>
        <span className="font-tech text-[11px] tabular-nums">
          Actor: {user.alias}
        </span>
      </div>
      {children}
    </WorkspaceShell>
  );
};

export const AdminNotificationsPage: React.FC = () => {
  const { user, snapshot, markNotificationRead, markAllNotificationsRead, theme, pushToast } =
    useApp();
  const isDark = theme === 'dark';

  const cardClass = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const myNotifications = useMemo(() => {
    if (!user || !snapshot) return [];
    return snapshot.notifications
      .filter((n) => n.recipientId === user.id)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [user, snapshot]);

  const unreadCount = myNotifications.filter((n) => !n.read).length;

  return (
    <AdminAccessBoundary
      title="Administrator Notifications"
      subtitle="Scoped operational alerts, corroborations, and cross-zone correlation notices"
    >
      <div className={`rounded-2xl border p-6 ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-inherit">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-[#514AA6] dark:text-[#8984D8]" aria-hidden="true" />
            <h2 className="font-editorial text-xl font-medium">Inbox</h2>
            <span className="rounded-full border border-[#514AA6]/30 px-2.5 py-0.5 font-tech text-xs tabular-nums text-[#514AA6] dark:border-[#8984D8]/30 dark:text-[#8984D8]">
              {unreadCount} unread
            </span>
          </div>
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={async () => {
              await markAllNotificationsRead();
              pushToast({ title: 'All notifications marked read', variant: 'success' });
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ap-press disabled:opacity-40 ${
              isDark
                ? 'border-[#34363C] hover:bg-[#28292E]'
                : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
            }`}
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Mark all read
          </button>
        </div>

        {myNotifications.length === 0 ? (
          <p className={`py-10 text-center text-sm ${mutedText}`}>
            No notifications recorded for {user?.accountLabel}.
          </p>
        ) : (
          <ul className="divide-y divide-inherit mt-2">
            {myNotifications.map((notif) => (
              <li
                key={notif.id}
                className={`py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  notif.read ? 'opacity-75' : ''
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {!notif.read && (
                      <span
                        className="h-2 w-2 rounded-full bg-[#514AA6] dark:bg-[#8984D8]"
                        aria-label="Unread"
                      />
                    )}
                    <span className="font-tech text-[10px] uppercase tracking-wider text-[#514AA6] dark:text-[#8984D8]">
                      {notif.eventType.replace(/_/g, ' ')}
                    </span>
                    <span className={`font-tech text-[11px] tabular-nums ${mutedText}`}>
                      {formatIsoDateTime(notif.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm font-medium">{notif.title}</p>
                  <p className={`text-xs ${mutedText}`}>{notif.message}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={notif.targetRoute}
                    onClick={() => {
                      if (!notif.read) void markNotificationRead(notif.id);
                    }}
                    className="rounded-lg bg-[#514AA6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#433C91] dark:bg-[#8984D8] dark:text-[#111214] dark:hover:bg-[#7A74CE] ap-press"
                  >
                    Open Target
                  </Link>
                  {!notif.read && (
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(notif.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                        isDark
                          ? 'border-[#34363C] hover:bg-[#28292E]'
                          : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
                      }`}
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AdminAccessBoundary>
  );
};

export const AdminAssignmentsPage: React.FC = () => {
  const { user, demoProfiles, snapshot, assignAdminZone, theme, pushToast } = useApp();
  const isDark = theme === 'dark';

  const adminProfiles = useMemo(
    () => demoProfiles.filter((p) => p.role === 'admin'),
    [demoProfiles]
  );

  const [selectedAdminId, setSelectedAdminId] = useState<string>(
    adminProfiles[0]?.id ?? 'demo-admin-a'
  );
  const [selectedZoneId, setSelectedZoneId] = useState<string>(
    snapshot?.microZones[0]?.id ?? 'zone-vijay-nagar-a'
  );
  const [submitting, setSubmitting] = useState(false);

  const cardClass = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const zoneLookup = useMemo(
    () => new Map((snapshot?.microZones ?? []).map((z) => [z.id, z])),
    [snapshot]
  );

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await assignAdminZone({ adminId: selectedAdminId, zoneId: selectedZoneId });
      pushToast({
        title: 'Zone assignment saved',
        description: 'Demo admin assignment persisted to IndexedDB and recorded in audit log.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Assignment blocked',
        description: err instanceof Error ? err.message : 'Unable to assign zone.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminAccessBoundary
      title="Administrator Zone Assignments"
      subtitle="Coordinator governance over micro-zone scope boundaries"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className={`rounded-2xl border p-6 lg:col-span-1 ${cardClass}`}>
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-[#514AA6] dark:text-[#8984D8]" aria-hidden="true" />
            <h2 className="font-editorial text-lg font-medium">Assign Micro-Zone</h2>
          </div>
          <p className={`mt-1.5 text-xs leading-relaxed ${mutedText}`}>
            Only the City Coordinator role may assign Locality Administrators to micro-zones.
            Scoped admins see their current territory assignments in read-only mode.
          </p>

          <form onSubmit={handleAssign} className="mt-5 space-y-4">
            <div>
              <label htmlFor="assign-admin" className="block text-xs font-medium mb-1.5">
                Locality Administrator
              </label>
              <select
                id="assign-admin"
                value={selectedAdminId}
                onChange={(e) => setSelectedAdminId(e.target.value)}
                disabled={user?.role !== 'coordinator'}
                className={`w-full rounded-lg border px-3 py-2 text-sm ${
                  isDark
                    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                }`}
              >
                {adminProfiles.map((adm) => (
                  <option key={adm.id} value={adm.id}>
                    {adm.accountLabel} — {adm.alias}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="assign-zone" className="block text-xs font-medium mb-1.5">
                Target Micro-Zone
              </label>
              <select
                id="assign-zone"
                value={selectedZoneId}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                disabled={user?.role !== 'coordinator'}
                className={`w-full rounded-lg border px-3 py-2 text-sm ${
                  isDark
                    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                }`}
              >
                {(snapshot?.microZones ?? []).map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name} ({z.id})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={user?.role !== 'coordinator' || submitting}
              className="w-full rounded-lg bg-[#514AA6] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#433C91] disabled:opacity-40 dark:bg-[#8984D8] dark:text-[#111214] ap-press"
            >
              {user?.role !== 'coordinator'
                ? 'Coordinator Role Required'
                : submitting
                  ? 'Assigning...'
                  : 'Assign Micro-Zone'}
            </button>
          </form>
        </section>

        <section className={`rounded-2xl border p-6 lg:col-span-2 ${cardClass}`}>
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-inherit">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#514AA6] dark:text-[#8984D8]" aria-hidden="true" />
              <h2 className="font-editorial text-lg font-medium">Active Territory Matrix</h2>
            </div>
            <span className={`font-tech text-xs tabular-nums ${mutedText}`}>
              {snapshot?.adminAssignments.length ?? 0} assignments
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className={`border-b border-inherit font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
                  <th scope="col" className="py-2.5 pr-4">Administrator</th>
                  <th scope="col" className="py-2.5 pr-4">Micro-Zone</th>
                  <th scope="col" className="py-2.5 pr-4">Role</th>
                  <th scope="col" className="py-2.5 pr-4">Assigned By</th>
                  <th scope="col" className="py-2.5">Active From</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-inherit">
                {(snapshot?.adminAssignments ?? []).map((assign) => {
                  const prof = demoProfiles.find((p) => p.id === assign.adminId);
                  const zone = zoneLookup.get(assign.zoneId);
                  return (
                    <tr key={assign.id}>
                      <td className="py-3 pr-4 font-medium">
                        {prof ? prof.alias : assign.adminId}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="font-medium">{zone?.name ?? assign.zoneId}</span>
                        <span className={`block font-tech text-[11px] ${mutedText}`}>
                          {assign.zoneId}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-tech text-xs">{assign.role}</td>
                      <td className={`py-3 pr-4 text-xs ${mutedText}`}>{assign.assignedBy}</td>
                      <td className={`py-3 font-tech text-xs tabular-nums ${mutedText}`}>
                        {formatIsoDateTime(assign.activeFrom)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminAccessBoundary>
  );
};

export const AdminAuditPage: React.FC = () => {
  const { snapshot, theme } = useApp();
  const isDark = theme === 'dark';
  const [actionFilter, setActionFilter] = useState('all');
  const [search, setSearch] = useState('');

  const cardClass = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const actions = useMemo(() => {
    const set = new Set((snapshot?.auditLogs ?? []).map((a) => a.action));
    return ['all', ...Array.from(set)];
  }, [snapshot]);

  const filteredLogs = useMemo(() => {
    const logs = snapshot?.auditLogs ?? [];
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (actionFilter !== 'all' && log.action !== actionFilter) return false;
      if (!q) return true;
      return (
        log.summary.toLowerCase().includes(q) ||
        log.actorAlias.toLowerCase().includes(q) ||
        log.entityId.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q)
      );
    });
  }, [snapshot, actionFilter, search]);

  return (
    <AdminAccessBoundary
      title="Governance Audit Trail"
      subtitle="Immutable local demonstration ledger of reviews, submissions, and zone mutations"
    >
      <div className={`rounded-2xl border p-6 ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-inherit">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-[#514AA6] dark:text-[#8984D8]" aria-hidden="true" />
            <h2 className="font-editorial text-xl font-medium">Audit Ledger</h2>
            <span className={`font-tech text-xs tabular-nums ${mutedText}`}>
              ({filteredLogs.length} entries)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="audit-search" className="sr-only">
              Filter audit logs
            </label>
            <input
              id="audit-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search actor, entity, summary..."
              className={`rounded-lg border px-3 py-1.5 text-xs ${
                isDark
                  ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                  : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
              }`}
            />
            <label htmlFor="audit-action" className="sr-only">
              Filter by action type
            </label>
            <select
              id="audit-action"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className={`rounded-lg border px-3 py-1.5 text-xs ${
                isDark
                  ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                  : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
              }`}
            >
              {actions.map((act) => (
                <option key={act} value={act}>
                  {act === 'all' ? 'All actions' : act}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className={`border-b border-inherit font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
                <th scope="col" className="py-2.5 pr-4">Timestamp</th>
                <th scope="col" className="py-2.5 pr-4">Actor</th>
                <th scope="col" className="py-2.5 pr-4">Action</th>
                <th scope="col" className="py-2.5 pr-4">Entity</th>
                <th scope="col" className="py-2.5">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-inherit">
              {filteredLogs.map((log) => (
                <tr key={log.id}>
                  <td className={`py-3 pr-4 font-tech text-xs tabular-nums whitespace-nowrap ${mutedText}`}>
                    {formatIsoDateTime(log.createdAt)}
                  </td>
                  <td className="py-3 pr-4 text-xs">
                    <span className="font-medium block">{log.actorAlias}</span>
                    <span className={`font-tech text-[10px] uppercase ${mutedText}`}>
                      {log.actorRole}
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="rounded-md border border-[#514AA6]/30 px-2 py-0.5 font-tech text-[11px] text-[#514AA6] dark:border-[#8984D8]/30 dark:text-[#8984D8]">
                      {log.action}
                    </span>
                  </td>
                  <td className={`py-3 pr-4 font-tech text-xs ${mutedText}`}>
                    {log.entityType}:{log.entityId}
                  </td>
                  <td className="py-3 text-xs leading-relaxed">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminAccessBoundary>
  );
};

export const AdminResourcesPage: React.FC = () => {
  const { snapshot, theme } = useApp();
  const isDark = theme === 'dark';

  const cardClass = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const savedAllocations = snapshot?.tankerAllocations ?? [];

  return (
    <AdminAccessBoundary
      title="Resource & Fleet Planning Summary"
      subtitle="Synthetic tanker fleet assumptions and saved allocation plans (not live GPS dispatch)"
    >
      <div className="space-y-6">
        <div className={`rounded-2xl border p-6 ${cardClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Sliders className="h-5 w-5 text-[#514AA6] dark:text-[#8984D8]" aria-hidden="true" />
                <h2 className="font-editorial text-xl font-medium">
                  Baseline Demonstration Tanker Fleet
                </h2>
              </div>
              <p className={`mt-1 text-xs ${mutedText}`}>
                Reference parameters from Thesis Section 09. Adjust capacities and run priority vs equitable comparisons in Tanker Allocation.
              </p>
            </div>
            <Link
              to="/admin/allocation"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#514AA6] px-4 py-2 text-xs font-medium text-white hover:bg-[#433C91] dark:bg-[#8984D8] dark:text-[#111214] ap-press"
            >
              <Truck className="h-4 w-4" aria-hidden="true" />
              Open Tanker Allocator
            </Link>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className={`rounded-xl border p-4 ${isDark ? 'border-[#34363C] bg-[#28292E]' : 'border-[#D9D9D5] bg-[#F4F3EF]'}`}>
              <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
                Default Fleet Count
              </p>
              <p className="mt-1 font-tech text-2xl font-semibold tabular-nums">10 Tankers</p>
              <p className={`mt-1 text-xs ${mutedText}`}>5,000 L capacity per tanker</p>
            </div>
            <div className={`rounded-xl border p-4 ${isDark ? 'border-[#34363C] bg-[#28292E]' : 'border-[#D9D9D5] bg-[#F4F3EF]'}`}>
              <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
                Single-Cycle Ceiling
              </p>
              <p className="mt-1 font-tech text-2xl font-semibold tabular-nums">50,000 L</p>
              <p className={`mt-1 text-xs ${mutedText}`}>At 1 trip per tanker cycle</p>
            </div>
            <div className={`rounded-xl border p-4 ${isDark ? 'border-[#34363C] bg-[#28292E]' : 'border-[#D9D9D5] bg-[#F4F3EF]'}`}>
              <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
                Saved Allocation Plans
              </p>
              <p className="mt-1 font-tech text-2xl font-semibold tabular-nums">
                {savedAllocations.length}
              </p>
              <p className={`mt-1 text-xs ${mutedText}`}>Stored locally in IndexedDB</p>
            </div>
          </div>
        </div>

        <div className={`rounded-2xl border p-6 ${cardClass}`}>
          <h3 className="font-editorial text-lg font-medium">Saved Tanker Allocation Plans</h3>
          {savedAllocations.length === 0 ? (
            <div className="py-8 text-center">
              <p className={`text-sm ${mutedText}`}>
                No allocation plans saved yet. Run and save a simulation in Tanker Allocation.
              </p>
              <Link
                to="/admin/allocation"
                className="mt-3 inline-block text-xs font-medium text-[#514AA6] dark:text-[#8984D8] underline"
              >
                Go to Tanker Allocation
              </Link>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {savedAllocations.map((plan) => (
                <div
                  key={plan.id}
                  className={`rounded-xl border p-4 ${
                    isDark ? 'border-[#34363C] bg-[#28292E]/60' : 'border-[#D9D9D5] bg-[#F4F3EF]/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full border border-[#514AA6]/40 px-2.5 py-0.5 font-tech text-[11px] uppercase text-[#514AA6] dark:border-[#8984D8]/40 dark:text-[#8984D8]">
                        {plan.strategy}
                      </span>
                      <span className="font-tech text-xs tabular-nums">
                        {plan.tankerCount} × {plan.tankerCapacityLiters.toLocaleString()} L ({plan.allowedTripsPerTanker} trip/cycle)
                      </span>
                    </div>
                    <span className={`font-tech text-xs tabular-nums ${mutedText}`}>
                      {formatIsoDateTime(plan.createdAt)}
                    </span>
                  </div>
                  <p className={`mt-2 text-xs leading-relaxed ${mutedText}`}>{plan.explanation}</p>
                  <div className="mt-3 flex flex-wrap gap-3 font-tech text-xs tabular-nums">
                    <span>Delivered: {plan.totalWaterDeliveredLiters.toLocaleString()} L</span>
                    <span>Unmet: {plan.totalRemainingDemandLiters.toLocaleString()} L</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminAccessBoundary>
  );
};

export const AdminScenariosPage: React.FC = () => {
  const { snapshot, theme } = useApp();
  const navigate = useNavigate();
  const isDark = theme === 'dark';

  const cardClass = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const scenarios = snapshot?.networkScenarios ?? [];

  return (
    <AdminAccessBoundary
      title="Saved Disruption Scenarios"
      subtitle="Synthetic Digital Twin stress-test snapshots stored in local IndexedDB"
    >
      <div className={`rounded-2xl border p-6 ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-inherit">
          <div className="flex items-center gap-2">
            <Network className="h-5 w-5 text-[#514AA6] dark:text-[#8984D8]" aria-hidden="true" />
            <h2 className="font-editorial text-xl font-medium">Network Simulation Archive</h2>
          </div>
          <Link
            to="/admin/network"
            className="rounded-lg bg-[#514AA6] px-4 py-2 text-xs font-medium text-white hover:bg-[#433C91] dark:bg-[#8984D8] dark:text-[#111214] ap-press"
          >
            Open Digital Twin
          </Link>
        </div>

        {scenarios.length === 0 ? (
          <div className="py-10 text-center">
            <p className={`text-sm ${mutedText}`}>
              No disruption scenarios saved yet. Toggle synthetic pipeline failures in the Digital Twin to save a scenario.
            </p>
            <Link
              to="/admin/network"
              className="mt-3 inline-block text-xs font-medium text-[#514AA6] dark:text-[#8984D8] underline"
            >
              Launch Digital Twin Simulator
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {scenarios.map((sc) => (
              <div
                key={sc.id}
                className={`rounded-xl border p-4 space-y-3 ${
                  isDark ? 'border-[#34363C] bg-[#28292E]/60' : 'border-[#D9D9D5] bg-[#F4F3EF]/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">{sc.name}</h3>
                    <p className={`font-tech text-[11px] tabular-nums ${mutedText}`}>
                      {formatIsoDateTime(sc.createdAt)} · Demand {sc.demandMultiplier.toFixed(2)}×
                    </p>
                  </div>
                  <span className="rounded-full border border-[#B83B3B]/40 px-2 py-0.5 font-tech text-[10px] text-[#B83B3B] dark:text-[#DC5858]">
                    {sc.failedPipelineIds.length} failed pipe(s)
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 font-tech text-xs tabular-nums">
                  <div>
                    <span className={`block text-[10px] uppercase ${mutedText}`}>Demand</span>
                    <span>{sc.totalDemandLiters.toLocaleString()} L</span>
                  </div>
                  <div>
                    <span className={`block text-[10px] uppercase ${mutedText}`}>Supply Cap</span>
                    <span>{sc.reachableSupplyLiters.toLocaleString()} L</span>
                  </div>
                  <div>
                    <span className={`block text-[10px] uppercase ${mutedText}`}>Deficit</span>
                    <span className={sc.deficitLiters > 0 ? 'text-[#B83B3B] dark:text-[#DC5858]' : ''}>
                      {sc.deficitLiters.toLocaleString()} L
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-inherit">
                  <span className={`text-xs ${mutedText}`}>
                    {sc.affectedNodeIds.length} affected node(s)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      navigate('/admin/network', {
                        state: {
                          failedPipelineIds: sc.failedPipelineIds,
                          demandMultiplier: sc.demandMultiplier,
                          scenarioName: sc.name,
                        },
                      })
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                      isDark
                        ? 'border-[#34363C] bg-[#1B1C20] hover:bg-[#28292E]'
                        : 'border-[#D9D9D5] bg-[#FFFFFF] hover:bg-[#E9E8E4]'
                    }`}
                  >
                    Restore in Twin
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminAccessBoundary>
  );
};
