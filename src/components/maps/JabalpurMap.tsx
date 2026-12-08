import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  Crosshair,
  Info,
  List,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Incident, IncidentStatus, IssueCategory, Locality } from '@/domain/entities';
import { ISSUE_CATEGORIES, ISSUE_CATEGORY_LABELS } from '@/domain/schemas';
import type { JabalpurMapProps } from '@/components/maps/mapContract';
import { mountJabalpurBasemap } from './mapBasemap';
import './jabalpurMap.css';

const JABALPUR_CENTER: [number, number] = [23.1685, 79.9338];
const DEFAULT_ZOOM = 12;

const INCIDENT_STATUS_FILTERS: Array<{ value: IncidentStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'unverified', label: 'Unverified' },
  { value: 'under_review', label: 'Under review' },
  { value: 'verified', label: 'Verified' },
  { value: 'disputed', label: 'Disputed' },
  { value: 'resolved', label: 'Resolved' },
];

const STATUS_BADGE_CLASSES: Record<IncidentStatus, string> = {
  unverified: 'border-[#B7791F]/40 bg-[#B7791F]/10 text-[var(--status-warning-text)]',
  under_review: 'border-[#8984D8]/40 bg-[#8984D8]/10 text-[#514AA6] dark:text-[#8984D8]',
  verified: 'border-[#2F7A5B]/40 bg-[#2F7A5B]/10 text-[var(--status-success-text)]',
  disputed: 'border-[#B83B3B]/40 bg-[#B83B3B]/10 text-[var(--status-danger-text)]',
  resolved: 'border-[#2F7A5B]/40 bg-[#2F7A5B]/10 text-[var(--status-success-text)]',
  rejected: 'border-[#62646C]/40 bg-[#62646C]/10 text-[#62646C]',
};

function getLocalityMarkerColor(incidents: Incident[], isSelected: boolean): string {
  if (incidents.some((inc) => inc.status === 'disputed' || inc.category === 'suspected_contamination')) {
    return '#B83B3B';
  }
  if (incidents.some((inc) => inc.status === 'unverified' || inc.status === 'under_review')) {
    return '#B7791F';
  }
  if (incidents.some((inc) => inc.status === 'verified')) {
    return '#2F7A5B';
  }
  return isSelected ? '#41a9bd' : '#718d9f';
}

function buildMarkerIcon(count: number, color: string, isSelected: boolean): L.DivIcon {
  return L.divIcon({
    className: 'ap-locality-div-icon',
    html: '<div class="ap-map-marker' + (isSelected ? ' is-selected' : '') +
      '" style="--marker-color:' + color + '"><span></span>' + (count ? '<b>' + count + '</b>' : '') + '</div>',
    iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -16],
  });
}

function localityPopup(locality: Locality, incidents: Incident[]): HTMLElement {
  const popup = document.createElement('div');
  popup.className = 'ap-pin-popup';
  const name = document.createElement('strong');
  name.textContent = locality.name;
  const address = document.createElement('span');
  address.textContent = locality.parentArea + ' · PIN ' + locality.postalCode;
  const status = document.createElement('p');
  status.textContent = incidents.length === 0 ? 'No matching demo incidents' :
    incidents.length + (incidents.length === 1 ? ' matching demo incident' : ' matching demo incidents');
  popup.append(name, address, status);
  if (incidents[0]) {
    const newest = document.createElement('span');
    newest.textContent = incidents[0].title;
    popup.append(newest);
  }
  return popup;
}

function createSafeZonePopup(zoneName: string, zoneLabel: string, isAssigned: boolean): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.style.fontFamily = "'Inter', sans-serif";
  wrapper.style.fontSize = '12px';
  wrapper.style.lineHeight = '1.45';
  wrapper.style.maxWidth = '240px';
  wrapper.style.color = '#17181B';

  const title = document.createElement('div');
  title.style.fontWeight = '600';
  title.textContent = zoneName;
  wrapper.appendChild(title);

  const sub = document.createElement('div');
  sub.style.color = '#62646C';
  sub.style.fontSize = '11px';
  sub.style.marginTop = '2px';
  sub.textContent = zoneLabel;
  wrapper.appendChild(sub);

  const notice = document.createElement('div');
  notice.style.marginTop = '6px';
  notice.style.padding = '4px 6px';
  notice.style.borderRadius = '6px';
  notice.style.background = '#E9E8E4';
  notice.style.border = '1px solid #D9D9D5';
  notice.style.fontWeight = '600';
  notice.style.fontSize = '11px';
  notice.textContent = 'Synthetic Demo Zone — Not an official municipal ward boundary';
  wrapper.appendChild(notice);

  if (isAssigned) {
    const assigned = document.createElement('div');
    assigned.style.marginTop = '4px';
    assigned.style.color = '#514AA6';
    assigned.style.fontWeight = '600';
    assigned.style.fontSize = '11px';
    assigned.textContent = 'Assigned administration scope';
    wrapper.appendChild(assigned);
  }

  return wrapper;
}

export const JabalpurMap: React.FC<JabalpurMapProps> = ({
  localities,
  microZones,
  incidents,
  selectedLocalityId,
  onSelectLocality,
  heightClassName = 'h-[460px]',
  compact = false,
  assignedZoneIds,
  defaultCategoryFilter = 'all',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<IssueCategory | 'all'>(defaultCategoryFilter);
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | 'all'>('all');
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [basemapStatus, setBasemapStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [directoryTab, setDirectoryTab] = useState<'details' | 'directory'>('details');
  const [internalSelectedId, setInternalSelectedId] = useState<string>(
    selectedLocalityId || localities.find((l) => l.coordinates)?.id || localities[0]?.id || ''
  );

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const zonesLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef(new Map<string, L.Marker>());
  const sectionRef = useRef<HTMLElement>(null);
  const onSelectLocalityRef = useRef(onSelectLocality);
  onSelectLocalityRef.current = onSelectLocality;

  const activeLocalityId = selectedLocalityId ?? internalSelectedId;

  useEffect(() => {
    if (selectedLocalityId) {
      setInternalSelectedId(selectedLocalityId);
    }
  }, [selectedLocalityId]);

  useEffect(() => {
    setCategoryFilter(defaultCategoryFilter);
  }, [defaultCategoryFilter]);

  useEffect(() => {
    if (!isFullscreen) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
        return;
      }
      if (e.key !== 'Tab') return;
      const controls = Array.from(sectionRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex="0"]'
      ) ?? []).filter(element => element.getClientRects().length > 0);
      const first = controls[0];
      const last = controls.at(-1);
      if (e.shiftKey && document.activeElement === first && last) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last && first) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => { document.body.style.overflow = priorOverflow; window.removeEventListener('keydown', onKeyDown); opener?.focus(); };
  }, [isFullscreen]);

  const handleSelectLocality = (localityId: string) => {
    setInternalSelectedId(localityId);
    setDirectoryTab('details');
    onSelectLocalityRef.current?.(localityId);
  };

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      if (categoryFilter !== 'all' && inc.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
      return true;
    });
  }, [incidents, categoryFilter, statusFilter]);

  const incidentsByLocality = useMemo(() => {
    const map = new Map<string, Incident[]>();
    for (const inc of filteredIncidents) {
      const list = map.get(inc.localityId) ?? [];
      list.push(inc);
      map.set(inc.localityId, list);
    }
    return map;
  }, [filteredIncidents]);

  const matchingLocalities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return localities.filter((loc) => {
      if (!q) return true;
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.postalCode.toLowerCase().includes(q) ||
        loc.parentArea.toLowerCase().includes(q)
      );
    });
  }, [localities, searchQuery]);

  const reviewedLocalities = useMemo(
    () =>
      matchingLocalities.filter(
        (loc): loc is Locality & { coordinates: { lat: number; lng: number } } =>
          loc.validationStatus === 'reviewed' &&
          Boolean(loc.coordinates && typeof loc.coordinates.lat === 'number' && typeof loc.coordinates.lng === 'number')
      ),
    [matchingLocalities]
  );

  const pendingLocalities = useMemo(
    () =>
      matchingLocalities.filter(
        (loc) => loc.validationStatus !== 'reviewed' || !loc.coordinates
      ),
    [matchingLocalities]
  );

  const selectedLocality = useMemo(
    () => localities.find((l) => l.id === activeLocalityId) ?? localities[0] ?? null,
    [localities, activeLocalityId]
  );

  const selectedLocalityZones = useMemo(
    () => (selectedLocality ? microZones.filter((z) => z.localityId === selectedLocality.id) : []),
    [microZones, selectedLocality]
  );

  const selectedLocalityIncidents = useMemo(
    () => (selectedLocality ? incidentsByLocality.get(selectedLocality.id) ?? [] : []),
    [incidentsByLocality, selectedLocality]
  );

  const showSchematic = basemapStatus === 'unavailable';

  useEffect(() => {
    if (viewMode !== 'map' || showSchematic) return;
    const container = mapContainerRef.current;
    if (!container) return;
    setBasemapStatus('loading');
    const map = L.map(container, {
      center: JABALPUR_CENTER, zoom: DEFAULT_ZOOM, minZoom: 10, maxZoom: 17,
      zoomControl: true, attributionControl: false, scrollWheelZoom: false,
      maxBounds: [[23.07, 79.79], [23.30, 80.12]], maxBoundsViscosity: 0.6,
    });

    const unmountBasemap = mountJabalpurBasemap(map, container, () => setBasemapStatus('ready'), () => setBasemapStatus('unavailable'));
    const observer = new ResizeObserver(() => map.invalidateSize({ animate: false, pan: false }));
    observer.observe(container);
    const markers = markersRef.current;
    mapInstanceRef.current = map;
    zonesLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    return () => {
      observer.disconnect();
      unmountBasemap();
      map.remove();
      markers.clear();
      mapInstanceRef.current = null;
      zonesLayerRef.current = null;
      markersLayerRef.current = null;
    };
  }, [viewMode, showSchematic]);

  // Update synthetic micro-zone polygons
  useEffect(() => {
    const zonesLayer = zonesLayerRef.current;
    if (!zonesLayer) return;
    zonesLayer.clearLayers();

    const assignedSet = new Set(assignedZoneIds ?? []);

    for (const zone of microZones) {
      if (!zone.polygon || zone.polygon.length < 3) continue;
      const isAssigned = assignedSet.has(zone.id);
      const polygon = L.polygon(zone.polygon, {
        color: isAssigned ? '#514AA6' : '#8984D8',
        weight: isAssigned ? 2.5 : 1.5,
        dashArray: '6 5',
        fillColor: '#8984D8',
        fillOpacity: isAssigned ? 0.16 : 0.08,
      });

      polygon.bindPopup(() => createSafeZonePopup(zone.name, zone.label, isAssigned));
      polygon.addTo(zonesLayer);
    }
  }, [microZones, assignedZoneIds, viewMode, showSchematic]);

  useEffect(() => {
    const markersLayer = markersLayerRef.current;
    if (!markersLayer) return;
    markersLayer.clearLayers();
    markersRef.current.clear();
    for (const loc of reviewedLocalities) {
      const matches = incidentsByLocality.get(loc.id) ?? [];
      const marker = L.marker([loc.coordinates.lat, loc.coordinates.lng], {
        icon: buildMarkerIcon(matches.length, getLocalityMarkerColor(matches, false), false),
        alt: loc.name + ' locality marker',
        title: loc.name + ' locality marker',
      });
      marker.bindPopup(() => localityPopup(loc, matches), { maxWidth: 275 });
      marker.on('click', () => {
        setInternalSelectedId(loc.id);
        setDirectoryTab('details');
        onSelectLocalityRef.current?.(loc.id);
      });
      markersRef.current.set(loc.id, marker);
      marker.addTo(markersLayer);
    }
  }, [reviewedLocalities, incidentsByLocality, viewMode, showSchematic]);

  useEffect(() => {
    for (const [id, marker] of markersRef.current) {
      const incidents = incidentsByLocality.get(id) ?? [];
      const selected = id === activeLocalityId;
      marker.setIcon(buildMarkerIcon(incidents.length, getLocalityMarkerColor(incidents, selected), selected));
    }
  }, [activeLocalityId, reviewedLocalities, incidentsByLocality, viewMode, showSchematic]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedLocality?.coordinates) return;
    const marker = markersRef.current.get(selectedLocality.id);
    if (!marker?.isPopupOpen()) {
      map.panTo([selectedLocality.coordinates.lat, selectedLocality.coordinates.lng], {
        animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      });
    }
  }, [selectedLocality, viewMode, showSchematic]);

  const handleResetView = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
    if (showSchematic) setBasemapStatus('loading');
    const map = mapInstanceRef.current;
    map?.closePopup();
    map?.setView(JABALPUR_CENTER, DEFAULT_ZOOM, {
      animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
  };

  // Compute schematic positions for offline/tile-error SVG fallback
  const schematicNodes = useMemo(() => {
    const coords = reviewedLocalities.map((l) => l.coordinates);
    if (coords.length === 0) return [];
    const minLat = Math.min(...coords.map((c) => c.lat)) - 0.012;
    const maxLat = Math.max(...coords.map((c) => c.lat)) + 0.012;
    const minLng = Math.min(...coords.map((c) => c.lng)) - 0.015;
    const maxLng = Math.max(...coords.map((c) => c.lng)) + 0.015;
    const spanLat = Math.max(0.01, maxLat - minLat);
    const spanLng = Math.max(0.01, maxLng - minLng);

    return reviewedLocalities.map((loc) => {
      const x = 40 + ((loc.coordinates.lng - minLng) / spanLng) * 520;
      const y = 330 - ((loc.coordinates.lat - minLat) / spanLat) * 280;
      return { loc, x, y };
    });
  }, [reviewedLocalities]);

  const containerClasses = isFullscreen
    ? 'fixed inset-0 z-50 flex flex-col bg-[var(--surface-bg)] text-[var(--surface-ink)] p-4 sm:p-6 overflow-y-auto'
    : 'rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] text-[var(--surface-ink)] overflow-hidden';

  return (
    <section
      aria-label="Interactive Jabalpur Water Locality Map"
      ref={sectionRef}
      role={isFullscreen ? 'dialog' : undefined}
      aria-modal={isFullscreen || undefined}
      className={`ap-map-workbench ${isFullscreen ? 'is-expanded' : ''} ${compact ? 'is-compact' : ''} ${containerClasses}`}
    >
      {/* Interactive Controls Toolbar */}
      <div className="ap-map-toolbar flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--surface-border)] bg-[var(--surface-card)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          {/* Search input smoothly expanding on focus */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--surface-ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search locality or PIN..."
              aria-label="Search Jabalpur locality or postal PIN"
              className="w-44 sm:w-52 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] pl-8 pr-7 py-1.5 text-xs text-[var(--surface-ink)] placeholder:text-[var(--surface-ink-muted)] transition-colors duration-200"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear locality search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--surface-ink-muted)] hover:text-[var(--surface-ink)]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Issue category filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as IssueCategory | 'all')}
            aria-label="Filter by water issue category"
            className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-2.5 py-1.5 text-xs text-[var(--surface-ink)]"
          >
            <option value="all">All categories</option>
            {ISSUE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {ISSUE_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>

          {/* Incident status filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as IncidentStatus | 'all')}
            aria-label="Filter by incident status"
            className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-2.5 py-1.5 text-xs text-[var(--surface-ink)]"
          >
            {INCIDENT_STATUS_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset map view"
            title="Reset map center to Jabalpur (23.1685, 79.9338)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-subtle)] ap-press"
          >
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'map' ? 'list' : 'map'))}
            aria-pressed={viewMode === 'list'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-subtle)] ap-press"
          >
            {viewMode === 'map' ? (
              <>
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                <span>List View</span>
              </>
            ) : (
              <>
                <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Map View</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            aria-label={isFullscreen ? 'Exit fullscreen map (Escape)' : 'Expand map fullscreen'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-subtle)] ap-press"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Exit</span>
              </>
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Tile failure banner */}
      {showSchematic && viewMode === 'map' && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B7791F]/40 bg-[#B7791F]/10 px-4 py-2 text-xs text-[var(--surface-ink)]"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[var(--status-warning-text)] shrink-0" aria-hidden="true" />
            <span>
              The street layer is unavailable. You can still select reviewed locality points and use the directory.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setBasemapStatus('loading')}
            className="rounded border border-[var(--surface-border)] bg-[var(--surface-card)] px-2 py-0.5 text-[11px] font-medium ap-press"
          >
            Retry street layer
          </button>
        </div>
      )}

      {/* Main Map + Details Split */}
      <div
        className={`ap-map-layout grid grid-cols-1 ${
          compact ? '' : 'lg:grid-cols-12'
        } flex-1`}
      >
        {/* Map / Schematic / Accessible List Canvas */}
        <div
          className={`${
            compact ? '' : 'lg:col-span-8 border-b lg:border-b-0 lg:border-r border-[var(--surface-border)]'
          } ap-map-stage relative flex flex-col`}
        >
          {viewMode === 'list' ? (
            <div
              className={`${
                isFullscreen ? '' : heightClassName
              } ap-map-list p-4 space-y-4 bg-[var(--surface-bg)]`}
              tabIndex={0} role="region" aria-label="Scrollable locality directory"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-editorial text-base font-medium">
                    Jabalpur Locality Directory (Accessible List View)
                  </h3>
                  <p className="text-xs text-[var(--surface-ink-muted)]">
                    Reviewed postal localities and pending entries. Synthetic Demo Zones are not official municipal wards.
                  </p>
                </div>
                <span className="font-tech text-[11px] tabular-nums text-[var(--surface-ink-muted)]">
                  {matchingLocalities.length} localities · {filteredIncidents.length} matching demo incidents
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {matchingLocalities.map((loc) => {
                  const locIncs = incidentsByLocality.get(loc.id) ?? [];
                  const isSelected = loc.id === activeLocalityId;
                  const isPending = loc.validationStatus !== 'reviewed' || !loc.coordinates;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => handleSelectLocality(loc.id)}
                      className={`text-left rounded-xl border p-3 transition-colors ap-press ${
                        isSelected
                          ? 'border-[#514AA6] bg-[#514AA6]/10'
                          : 'border-[var(--surface-border)] bg-[var(--surface-card)] hover:bg-[var(--surface-subtle)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium">{loc.name}</p>
                          <p className="font-tech text-[11px] tabular-nums text-[var(--surface-ink-muted)]">
                            PIN {loc.postalCode} · {loc.parentArea}
                          </p>
                        </div>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-tech text-[10px] uppercase ${
                            isPending
                              ? 'border-[#B7791F]/40 text-[var(--status-warning-text)]'
                              : 'border-[#2F7A5B]/40 text-[var(--status-success-text)]'
                          }`}
                        >
                          {isPending ? 'Pending Pin' : 'Reviewed'}
                        </span>
                      </div>
                      <p className="mt-2 font-tech text-[11px] tabular-nums text-[var(--surface-ink-muted)]">
                        {locIncs.length} active demo incident{locIncs.length === 1 ? '' : 's'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : showSchematic ? (
            /* Offline / Tile Error Interactive SVG Schematic */
            <div
              className={`${
                isFullscreen ? 'min-h-[60vh]' : heightClassName
              } relative flex flex-col justify-between bg-[var(--surface-bg)] p-4`}
            >
              <div className="flex items-center justify-between text-xs text-[var(--surface-ink-muted)]">
                <span className="font-tech uppercase tracking-wider text-[10px]">
                  Jabalpur Reviewed Coordinate Schematic (Offline Fallback)
                </span>
                <span className="font-tech tabular-nums text-[11px]">
                  {reviewedLocalities.length} plotted · {pendingLocalities.length} directory-only
                </span>
              </div>

              <svg
                viewBox="0 0 600 360"
                className="w-full h-full max-h-[360px]"
                role="group"
                aria-label="Jabalpur schematic locality map fallback"
              >
                <rect
                  x="8"
                  y="8"
                  width="584"
                  height="344"
                  rx="12"
                  fill="none"
                  stroke="var(--surface-border)"
                  strokeDasharray="4 4"
                />
                {schematicNodes.map(({ loc, x, y }) => {
                  const locIncs = incidentsByLocality.get(loc.id) ?? [];
                  const isSelected = loc.id === activeLocalityId;
                  const fill = getLocalityMarkerColor(locIncs, isSelected);
                  return (
                    <g
                      key={loc.id}
                      transform={`translate(${x}, ${y})`}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label={`${loc.name}, PIN ${loc.postalCode}, ${locIncs.length} incidents`}
                      onClick={() => handleSelectLocality(loc.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectLocality(loc.id);
                        }
                      }}
                    >
                      <rect
                        x="-18"
                        y="-18"
                        width="36"
                        height="36"
                        rx="6"
                        fill="#8984D8"
                        fillOpacity={isSelected ? 0.16 : 0.07}
                        stroke="#8984D8"
                        strokeDasharray="4 3"
                        strokeWidth={isSelected ? 1.8 : 1}
                      />
                      <circle
                        r={isSelected ? 9 : 7}
                        fill={fill}
                        stroke={isSelected ? '#514AA6' : '#FFFFFF'}
                        strokeWidth={2}
                      />
                      <text
                        y="22"
                        textAnchor="middle"
                        fontSize="10"
                        fill="var(--surface-ink)"
                        fontFamily="Inter, sans-serif"
                        fontWeight={isSelected ? 600 : 500}
                      >
                        {loc.name.split('/')[0].trim()}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          ) : (
            <div className={'ap-map-viewport ' + heightClassName}>
              <div ref={mapContainerRef} data-basemap={basemapStatus} className="ap-map-canvas" />
              {basemapStatus === 'loading' && <p className="ap-map-loading" role="status">Loading Jabalpur streets…</p>}
            </div>
          )}

          {/* Persistent Map Legend + Attribution Bar */}
          <div className="ap-map-legend flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-border)] bg-[var(--surface-card)] px-3.5 py-2 text-[11px] text-[var(--surface-ink-muted)]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2F7A5B]" aria-hidden="true" />
                Verified / Normal
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#B7791F]" aria-hidden="true" />
                Unverified / Under review
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#B83B3B]" aria-hidden="true" />
                Disputed / Contamination alert
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-3.5 rounded-sm border border-dashed border-[#514AA6] bg-[#8984D8]/20"
                  aria-hidden="true"
                />
                Synthetic Demo Zone
              </span>
            </div>
            <span className="font-tech text-[11px]">
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline underline-offset-2">© OpenStreetMap contributors</a>
            </span>
          </div>
        </div>

        {/* Locality Details & Pending Directory Drawer */}
        <aside
          aria-label="Locality details and directory"
          tabIndex={0}
          className={`${
            compact ? 'border-t border-[var(--surface-border)]' : 'lg:col-span-4'
          } ap-map-inspector flex flex-col bg-[var(--surface-card)]`}
        >
          <div className="ap-map-inspector-tabs flex border-b border-[var(--surface-border)] px-3 pt-2.5 gap-2">
            <button
              type="button"
              onClick={() => setDirectoryTab('details')}
              aria-pressed={directoryTab === 'details'}
              className={`pb-2 px-2 text-xs font-medium border-b-2 transition-colors ${
                directoryTab === 'details'
                  ? 'border-[#514AA6] text-[var(--surface-ink)]'
                  : 'border-transparent text-[var(--surface-ink-muted)] hover:text-[var(--surface-ink)]'
              }`}
            >
              Locality Details
            </button>
            <button
              type="button"
              onClick={() => setDirectoryTab('directory')}
              aria-pressed={directoryTab === 'directory'}
              className={`pb-2 px-2 text-xs font-medium border-b-2 transition-colors ${
                directoryTab === 'directory'
                  ? 'border-[#514AA6] text-[var(--surface-ink)]'
                  : 'border-transparent text-[var(--surface-ink-muted)] hover:text-[var(--surface-ink)]'
              }`}
            >
              Directory ({matchingLocalities.length})
            </button>
          </div>

          {directoryTab === 'details' && selectedLocality ? (
            <div className="p-4 space-y-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-editorial text-lg font-medium leading-snug">
                      {selectedLocality.name}
                    </h3>
                    <p className="text-xs text-[var(--surface-ink-muted)]">
                      {selectedLocality.parentArea} · PIN{' '}
                      <span className="font-tech tabular-nums font-medium text-[var(--surface-ink)]">
                        {selectedLocality.postalCode}
                      </span>
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-tech text-[10px] uppercase ${
                      selectedLocality.validationStatus === 'reviewed'
                        ? 'border-[#2F7A5B]/40 bg-[#2F7A5B]/10 text-[var(--status-success-text)]'
                        : 'border-[#B7791F]/40 bg-[#B7791F]/10 text-[var(--status-warning-text)]'
                    }`}
                  >
                    {selectedLocality.validationStatus === 'reviewed'
                      ? 'Reviewed Pin'
                      : 'Pending Pin'}
                  </span>
                </div>

                {selectedLocality.validationStatus !== 'reviewed' && (
                  <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#B7791F]/40 bg-[#B7791F]/10 p-2.5 text-xs">
                    <Info className="h-4 w-4 text-[var(--status-warning-text)] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Coordinates are pending validation. This locality is selectable here without a fabricated map pin.
                    </span>
                  </div>
                )}

                <dl className="mt-3 space-y-1.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] p-3 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--surface-ink-muted)]">Validated</dt>
                    <dd className="font-tech tabular-nums">{selectedLocality.lastValidatedAt}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--surface-ink-muted)]">Source provenance</dt>
                    <dd className="mt-0.5 text-[11px] leading-relaxed">
                      {selectedLocality.source}
                    </dd>
                  </div>
                  {selectedLocality.notes && (
                    <div>
                      <dt className="text-[var(--surface-ink-muted)]">Notes</dt>
                      <dd className="mt-0.5 text-[11px] text-[var(--surface-ink-muted)]">
                        {selectedLocality.notes}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              {/* Synthetic Micro-Zones in Locality */}
              <div>
                <h4 className="font-tech text-[11px] uppercase tracking-wider text-[var(--surface-ink-muted)]">
                  Micro-Zones ({selectedLocalityZones.length})
                </h4>
                <p className="mt-0.5 text-[11px] text-[var(--surface-ink-muted)]">
                  Synthetic Demo Zone — Not an official municipal ward boundary.
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedLocalityZones.map((zone) => {
                    const isAssigned = assignedZoneIds?.includes(zone.id);
                    return (
                      <span
                        key={zone.id}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] ${
                          isAssigned
                            ? 'border-[#514AA6] bg-[#514AA6]/10 text-[#514AA6] dark:text-[#8984D8]'
                            : 'border-[var(--surface-border)] bg-[var(--surface-bg)]'
                        }`}
                      >
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                        <span>{zone.name}</span>
                        {isAssigned && (
                          <span className="font-tech text-[9px] uppercase">(Assigned)</span>
                        )}
                      </span>
                    );
                  })}
                  {selectedLocalityZones.length === 0 && (
                    <span className="text-xs text-[var(--surface-ink-muted)]">
                      No synthetic micro-zones defined yet.
                    </span>
                  )}
                </div>
              </div>

              {/* Active Incidents in Locality */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-tech text-[11px] uppercase tracking-wider text-[var(--surface-ink-muted)]">
                    Active Incidents ({selectedLocalityIncidents.length})
                  </h4>
                  <span className="rounded border border-[#8984D8]/40 px-1.5 py-0.5 font-tech text-[10px] text-[#514AA6] dark:text-[#8984D8]">
                    Demonstration data
                  </span>
                </div>

                {selectedLocalityIncidents.length === 0 ? (
                  <p className="mt-2 rounded-xl border border-dashed border-[var(--surface-border)] p-3 text-xs text-[var(--surface-ink-muted)]">
                    No incidents match the active filters in {selectedLocality.name}.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {selectedLocalityIncidents.map((inc) => (
                      <li
                        key={inc.id}
                        className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] p-3 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-tech text-[11px] font-semibold">{inc.id}</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 font-tech text-[10px] uppercase ${
                              STATUS_BADGE_CLASSES[inc.status]
                            }`}
                          >
                            {inc.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="font-medium leading-snug">{inc.title}</p>
                        <p className="text-[11px] text-[var(--surface-ink-muted)]">
                          {ISSUE_CATEGORY_LABELS[inc.category]}
                          {inc.landmark ? ` · ${inc.landmark}` : ''}
                        </p>
                        <div className="flex items-center justify-between pt-1 text-[11px]">
                          <span className="font-tech tabular-nums text-[var(--surface-ink-muted)]">
                            {inc.distinctReporterIds.length} reporter(s) ·{' '}
                            {inc.confirmationUserIds.length} confirmation(s)
                          </span>
                          <Link
                            to={`/citizen/incidents/${inc.id}`}
                            className="font-medium text-[#514AA6] dark:text-[#8984D8] hover:underline"
                          >
                            Details
                          </Link>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            /* Locality Directory Drawer (Reviewed vs Pending Localities without coordinates) */
            <div className="p-4 space-y-4">
              <div>
                <h4 className="font-tech text-[11px] uppercase tracking-wider text-[var(--surface-ink-muted)]">
                  Reviewed Map Localities ({reviewedLocalities.length})
                </h4>
                <ul className="mt-2 space-y-1.5">
                  {reviewedLocalities.map((loc) => {
                    const count = (incidentsByLocality.get(loc.id) ?? []).length;
                    const isSelected = loc.id === activeLocalityId;
                    return (
                      <li key={loc.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectLocality(loc.id)}
                          className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                            isSelected
                              ? 'border-[#514AA6] bg-[#514AA6]/10'
                              : 'border-[var(--surface-border)] bg-[var(--surface-bg)] hover:bg-[var(--surface-subtle)]'
                          }`}
                        >
                          <span className="truncate font-medium">{loc.name}</span>
                          <span className="font-tech text-[11px] tabular-nums text-[var(--surface-ink-muted)] shrink-0 ml-2">
                            {loc.postalCode} · {count}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="border-t border-[var(--surface-border)] pt-3">
                <div className="flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 text-[var(--status-warning-text)]" aria-hidden="true" />
                  <h4 className="font-tech text-[11px] uppercase tracking-wider text-[var(--surface-ink-muted)]">
                    Pending Validation — No Map Pin ({pendingLocalities.length})
                  </h4>
                </div>
                <p className="mt-1 text-[11px] text-[var(--surface-ink-muted)]">
                  Listed here without fabricated map coordinates until centroid &amp; PIN verification completes.
                </p>
                <ul className="mt-2 space-y-1.5">
                  {pendingLocalities.map((loc) => {
                    const count = (incidentsByLocality.get(loc.id) ?? []).length;
                    const isSelected = loc.id === activeLocalityId;
                    return (
                      <li key={loc.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectLocality(loc.id)}
                          className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                            isSelected
                              ? 'border-[#514AA6] bg-[#514AA6]/10'
                              : 'border-[var(--surface-border)] bg-[var(--surface-bg)] hover:bg-[var(--surface-subtle)]'
                          }`}
                        >
                          <div>
                            <p className="font-medium">{loc.name}</p>
                            <p className="font-tech text-[10px] text-[var(--surface-ink-muted)]">
                              PIN: {loc.postalCode} · {loc.parentArea}
                            </p>
                          </div>
                          <span className="rounded-full border border-[#B7791F]/40 px-2 py-0.5 font-tech text-[10px] text-[var(--status-warning-text)]">
                            {count} inc
                          </span>
                        </button>
                      </li>
                    );
                  })}
                  {pendingLocalities.length === 0 && (
                    <li className="text-xs text-[var(--surface-ink-muted)]">
                      No pending localities match your search.
                    </li>
                  )}
                </ul>
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
};
