import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  Database,
  FileText,
  MapPin,
  Radio,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { ISSUE_CATEGORY_LABELS, REPORT_STATUS_LABELS } from '@/domain/schemas';

const LazyJabalpurMap = React.lazy(() =>
  import('@/components/maps/JabalpurMap').then((mod) => ({
    default: mod.JabalpurMap,
  }))
);

class MapErrorBoundary extends React.Component<
  { children: React.ReactNode; isDark: boolean },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; isDark: boolean }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className={`rounded-2xl border p-6 text-xs ${
            this.props.isDark
              ? 'border-[#34363C] bg-[#1B1C20] text-[#AEAFB5]'
              : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#62646C]'
          }`}
        >
          <p className="font-medium text-current">Interactive map could not be loaded.</p>
          <p className="mt-1">
            Locality registry details, incidents, and observations below remain fully available.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export const CitizenLocalityPage: React.FC = () => {
  const { user, snapshot, theme, updateProfile } = useApp();
  const isDark = theme === 'dark';
  const isSignedIn = Boolean(user && user.role !== 'guest');

  const [selectedLocalityId, setSelectedLocalityId] = useState<string>(
    user?.localityId ?? 'loc-vijay-nagar'
  );
  const [selectedZoneId, setSelectedZoneId] = useState<string>(
    user?.zoneId ?? 'zone-vijay-nagar-a'
  );
  const [savingPref, setSavingPref] = useState(false);

  useEffect(() => {
    if (user?.localityId) {
      setSelectedLocalityId(user.localityId);
      setSelectedZoneId(user.zoneId);
    }
  }, [user?.localityId, user?.zoneId]);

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

  const locality = useMemo(
    () => snapshot?.localities.find((l) => l.id === selectedLocalityId),
    [snapshot, selectedLocalityId]
  );

  const zonesForLocality = useMemo(
    () => snapshot?.microZones.filter((z) => z.localityId === selectedLocalityId) ?? [],
    [snapshot, selectedLocalityId]
  );

  const selectedZone = useMemo(
    () => zonesForLocality.find((z) => z.id === selectedZoneId) ?? zonesForLocality[0],
    [zonesForLocality, selectedZoneId]
  );

  const openIncidents = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.incidents
      .filter(
        (i) =>
          i.localityId === selectedLocalityId &&
          i.status !== 'resolved' &&
          i.status !== 'rejected'
      )
      .sort((a, b) => Date.parse(b.lastObservedAt) - Date.parse(a.lastObservedAt));
  }, [snapshot, selectedLocalityId]);

  const recentReports = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.reports
      .filter((r) => r.localityId === selectedLocalityId)
      .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))
      .slice(0, 6);
  }, [snapshot, selectedLocalityId]);

  const recentCommunityPosts = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.posts
      .filter(
        (p) =>
          p.localityId === selectedLocalityId &&
          p.moderationStatus !== 'removed'
      )
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 4);
  }, [snapshot, selectedLocalityId]);

  const handleSelectLocality = (nextLocId: string) => {
    setSelectedLocalityId(nextLocId);
    const nextZones = snapshot?.microZones.filter((z) => z.localityId === nextLocId) ?? [];
    setSelectedZoneId(nextZones[0]?.id ?? '');
  };

  const handleSavePreferredLocality = async () => {
    if (!isSignedIn || !selectedZone) return;
    setSavingPref(true);
    try {
      await updateProfile({
        localityId: selectedLocalityId,
        zoneId: selectedZone.id,
      });
    } finally {
      setSavingPref(false);
    }
  };

  return (
    <WorkspaceShell
      mode="citizen"
      title="My Locality & Micro-Zone"
      subtitle="Jabalpur locality registry status, open incidents, recent observations, and spatial view"
    >
      <div className="space-y-6">
        {/* Locality & Micro-Zone Selector Bar */}
        <section className={`rounded-2xl border p-5 space-y-4 ${surfaceCard}`}>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-5">
              <label htmlFor="loc-select" className="block text-xs font-medium mb-1.5">
                Selected Locality
              </label>
              <select
                id="loc-select"
                value={selectedLocalityId}
                onChange={(e) => handleSelectLocality(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
              >
                {(snapshot?.localities ?? []).map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.postalCode})
                    {loc.coordinates === null ? ' — coords pending' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label htmlFor="zone-select" className="block text-xs font-medium mb-1.5">
                Micro-Zone (Synthetic Grid)
              </label>
              <select
                id="zone-select"
                value={selectedZone?.id ?? ''}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
              >
                {zonesForLocality.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 flex flex-wrap gap-2">
              {isSignedIn && (
                <button
                  type="button"
                  disabled={
                    savingPref ||
                    (user?.localityId === selectedLocalityId &&
                      user?.zoneId === selectedZone?.id)
                  }
                  onClick={() => void handleSavePreferredLocality()}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium disabled:opacity-50 ap-press ${
                    isDark ? 'border-[#34363C] hover:bg-[#28292E]' : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
                  }`}
                >
                  <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                  {user?.localityId === selectedLocalityId && user?.zoneId === selectedZone?.id
                    ? 'Home Locality'
                    : savingPref
                      ? 'Saving…'
                      : 'Set as Home'}
                </button>
              )}
              <Link
                to="/citizen/report"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#514AA6] px-3.5 py-2.5 text-xs font-medium text-white hover:bg-[#433C91] ap-press"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                Report Issue
              </Link>
            </div>
          </div>

          {/* Provenance & Status Metadata */}
          {locality && (
            <div className={`rounded-xl border p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs ${subtleCard}`}>
              <div className="space-y-1">
                <p className={`font-tech uppercase tracking-wider text-[10px] ${mutedText}`}>
                  Locality &amp; Postal Area
                </p>
                <p className="font-medium text-sm">
                  {locality.name} · PIN {locality.postalCode}
                </p>
                <p className={mutedText}>
                  {locality.parentArea} · Status:{' '}
                  <span className="font-tech uppercase">{locality.validationStatus}</span>
                </p>
                {locality.coordinates === null && (
                  <p className="text-[#B7791F] font-medium">
                    Coordinates pending review — selectable for reporting without fabricated
                    map placement.
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <p className={`font-tech uppercase tracking-wider text-[10px] ${mutedText}`}>
                  Active Micro-Zone
                </p>
                <p className="font-medium text-sm">{selectedZone?.label ?? '—'}</p>
                <p className={mutedText}>
                  Synthetic boundary ({selectedZone?.boundaryType.replace(/_/g, ' ')}) — not an
                  official municipal ward boundary.
                </p>
              </div>

              <div className="space-y-1">
                <p className={`font-tech uppercase tracking-wider text-[10px] ${mutedText}`}>
                  Provenance Metadata
                </p>
                <p className="inline-flex items-start gap-1.5 leading-relaxed">
                  <Database className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{locality.source}</span>
                </p>
                <p className={`font-tech text-[11px] ${mutedText}`}>
                  Last validated: {locality.lastValidatedAt}
                  {locality.notes ? ` · ${locality.notes}` : ''}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Lazy-loaded Interactive Jabalpur Map */}
        {snapshot && (
          <MapErrorBoundary isDark={isDark}>
            <Suspense
              fallback={
                <div
                  className={`flex h-[380px] items-center justify-center rounded-2xl border text-xs ${surfaceCard}`}
                >
                  Loading Jabalpur spatial map…
                </div>
              }
            >
              <LazyJabalpurMap
                localities={snapshot.localities}
                microZones={snapshot.microZones}
                incidents={snapshot.incidents}
                selectedLocalityId={selectedLocalityId}
                onSelectLocality={handleSelectLocality}
                heightClassName="h-[400px]"
                compact
              />
            </Suspense>
          </MapErrorBoundary>
        )}

        {/* Open Incidents & Recent Observations */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className={`lg:col-span-6 rounded-2xl border p-5 space-y-4 ${surfaceCard}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className={`h-4 w-4 ${accentText}`} aria-hidden="true" />
                <h2 className="font-editorial text-lg font-medium">
                  Open Incidents ({openIncidents.length})
                </h2>
              </div>
              <span className={`font-tech text-[11px] ${mutedText}`}>
                {locality?.name}
              </span>
            </div>

            {openIncidents.length === 0 ? (
              <div className={`rounded-xl border p-4 text-xs ${subtleCard}`}>
                <p className="font-medium">No open incidents recorded in {locality?.name}.</p>
                <p className={`mt-1 ${mutedText}`}>
                  If you are experiencing a water interruption or leakage, submit an observation
                  to alert your micro-zone administrator.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {openIncidents.map((inc) => {
                  const zoneObj = snapshot?.microZones.find((z) => z.id === inc.zoneId);
                  const isInSelectedZone = inc.zoneId === selectedZone?.id;
                  return (
                    <article
                      key={inc.id}
                      className={`rounded-xl border p-4 space-y-2 text-xs ${
                        isInSelectedZone
                          ? isDark
                            ? 'border-[#8984D8]/60 bg-[#28292E]'
                            : 'border-[#514AA6]/50 bg-[#E9E8E4]'
                          : subtleCard
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-tech font-semibold">{inc.id}</span>
                          <span className="rounded-full border border-current/25 px-2 py-0.5 font-tech text-[10px] uppercase">
                            {inc.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <span className={`font-tech text-[11px] ${mutedText}`}>
                          {zoneObj?.name ?? inc.zoneId}
                        </span>
                      </div>
                      <h3 className="text-sm font-medium">{inc.title}</h3>
                      <p className={`leading-relaxed ${mutedText}`}>{inc.summary}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="font-tech text-[11px]">
                          {inc.distinctReporterIds.length} distinct reporter(s) ·{' '}
                          {inc.acceptedReportIds.length} accepted ·{' '}
                          {inc.confirmationUserIds.length} confirmation(s)
                        </span>
                        <Link
                          to={`/citizen/incidents/${inc.id}`}
                          className={`inline-flex items-center gap-1 font-medium underline underline-offset-4 ${accentText}`}
                        >
                          Inspect
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className={`lg:col-span-6 rounded-2xl border p-5 space-y-4 ${surfaceCard}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio className={`h-4 w-4 ${accentText}`} aria-hidden="true" />
                <h2 className="font-editorial text-lg font-medium">
                  Recent Observations
                </h2>
              </div>
              <Link
                to="/community"
                className={`text-xs font-medium underline underline-offset-4 ${accentText}`}
              >
                Community Feed
              </Link>
            </div>

            {recentReports.length === 0 && recentCommunityPosts.length === 0 ? (
              <div className={`rounded-xl border p-4 text-xs ${subtleCard}`}>
                No recent reports or community posts recorded for {locality?.name}.
              </div>
            ) : (
              <div className="space-y-3">
                {recentReports.map((rep) => {
                  const zoneObj = snapshot?.microZones.find((z) => z.id === rep.zoneId);
                  return (
                    <div key={rep.id} className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${subtleCard}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-tech font-semibold">
                          {rep.trackingId} · {ISSUE_CATEGORY_LABELS[rep.category]}
                        </span>
                        <span className={`font-tech text-[11px] ${mutedText}`}>
                          {REPORT_STATUS_LABELS[rep.status]}
                        </span>
                      </div>
                      <p className="leading-relaxed">{rep.description}</p>
                      <div className={`flex flex-wrap items-center justify-between gap-2 font-tech text-[11px] ${mutedText}`}>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          {zoneObj?.name ?? rep.zoneId}
                        </span>
                        <Link
                          to={`/citizen/incidents/${rep.incidentId}`}
                          className={`underline underline-offset-4 ${accentText}`}
                        >
                          {rep.incidentId}
                        </Link>
                      </div>
                    </div>
                  );
                })}

                {recentCommunityPosts.map((post) => (
                  <div key={post.id} className={`rounded-xl border p-3.5 text-xs space-y-1 ${subtleCard}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{post.title}</span>
                      <span className="font-tech text-[10px] uppercase text-[#514AA6] dark:text-[#8984D8]">
                        {post.postType.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className={mutedText}>{post.body}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </WorkspaceShell>
  );
};
