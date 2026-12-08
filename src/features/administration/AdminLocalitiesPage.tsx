import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Plus, ShieldAlert } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { ISSUE_CATEGORY_LABELS, REPORT_STATUS_LABELS } from '@/domain/schemas';
import {
  AdminAccessBoundary,
  STATUS_BADGE_STYLES,
  formatIsoDateTime,
} from './AdminGovernancePages';

export const AdminLocalitiesPage: React.FC = () => {
  const {
    user,
    snapshot,
    assignedZoneIdsForUser,
    addMicroZone,
    pushToast,
    theme,
  } = useApp();
  const isDark = theme === 'dark';

  const [statusFilter, setStatusFilter] = useState<'all' | 'reviewed' | 'pending_validation'>('all');
  const [search, setSearch] = useState('');
  const [newZoneLocalityId, setNewZoneLocalityId] = useState('');
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneLabel, setNewZoneLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const cardClass = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const allowedZoneSet = useMemo(
    () => new Set(assignedZoneIdsForUser),
    [assignedZoneIdsForUser]
  );

  const scopedLocalities = useMemo(() => {
    if (!snapshot || !user) return [];
    if (user.role === 'coordinator') return snapshot.localities;
    const allowedLocIds = new Set(
      snapshot.microZones
        .filter((z) => allowedZoneSet.has(z.id))
        .map((z) => z.localityId)
    );
    return snapshot.localities.filter((l) => allowedLocIds.has(l.id));
  }, [snapshot, user, allowedZoneSet]);

  const filteredLocalities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedLocalities.filter((loc) => {
      if (statusFilter !== 'all' && loc.validationStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.postalCode.toLowerCase().includes(q) ||
        loc.parentArea.toLowerCase().includes(q)
      );
    });
  }, [scopedLocalities, statusFilter, search]);

  const effectiveLocalityId =
    newZoneLocalityId || scopedLocalities[0]?.id || '';

  const handleAddMicroZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveLocalityId || newZoneName.trim().length < 2) {
      pushToast({
        title: 'Enter a valid micro-zone name',
        description: 'Micro-zone name must be at least 2 characters.',
        variant: 'error',
      });
      return;
    }
    setSubmitting(true);
    try {
      const created = await addMicroZone({
        localityId: effectiveLocalityId,
        name: newZoneName.trim(),
        label: newZoneLabel.trim() || `${newZoneName.trim()} (Synthetic Demo Zone)`,
      });
      setNewZoneName('');
      setNewZoneLabel('');
      pushToast({
        title: `Synthetic micro-zone "${created.name}" registered`,
        description:
          user?.role === 'admin'
            ? 'Created in registry. Note: City Coordinator assignment is required for admin scope access.'
            : 'Added to Jabalpur micro-zone registry.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Unable to add micro-zone',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminAccessBoundary
      title="Jabalpur Locality & Micro-Zone Registry"
      subtitle="PIN directory provenance, validation status, and synthetic micro-zone management"
    >
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Add Synthetic Micro-Zone Form */}
        <section className={`rounded-2xl border p-6 lg:col-span-1 h-fit ${cardClass}`}>
          <div className="flex items-center gap-2">
            <Plus className="h-5 w-5 text-[#514AA6] dark:text-[#8984D8]" aria-hidden="true" />
            <h2 className="font-editorial text-lg font-medium">Add Synthetic Micro-Zone</h2>
          </div>
          <p className={`mt-1.5 text-xs leading-relaxed ${mutedText}`}>
            PIN codes are postal areas, not official municipal wards. Micro-zones are synthetic
            demonstration planning cells attached to a curated Jabalpur locality.
          </p>

          <form onSubmit={handleAddMicroZone} className="mt-5 space-y-4">
            <div>
              <label htmlFor="mz-locality" className="block text-xs font-medium mb-1.5">
                Parent Locality
              </label>
              <select
                id="mz-locality"
                value={effectiveLocalityId}
                onChange={(e) => setNewZoneLocalityId(e.target.value)}
                className={`w-full rounded-lg border px-3 py-2 text-sm ${
                  isDark
                    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                }`}
              >
                {scopedLocalities.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} (PIN {loc.postalCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="mz-name" className="block text-xs font-medium mb-1.5">
                Micro-Zone Name
              </label>
              <input
                id="mz-name"
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={newZoneName}
                onChange={(e) => setNewZoneName(e.target.value)}
                placeholder="e.g., Vijay Nagar Sector C"
                className={`w-full rounded-lg border px-3 py-2 text-sm ${
                  isDark
                    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                }`}
              />
            </div>

            <div>
              <label htmlFor="mz-label" className="block text-xs font-medium mb-1.5">
                Display Label (Optional)
              </label>
              <input
                id="mz-label"
                type="text"
                maxLength={80}
                value={newZoneLabel}
                onChange={(e) => setNewZoneLabel(e.target.value)}
                placeholder="Defaults to Synthetic Demo Zone"
                className={`w-full rounded-lg border px-3 py-2 text-sm ${
                  isDark
                    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                }`}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#514AA6] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#433C91] disabled:opacity-40 dark:bg-[#8984D8] dark:text-[#111214] ap-press"
            >
              {submitting ? 'Registering...' : 'Register Synthetic Micro-Zone'}
            </button>
          </form>
        </section>

        {/* Right: Locality Registry List */}
        <section className={`rounded-2xl border p-6 lg:col-span-2 ${cardClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-inherit">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#514AA6] dark:text-[#8984D8]" aria-hidden="true" />
              <h2 className="font-editorial text-xl font-medium">
                Localities ({filteredLocalities.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="loc-search" className="sr-only">
                Search localities
              </label>
              <input
                id="loc-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, PIN, area..."
                className={`rounded-lg border px-3 py-1.5 text-xs ${
                  isDark
                    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                }`}
              />
              <label htmlFor="loc-status" className="sr-only">
                Filter validation status
              </label>
              <select
                id="loc-status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | 'reviewed' | 'pending_validation')
                }
                className={`rounded-lg border px-3 py-1.5 text-xs ${
                  isDark
                    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                }`}
              >
                <option value="all">All validation statuses</option>
                <option value="reviewed">Reviewed</option>
                <option value="pending_validation">Pending validation</option>
              </select>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {filteredLocalities.map((loc) => {
              const zones = (snapshot?.microZones ?? []).filter((z) => {
                if (z.localityId !== loc.id) return false;
                if (user?.role === 'coordinator') return true;
                return allowedZoneSet.has(z.id);
              });

              return (
                <article
                  key={loc.id}
                  className={`rounded-xl border p-4 space-y-3 ${
                    isDark
                      ? 'border-[#34363C] bg-[#28292E]/50'
                      : 'border-[#D9D9D5] bg-[#F4F3EF]/60'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold">
                          <Link
                            to={`/admin/localities/${loc.id}`}
                            className="hover:underline text-[#514AA6] dark:text-[#8984D8]"
                          >
                            {loc.name}
                          </Link>
                        </h3>
                        <span className="rounded-md border border-inherit px-2 py-0.5 font-tech text-[11px] tabular-nums">
                          PIN {loc.postalCode}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-tech text-[10px] uppercase ${
                            loc.validationStatus === 'reviewed'
                              ? 'border-[#228B5A]/40 bg-[#228B5A]/10 text-[#1E724A] dark:border-[#34B37B]/40 dark:text-[#34B37B]'
                              : 'border-[#B7791F]/40 bg-[#B7791F]/10 text-[#975A16] dark:border-[#D99B38]/40 dark:text-[#D99B38]'
                          }`}
                        >
                          {loc.validationStatus === 'reviewed' ? 'Reviewed' : 'Pending Validation'}
                        </span>
                      </div>
                      <p className={`mt-1 text-xs ${mutedText}`}>
                        {loc.parentArea} · Last validated: {loc.lastValidatedAt}
                      </p>
                    </div>
                    <Link
                      to={`/admin/localities/${loc.id}`}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                        isDark
                          ? 'border-[#34363C] bg-[#1B1C20] hover:bg-[#28292E]'
                          : 'border-[#D9D9D5] bg-[#FFFFFF] hover:bg-[#E9E8E4]'
                      }`}
                    >
                      Drill Down →
                    </Link>
                  </div>

                  <p className={`text-xs ${mutedText}`}>
                    <strong className={isDark ? 'text-[#F4F3EF]' : 'text-[#17181B]'}>
                      Provenance:
                    </strong>{' '}
                    {loc.source}
                  </p>
                  {loc.notes && <p className={`text-xs italic ${mutedText}`}>{loc.notes}</p>}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className={`font-tech text-[10px] uppercase tracking-wider ${mutedText}`}>
                      Micro-Zones ({zones.length}):
                    </span>
                    {zones.length === 0 ? (
                      <span className={`text-xs ${mutedText}`}>
                        None yet (selectable at locality level)
                      </span>
                    ) : (
                      zones.map((z) => (
                        <span
                          key={z.id}
                          className={`rounded-full border px-2.5 py-0.5 text-xs ${
                            isDark
                              ? 'border-[#34363C] bg-[#1B1C20]'
                              : 'border-[#D9D9D5] bg-[#FFFFFF]'
                          }`}
                        >
                          {z.name}
                        </span>
                      ))
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </AdminAccessBoundary>
  );
};

export const AdminLocalityDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, snapshot, assignedZoneIdsForUser, theme } = useApp();
  const isDark = theme === 'dark';

  const cardClass = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const allowedZoneSet = useMemo(
    () => new Set(assignedZoneIdsForUser),
    [assignedZoneIdsForUser]
  );

  const locality = useMemo(
    () => (snapshot?.localities ?? []).find((l) => l.id === id) ?? null,
    [snapshot, id]
  );

  const zones = useMemo(() => {
    if (!snapshot || !locality) return [];
    return snapshot.microZones.filter((z) => {
      if (z.localityId !== locality.id) return false;
      if (user?.role === 'coordinator') return true;
      return allowedZoneSet.has(z.id);
    });
  }, [snapshot, locality, user, allowedZoneSet]);

  const hasAccessToLocality = useMemo(() => {
    if (!user || !locality) return false;
    if (user.role === 'coordinator') return true;
    return zones.length > 0;
  }, [user, locality, zones]);

  const incidents = useMemo(() => {
    if (!snapshot || !locality) return [];
    return snapshot.incidents.filter((inc) => {
      if (inc.localityId !== locality.id) return false;
      if (user?.role === 'coordinator') return true;
      return allowedZoneSet.has(inc.zoneId);
    });
  }, [snapshot, locality, user, allowedZoneSet]);

  const reports = useMemo(() => {
    if (!snapshot || !locality) return [];
    return snapshot.reports.filter((rep) => {
      if (rep.localityId !== locality.id) return false;
      if (user?.role === 'coordinator') return true;
      return allowedZoneSet.has(rep.zoneId);
    });
  }, [snapshot, locality, user, allowedZoneSet]);

  return (
    <AdminAccessBoundary
      title={locality ? `${locality.name} — Locality Drill-Down` : 'Locality Drill-Down'}
      subtitle="Per-locality metadata, synthetic micro-zones, incidents, and verification links"
    >
      <div className="space-y-6">
        <Link
          to="/admin/localities"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#514AA6] dark:text-[#8984D8] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Locality Registry
        </Link>

        {!locality ? (
          <div className={`rounded-2xl border p-6 ${cardClass}`}>
            <p className="text-sm">Locality record not found.</p>
          </div>
        ) : !hasAccessToLocality ? (
          <div className={`rounded-2xl border p-6 flex items-start gap-3 ${cardClass}`}>
            <ShieldAlert className="h-5 w-5 text-[#B83B3B] dark:text-[#DC5858] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="font-editorial text-lg font-medium">Scope Boundary</h2>
              <p className={`mt-1 text-sm ${mutedText}`}>
                This locality has no micro-zones assigned to your current administrator role. Switch to
                City Coordinator or the assigned Locality Administrator to inspect it.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Locality Metadata Header */}
            <section className={`rounded-2xl border p-6 space-y-3 ${cardClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-editorial text-2xl font-medium">{locality.name}</h2>
                    <span className="rounded-md border border-inherit px-2.5 py-0.5 font-tech text-xs tabular-nums">
                      PIN {locality.postalCode}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-tech text-[10px] uppercase ${
                        locality.validationStatus === 'reviewed'
                          ? 'border-[#228B5A]/40 bg-[#228B5A]/10 text-[#1E724A] dark:border-[#34B37B]/40 dark:text-[#34B37B]'
                          : 'border-[#B7791F]/40 bg-[#B7791F]/10 text-[#975A16] dark:border-[#D99B38]/40 dark:text-[#D99B38]'
                      }`}
                    >
                      {locality.validationStatus}
                    </span>
                  </div>
                  <p className={`mt-1 text-xs ${mutedText}`}>
                    {locality.parentArea} · Provenance: {locality.source}
                  </p>
                </div>
                <div className="font-tech text-xs tabular-nums text-right">
                  <span className={`block ${mutedText}`}>Coordinates</span>
                  {locality.coordinates
                    ? `${locality.coordinates.lat.toFixed(4)}, ${locality.coordinates.lng.toFixed(4)}`
                    : 'Pending validation (no fabricated centroid)'}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-inherit">
                {zones.map((z) => (
                  <span
                    key={z.id}
                    className={`rounded-full border px-3 py-1 text-xs ${
                      isDark ? 'border-[#34363C] bg-[#28292E]' : 'border-[#D9D9D5] bg-[#F4F3EF]'
                    }`}
                  >
                    {z.label}
                  </span>
                ))}
              </div>
            </section>

            {/* Incidents + Reports Drill-Down */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className={`rounded-2xl border p-6 ${cardClass}`}>
                <h3 className="font-editorial text-lg font-medium pb-3 border-b border-inherit">
                  Scoped Incidents ({incidents.length})
                </h3>
                {incidents.length === 0 ? (
                  <p className={`py-6 text-sm ${mutedText}`}>
                    No incidents recorded in this locality’s assigned zones.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {incidents.map((inc) => (
                      <li
                        key={inc.id}
                        className={`rounded-xl border p-3.5 ${
                          isDark ? 'border-[#34363C] bg-[#28292E]/50' : 'border-[#D9D9D5] bg-[#F4F3EF]/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-tech text-xs font-semibold">{inc.id}</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 font-tech text-[10px] uppercase ${STATUS_BADGE_STYLES[inc.status]}`}
                          >
                            {inc.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-medium">{inc.title}</p>
                        <p className={`mt-1 text-xs ${mutedText}`}>{inc.summary}</p>
                        <p className={`mt-2 font-tech text-[11px] tabular-nums ${mutedText}`}>
                          Distinct accounts: {inc.distinctReporterIds.length} · Accepted reports:{' '}
                          {inc.acceptedReportIds.length}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className={`rounded-2xl border p-6 ${cardClass}`}>
                <h3 className="font-editorial text-lg font-medium pb-3 border-b border-inherit">
                  Scoped Water Reports ({reports.length})
                </h3>
                {reports.length === 0 ? (
                  <p className={`py-6 text-sm ${mutedText}`}>
                    No reports recorded in this locality’s assigned zones.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {reports.map((rep) => (
                      <li
                        key={rep.id}
                        className={`rounded-xl border p-3.5 ${
                          isDark ? 'border-[#34363C] bg-[#28292E]/50' : 'border-[#D9D9D5] bg-[#F4F3EF]/70'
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
                          {ISSUE_CATEGORY_LABELS[rep.category]} · {rep.reporterAlias}
                        </p>
                        <p className={`mt-1 text-xs ${mutedText}`}>{rep.description}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <span className={`font-tech text-[10px] tabular-nums ${mutedText}`}>
                            {formatIsoDateTime(rep.observedAt)}
                          </span>
                          <Link
                            to={`/admin/verification?reportId=${rep.id}`}
                            className="text-xs font-medium text-[#514AA6] dark:text-[#8984D8] hover:underline"
                          >
                            Inspect in Queue →
                          </Link>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </AdminAccessBoundary>
  );
};
