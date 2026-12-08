import React, { Suspense, useMemo, useState } from 'react';
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileText,
  Lock,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Network,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { AquaPulseLogo } from '@/components/brand/AquaPulseLogo';
import type { JabalpurMapProps } from '@/components/maps/mapContract';
import { JABALPUR_LOCALITIES, INITIAL_MICRO_ZONES } from '@/data/registry/jabalpurLocalities';
import { INITIAL_INCIDENTS, THESIS_TANKER_WORKED_EXAMPLE } from '@/data/demo/seedData';
import { computeTankerAllocation } from '@/domain/algorithms/tankerAllocation';
import { ISSUE_CATEGORY_LABELS } from '@/domain/schemas';
import type { IssueCategory, Profile } from '@/domain/entities';

const LazyJabalpurMap = React.lazy(() =>
  import('@/components/maps/JabalpurMap').then((m) => ({ default: m.JabalpurMap }))
) as React.LazyExoticComponent<React.FC<JabalpurMapProps>>;

interface PublicLayoutProps {
  title: string;
  eyebrow: string;
  description: string;
  children: React.ReactNode;
}

const PublicLayout: React.FC<PublicLayoutProps> = ({
  title,
  eyebrow,
  description,
  children,
}) => {
  const { user, theme, toggleTheme } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isDark = theme === 'dark';
  const pageBg = isDark ? 'bg-[#111214] text-[#F4F3EF]' : 'bg-[#F4F3EF] text-[#17181B]';
  const navBg = isDark
    ? 'border-[#34363C] bg-[#111214] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const launchRoute =
    user?.role === 'admin' || user?.role === 'coordinator' ? '/admin' : '/citizen/copilot';

  const navLinks = [
    { label: 'Explore', to: '/explore' },
    { label: 'Research', to: '/research' },
    { label: 'Methodology', to: '/methodology' },
    { label: 'Privacy', to: '/privacy' },
  ];

  return (
    <div className={`min-h-screen flex flex-col ${pageBg}`}>
      <header className={`sticky top-0 z-40 border-b ${navBg}`}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="AquaPulse Home" className="shrink-0">
            <AquaPulseLogo variant={isDark ? 'dark' : 'light'} size="sm" />
          </Link>

          <nav aria-label="Public pages navigation" className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `transition-colors ${
                    isActive
                      ? isDark
                        ? 'text-[#8984D8]'
                        : 'text-[#514AA6]'
                      : `${mutedText} hover:text-[#8984D8]`
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className={`rounded-lg border p-2 ap-press ${
                isDark
                  ? 'border-[#34363C] bg-[#1B1C20] hover:bg-[#28292E]'
                  : 'border-[#D9D9D5] bg-[#FFFFFF] hover:bg-[#E9E8E4]'
              }`}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to="/demo"
              className={`rounded-lg border px-3.5 py-2 text-xs font-medium ap-press ${
                isDark
                  ? 'border-[#34363C] bg-[#1B1C20] hover:bg-[#28292E]'
                  : 'border-[#D9D9D5] bg-[#FFFFFF] hover:bg-[#E9E8E4]'
              }`}
            >
              {user ? user.accountLabel : 'Demo Sign-In'}
            </Link>

            <Link
              to={launchRoute}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium ap-press ${
                isDark
                  ? 'bg-[#F4F3EF] text-[#111214] hover:bg-[#E9E8E4]'
                  : 'bg-[#17181B] text-[#F4F3EF] hover:bg-[#28292E]'
              }`}
            >
              <span>Launch App</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className={`rounded-lg border p-2 ${
                isDark ? 'border-[#34363C] bg-[#1B1C20]' : 'border-[#D9D9D5] bg-[#FFFFFF]'
              }`}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className={`rounded-lg border p-2 ${
                isDark ? 'border-[#34363C] bg-[#1B1C20]' : 'border-[#D9D9D5] bg-[#FFFFFF]'
              }`}
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className={`h-full w-72 max-w-[85vw] border-l p-5 flex flex-col justify-between ${
              isDark
                ? 'border-[#34363C] bg-[#111214] text-[#F4F3EF]'
                : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between border-b border-inherit pb-4">
                <AquaPulseLogo variant={isDark ? 'dark' : 'light'} size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-1.5"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <nav className="mt-5 flex flex-col gap-1.5 text-sm font-medium">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 hover:bg-black/5 dark:hover:bg-white/5"
                >
                  Home
                </Link>
                {navLinks.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `rounded-lg px-3 py-2 ${
                        isActive ? 'bg-[#514AA6] text-white' : 'hover:bg-black/5 dark:hover:bg-white/5'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </div>

            <div className="space-y-2 border-t border-inherit pt-4">
              <Link
                to="/demo"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full rounded-lg border border-inherit px-4 py-2 text-center text-xs font-medium"
              >
                Demo Access
              </Link>
              <Link
                to={launchRoute}
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full rounded-lg bg-[#514AA6] px-4 py-2 text-center text-xs font-medium text-white"
              >
                Launch App
              </Link>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="max-w-3xl pb-8 border-b border-inherit">
          <p className={`font-tech text-xs uppercase tracking-[0.18em] ${isDark ? 'text-[#8984D8]' : 'text-[#514AA6]'}`}>
            {eyebrow}
          </p>
          <h1 className="mt-3 font-editorial text-3xl sm:text-5xl font-normal leading-tight">
            {title}
          </h1>
          <p className={`mt-4 text-base leading-relaxed ${mutedText}`}>{description}</p>
        </div>

        <div className="mt-10">{children}</div>
      </main>

      <footer
        className={`border-t py-8 px-4 sm:px-6 lg:px-8 text-xs ${
          isDark ? 'border-[#34363C] text-[#AEAFB5]' : 'border-[#D9D9D5] text-[#62646C]'
        }`}
      >
        <div className="mx-auto max-w-7xl flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p>
            AquaPulse Demonstration · Local browser IndexedDB persistence · © OpenStreetMap contributors.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link to="/" className="hover:underline">Home</Link>
            <Link to="/explore" className="hover:underline">Explore</Link>
            <Link to="/research" className="hover:underline">Research</Link>
            <Link to="/methodology" className="hover:underline">Methodology</Link>
            <Link to="/privacy" className="hover:underline">Privacy</Link>
            <Link to="/demo" className="hover:underline">Demo Sign-In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

// ============================================================================
// 1. EXPLORE PAGE (/explore)
// ============================================================================
export const ExplorePage: React.FC = () => {
  const { snapshot, theme } = useApp();
  const isDark = theme === 'dark';

  const localities = snapshot?.localities ?? JABALPUR_LOCALITIES;
  const microZones = snapshot?.microZones ?? INITIAL_MICRO_ZONES;
  const incidents = snapshot?.incidents ?? INITIAL_INCIDENTS;

  const [selectedLocalityId, setSelectedLocalityId] = useState<string>('loc-vijay-nagar');
  const [searchQuery, setSearchQuery] = useState('');
  const [validationFilter, setValidationFilter] = useState<'all' | 'reviewed' | 'pending_validation'>('all');
  const [categoryFilter, setCategoryFilter] = useState<IssueCategory | 'all'>('all');

  const cardBg = isDark ? 'bg-[#1B1C20] border-[#34363C]' : 'bg-[#FFFFFF] border-[#D9D9D5]';
  const subtleBg = isDark ? 'bg-[#28292E] border-[#34363C]' : 'bg-[#E9E8E4] border-[#D9D9D5]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const filteredLocalities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return localities.filter((loc) => {
      if (validationFilter !== 'all' && loc.validationStatus !== validationFilter) return false;
      if (!q) return true;
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.postalCode.toLowerCase().includes(q) ||
        loc.parentArea.toLowerCase().includes(q)
      );
    });
  }, [localities, searchQuery, validationFilter]);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      if (categoryFilter !== 'all' && inc.category !== categoryFilter) return false;
      return true;
    });
  }, [incidents, categoryFilter]);

  return (
    <PublicLayout
      eyebrow="Jabalpur Civic Explorer"
      title="Localities, synthetic micro-zones, and public incidents"
      description="Explore reviewed District STD-PIN locality coordinates alongside clearly labelled synthetic micro-zones. Localities awaiting coordinate validation (including Shakti Nagar) remain visible in the directory without fabricated map pins."
    >
      {/* Full-width Map */}
      <section aria-label="Interactive Jabalpur Map" className={`rounded-2xl border p-2 ${cardBg}`}>
        <Suspense
          fallback={
            <div className="flex h-[480px] items-center justify-center rounded-xl text-sm opacity-70">
              Loading interactive Jabalpur demonstration map...
            </div>
          }
        >
          <LazyJabalpurMap
            localities={localities}
            microZones={microZones}
            incidents={filteredIncidents}
            selectedLocalityId={selectedLocalityId}
            onSelectLocality={(id) => setSelectedLocalityId(id)}
            heightClassName="h-[480px]"
            defaultCategoryFilter={categoryFilter}
          />
        </Suspense>
      </section>

      {/* Locality Directory */}
      <section aria-labelledby="directory-heading" className="mt-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="directory-heading" className="font-editorial text-2xl font-normal">
              Jabalpur Locality Directory ({filteredLocalities.length})
            </h2>
            <p className={`mt-1 text-xs ${mutedText}`}>
              Postal PIN codes reflect postal areas, not official municipal ward boundaries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                className={`pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${mutedText}`}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search locality or PIN..."
                aria-label="Search locality or PIN"
                className={`rounded-lg border pl-8 pr-3 py-1.5 text-xs ${
                  isDark
                    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
                    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]'
                }`}
              />
            </div>

            <select
              value={validationFilter}
              onChange={(e) =>
                setValidationFilter(e.target.value as 'all' | 'reviewed' | 'pending_validation')
              }
              aria-label="Filter by coordinate validation status"
              className={`rounded-lg border px-3 py-1.5 text-xs ${
                isDark
                  ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
                  : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]'
              }`}
            >
              <option value="all">All validation statuses</option>
              <option value="reviewed">Reviewed coordinates only</option>
              <option value="pending_validation">Pending validation only</option>
            </select>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredLocalities.map((loc) => {
            const isSelected = loc.id === selectedLocalityId;
            const zoneCount = microZones.filter((z) => z.localityId === loc.id).length;
            const incCount = incidents.filter((i) => i.localityId === loc.id).length;
            const isPending = loc.validationStatus === 'pending_validation' || !loc.coordinates;

            return (
              <div
                key={loc.id}
                className={`rounded-xl border p-4 transition-colors ${cardBg} ${
                  isSelected ? 'ring-2 ring-[#8984D8]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">{loc.name}</h3>
                    <p className={`text-xs ${mutedText}`}>
                      PIN: <span className="font-tech">{loc.postalCode}</span> · {loc.parentArea}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 font-tech text-[10px] uppercase tracking-wider ${
                      isPending
                        ? 'bg-[#B7791F]/15 text-[var(--status-warning-text)]'
                        : 'bg-[#2F7A5B]/15 text-[var(--status-success-text)]'
                    }`}
                  >
                    {isPending ? 'Pending' : 'Reviewed'}
                  </span>
                </div>

                {loc.coordinates ? (
                  <p className={`mt-2.5 font-tech text-[11px] tabular-nums ${mutedText}`}>
                    Centroid: {loc.coordinates.lat.toFixed(4)}, {loc.coordinates.lng.toFixed(4)}
                  </p>
                ) : (
                  <p className="mt-2.5 text-[11px] text-[var(--status-warning-text)]">
                    Coordinates pending review — listed without fabricated map placement.
                  </p>
                )}

                {loc.notes && (
                  <p className={`mt-1.5 text-xs leading-relaxed ${mutedText}`}>{loc.notes}</p>
                )}

                <div className="mt-4 flex items-center justify-between border-t border-inherit pt-3 text-xs">
                  <span className={mutedText}>
                    {zoneCount} zone(s) · {incCount} incident(s)
                  </span>
                  {loc.coordinates ? (
                    <button
                      type="button"
                      onClick={() => setSelectedLocalityId(loc.id)}
                      className={`inline-flex items-center gap-1 font-medium ${
                        isDark ? 'text-[#8984D8]' : 'text-[#514AA6]'
                      } hover:underline`}
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Focus map</span>
                    </button>
                  ) : (
                    <span className={`font-tech text-[11px] ${mutedText}`}>List-selectable</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Public Incident Summaries */}
      <section aria-labelledby="incidents-heading" className="mt-14">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 id="incidents-heading" className="font-editorial text-2xl font-normal">
              Public Incident Summaries ({filteredIncidents.length})
            </h2>
            <p className={`mt-1 text-xs ${mutedText}`}>
              Grouped observations aggregated by synthetic micro-zone and 24-hour window (no personal data).
            </p>
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as IssueCategory | 'all')}
            aria-label="Filter public incidents by category"
            className={`rounded-lg border px-3 py-1.5 text-xs ${
              isDark
                ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
                : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]'
            }`}
          >
            <option value="all">All categories</option>
            {(Object.keys(ISSUE_CATEGORY_LABELS) as IssueCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {ISSUE_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredIncidents.map((inc) => {
            const loc = localities.find((l) => l.id === inc.localityId);
            const zone = microZones.find((z) => z.id === inc.zoneId);

            return (
              <article key={inc.id} className={`rounded-xl border p-5 ${cardBg}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-tech text-xs font-semibold text-[#8984D8]">{inc.id}</span>
                  <span className={`rounded-full border px-2.5 py-0.5 font-tech text-[10px] uppercase ${subtleBg}`}>
                    {inc.status.replace('_', ' ')}
                  </span>
                </div>
                <h3 className="mt-2 font-editorial text-lg font-medium">{inc.title}</h3>
                <p className={`mt-1 text-xs ${mutedText}`}>
                  {loc?.name ?? inc.localityId} · {zone?.name ?? inc.zoneId} ·{' '}
                  {ISSUE_CATEGORY_LABELS[inc.category]}
                </p>
                <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>{inc.summary}</p>
                <div className={`mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-inherit pt-3 text-xs ${mutedText}`}>
                  <span>
                    {inc.reportIds.length} report(s) · {inc.distinctReporterIds.length} distinct account(s)
                  </span>
                  <span>{inc.confirmationUserIds.length} confirmation(s)</span>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </PublicLayout>
  );
};

// ============================================================================
// 2. RESEARCH PAGE (/research)
// ============================================================================
export const ResearchPage: React.FC = () => {
  const { theme } = useApp();
  const isDark = theme === 'dark';
  const cardBg = isDark ? 'bg-[#1B1C20] border-[#34363C]' : 'bg-[#FFFFFF] border-[#D9D9D5]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  return (
    <PublicLayout
      eyebrow="Research & Provenance"
      title="Academic grounding, geographic sources, and explicit boundaries"
      description="AquaPulse translates concepts from the AquaGrid AI Master Thesis into an interactive civic demonstration for Jabalpur while keeping every boundary between real public directories and synthetic data explicit."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className={`rounded-2xl border p-6 ${cardBg}`}>
          <p className="font-tech text-xs uppercase tracking-wider text-[#8984D8]">
            01 · Thesis Foundation
          </p>
          <h2 className="mt-2 font-editorial text-2xl font-normal">
            AquaGrid AI Master Thesis &amp; Ramnagara Reference
          </h2>
          <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
            The platform structure draws from the AquaGrid AI Master Thesis across civic reporting,
            deterministic incident clustering, network vulnerability testing, tanker routing, and
            short-term demand forecasting.
          </p>
          <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
            Where the thesis mentions the Ramnagara water treatment facility as regional context,
            AquaPulse models an explicitly fictional schematic (<strong className="font-medium">Ramnagara Intake (Synthetic)</strong>{' '}
            feeding <strong className="font-medium">Treatment Plant Alpha (Synthetic)</strong>). It
            does not claim to depict actual buried Jabalpur Municipal Corporation pipeline drawings.
          </p>
        </section>

        <section className={`rounded-2xl border p-6 ${cardBg}`}>
          <p className="font-tech text-xs uppercase tracking-wider text-[#8984D8]">
            02 · Geographic Provenance
          </p>
          <h2 className="mt-2 font-editorial text-2xl font-normal">
            District Administration Jabalpur STD-PIN Directory
          </h2>
          <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
            Locality names and postal PIN codes are curated from the District Administration Jabalpur
            STD-PIN directory (<span className="font-tech">jabalpur.nic.in/en/std-pin-codes/</span>).
            PIN codes represent postal delivery areas and are explicitly documented as{' '}
            <strong className="font-medium">not</strong> official municipal ward boundaries.
          </p>
          <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
            Micro-zones (e.g., Vijay Nagar A, Vijay Nagar B) are labelled synthetic demonstration grids
            for testing zone-scoped administration. Pending entries like Shakti Nagar, Anand Nagar,
            Amkhera, and Maharajpur remain selectable without fabricated map pins.
          </p>
        </section>

        <section className={`rounded-2xl border p-6 ${cardBg}`}>
          <p className="font-tech text-xs uppercase tracking-wider text-[var(--status-warning-text)]">
            03 · Prototype Limitations
          </p>
          <h2 className="mt-2 font-editorial text-2xl font-normal">
            What this hackathon demonstration intentionally does not do
          </h2>
          <ul className={`mt-4 space-y-2.5 text-sm ${mutedText}`}>
            <li>• Local browser IndexedDB storage replaces a multi-tenant cloud database.</li>
            <li>• Demo profiles switch roles without real passwords or cryptographic JWT claims.</li>
            <li>• Demand curves, pipeline capacities, and tanker fleets are synthetic worked datasets.</li>
            <li>• No automated municipal dispatch or live SCADA valve actuation occurs.</li>
          </ul>
        </section>

        <section className={`rounded-2xl border p-6 ${cardBg}`}>
          <p className="font-tech text-xs uppercase tracking-wider text-[var(--status-success-text)]">
            04 · Production Municipal Requirements
          </p>
          <h2 className="mt-2 font-editorial text-2xl font-normal">
            Pathway from prototype to city operations
          </h2>
          <ul className={`mt-4 space-y-2.5 text-sm ${mutedText}`}>
            <li>• Replace synthetic grids with official GIS municipal ward &amp; DMA shapefiles.</li>
            <li>• Integrate authenticated operator accounts and Supabase Row-Level Security (RLS).</li>
            <li>• Connect calibrated flow-meter and reservoir level telemetry to replace synthetic baselines.</li>
            <li>• Establish formal SLA escalation protocols with municipal water-works engineers.</li>
          </ul>
        </section>
      </div>
    </PublicLayout>
  );
};

// ============================================================================
// 3. METHODOLOGY PAGE (/methodology)
// ============================================================================
export const MethodologyPage: React.FC = () => {
  const { theme } = useApp();
  const isDark = theme === 'dark';
  const cardBg = isDark ? 'bg-[#1B1C20] border-[#34363C]' : 'bg-[#FFFFFF] border-[#D9D9D5]';
  const subtleBg = isDark ? 'bg-[#28292E] border-[#34363C]' : 'bg-[#E9E8E4] border-[#D9D9D5]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const priorityExample = useMemo(
    () =>
      computeTankerAllocation({
        strategy: 'priority',
        ...THESIS_TANKER_WORKED_EXAMPLE,
      }),
    []
  );

  const equitableExample = useMemo(
    () =>
      computeTankerAllocation({
        strategy: 'equitable',
        ...THESIS_TANKER_WORKED_EXAMPLE,
      }),
    []
  );

  return (
    <PublicLayout
      eyebrow="Algorithmic Methodology"
      title="Deterministic rules, transparent weights, and worked examples"
      description="Inspect the exact deterministic algorithms powering AquaPulse—from incident grouping weights to graph reachability, whole-trip tanker allocation, and forecast benchmarking."
    >
      <div className="space-y-8">
        {/* Incident Aggregation */}
        <section className={`rounded-2xl border p-6 sm:p-8 ${cardBg}`}>
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-[#8984D8]" aria-hidden="true" />
            <h2 className="font-editorial text-2xl font-normal">
              1. Incident Aggregation Weights (24-Hour Window)
            </h2>
          </div>
          <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
            Incoming reports are matched against existing active incidents within the{' '}
            <strong className="font-medium">same synthetic micro-zone</strong> and a{' '}
            <strong className="font-medium">24-hour observation window</strong>. Separate micro-zones
            never auto-merge into one local incident.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { weight: '35%', label: 'Micro-Zone Match', desc: 'Exact zone boundary match required' },
              { weight: '30%', label: 'Category Match', desc: 'Exact or compatible issue type' },
              { weight: '20%', label: 'Time Proximity', desc: 'Linear decay across 24h window' },
              { weight: '15%', label: 'Text Similarity', desc: 'Jaccard overlap on non-stop tokens' },
            ].map((w) => (
              <div key={w.label} className={`rounded-xl border p-4 ${subtleBg}`}>
                <p className="font-tech text-2xl font-semibold text-[#8984D8]">{w.weight}</p>
                <p className="mt-1 text-xs font-semibold">{w.label}</p>
                <p className={`mt-1 text-[11px] ${mutedText}`}>{w.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Digital Twin Reachability */}
        <section className={`rounded-2xl border p-6 sm:p-8 ${cardBg}`}>
          <div className="flex items-center gap-2.5">
            <Network className="h-5 w-5 text-[#8984D8]" aria-hidden="true" />
            <h2 className="font-editorial text-2xl font-normal">
              2. Digital Twin Graph Reachability
            </h2>
          </div>
          <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
            When pipelines are toggled to <span className="font-tech">failed</span>, the engine
            constructs an active directed adjacency graph from source intake nodes and performs a
            breadth-first traversal (BFS). Flow out of each node splits proportionally by active
            downstream edge capacity, capped by edge capacity and receiving node capacity. Demand nodes
            are classified as <span className="font-tech">supplied</span>,{' '}
            <span className="font-tech">partial</span>, or <span className="font-tech">cut_off</span>.
          </p>
        </section>

        {/* Tanker Allocation Worked Example */}
        <section className={`rounded-2xl border p-6 sm:p-8 ${cardBg}`}>
          <div className="flex items-center gap-2.5">
            <Truck className="h-5 w-5 text-[#8984D8]" aria-hidden="true" />
            <h2 className="font-editorial text-2xl font-normal">
              3. Tanker Allocation Worked Example (50,000 L Fleet Cap)
            </h2>
          </div>
          <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
            Thesis Section 09 worked baseline: three zones requesting{' '}
            <span className="font-tech">40,000 L</span>, <span className="font-tech">30,000 L</span>,
            and <span className="font-tech">20,000 L</span> (<span className="font-tech">90,000 L</span>{' '}
            total demand) served by <span className="font-tech">10</span> tankers of{' '}
            <span className="font-tech">5,000 L</span> capacity performing{' '}
            <span className="font-tech">1</span> trip (<span className="font-tech">50,000 L</span>{' '}
            maximum deliverable). Below is live output computed directly from{' '}
            <span className="font-tech">computeTankerAllocation</span>:
          </p>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {[
              { title: 'Priority-Weighted Strategy', res: priorityExample },
              { title: 'Equitable Coverage Strategy', res: equitableExample },
            ].map(({ title, res }) => (
              <div key={title} className={`rounded-xl border p-4 ${subtleBg}`}>
                <h3 className="text-sm font-semibold">{title}</h3>
                <p className={`mt-1 text-xs ${mutedText}`}>
                  Delivered: {res.totalWaterDeliveredLiters.toLocaleString()} L · Unmet:{' '}
                  {res.totalRemainingDemandLiters.toLocaleString()} L
                </p>
                <div className="mt-3 space-y-2 text-xs">
                  {res.allocations.map((a) => (
                    <div
                      key={a.zoneId}
                      className="flex items-center justify-between border-b border-inherit pb-1.5"
                    >
                      <span>
                        {a.zoneName} (Demand {(a.demandLiters / 1000).toFixed(0)}k L)
                      </span>
                      <span className="font-tech font-medium">
                        {a.tripsAllocated} trip(s) · {a.waterDeliveredLiters.toLocaleString()} L
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Forecasting Split */}
        <section className={`rounded-2xl border p-6 sm:p-8 ${cardBg}`}>
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-[#8984D8]" aria-hidden="true" />
            <h2 className="font-editorial text-2xl font-normal">
              4. Forecasting Evaluation (70 / 15 / 15 Chronological Split)
            </h2>
          </div>
          <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
            Synthetic daily zone demand series are partitioned chronologically without shuffling:{' '}
            <strong className="font-medium">70%</strong> training,{' '}
            <strong className="font-medium">15%</strong> validation, and{' '}
            <strong className="font-medium">15%</strong> holdout test. Mean Absolute Error (MAE) and
            Root Mean Squared Error (RMSE) are computed transparently against a moving-average
            baseline so operators see plainly whether the fitted model outperforms the baseline.
          </p>
        </section>
      </div>
    </PublicLayout>
  );
};

// ============================================================================
// 4. PRIVACY PAGE (/privacy)
// ============================================================================
export const PrivacyPage: React.FC = () => {
  const { theme } = useApp();
  const isDark = theme === 'dark';
  const cardBg = isDark ? 'bg-[#1B1C20] border-[#34363C]' : 'bg-[#FFFFFF] border-[#D9D9D5]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  return (
    <PublicLayout
      eyebrow="Privacy & Security Architecture"
      title="Data minimization by design"
      description="AquaPulse excludes sensitive personal identity data and residential GPS precision across every schema, upload helper, and map surface."
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className={`rounded-2xl border p-6 ${cardBg}`}>
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-[var(--status-danger-text)]" aria-hidden="true" />
            <h2 className="font-editorial text-xl font-medium">Strict Aadhaar &amp; ID Exclusion</h2>
          </div>
          <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
            Zod validation schemas reject 12-digit Aadhaar-like number sequences inside report
            descriptions, community post titles, and post bodies. The evidence uploader also blocks
            filenames referencing Aadhaar, passport, or PAN cards—permitting only non-sensitive water
            evidence or the fictional AquaPulse demo card.
          </p>
        </section>

        <section className={`rounded-2xl border p-6 ${cardBg}`}>
          <div className="flex items-center gap-2.5">
            <MapPin className="h-5 w-5 text-[#8984D8]" aria-hidden="true" />
            <h2 className="font-editorial text-xl font-medium">No Residential Coordinates</h2>
          </div>
          <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
            Citizen reports capture locality, synthetic micro-zone, and an optional public landmark
            (such as a road crossing or tank lane). Precise household latitude/longitude is never
            requested, stored, or rendered as residential markers on public maps.
          </p>
        </section>

        <section className={`rounded-2xl border p-6 ${cardBg}`}>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[var(--status-success-text)]" aria-hidden="true" />
            <h2 className="font-editorial text-xl font-medium">Local Metadata Stripping</h2>
          </div>
          <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
            Uploaded JPEG, PNG, or WebP evidence images are re-encoded in-browser via HTML5 Canvas
            before generating local preview data URLs and SHA-256 digests, stripping camera EXIF tags
            and GPS headers while checking for potential blur warnings.
          </p>
        </section>

        <section className={`rounded-2xl border p-6 ${cardBg}`}>
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-[#8984D8]" aria-hidden="true" />
            <h2 className="font-editorial text-xl font-medium">Deferred Supabase RLS Architecture</h2>
          </div>
          <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
            While this prototype uses local IndexedDB persistence behind a repository interface,
            production deployment targets Supabase Postgres with Row-Level Security (RLS) policies:
            citizens read/write only their own reports and public locality summaries, while locality
            admins review only their assigned <span className="font-tech">zone_id</span> scope.
          </p>
        </section>
      </div>
    </PublicLayout>
  );
};

// ============================================================================
// 5. AUTH DEMO PAGE (/demo and /auth)
// ============================================================================
export const AuthDemoPage: React.FC = () => {
  const {
    user,
    demoProfiles,
    signInDemo,
    signOut,
    guestPromptDraft,
    setGuestPromptDraft,
    snapshot,
    theme,
  } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const communityDestination = params.get('return') === 'community-new' ? '/community/new' : null;
  const [signingInId, setSigningInId] = useState<string | null>(null);

  const isDark = theme === 'dark';
  const cardBg = isDark ? 'bg-[#1B1C20] border-[#34363C]' : 'bg-[#FFFFFF] border-[#D9D9D5]';
  const subtleBg = isDark ? 'bg-[#28292E] border-[#34363C]' : 'bg-[#E9E8E4] border-[#D9D9D5]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const localities = snapshot?.localities ?? JABALPUR_LOCALITIES;
  const microZones = snapshot?.microZones ?? INITIAL_MICRO_ZONES;

  const handleSelectProfile = async (prof: Profile) => {
    setSigningInId(prof.id);
    try {
      const signed = await signInDemo(prof.id);
      if (communityDestination) {
        navigate(communityDestination);
      } else if (signed.role === 'admin' || signed.role === 'coordinator') {
        navigate('/admin');
      } else {
        navigate('/citizen/copilot');
      }
    } finally {
      setSigningInId(null);
    }
  };

  const draftLocalityName = guestPromptDraft?.localityId
    ? localities.find((l) => l.id === guestPromptDraft.localityId)?.name ?? guestPromptDraft.localityId
    : undefined;

  return (
    <PublicLayout
      eyebrow="Demonstration Access Screen"
      title="Choose a fictional demonstration profile"
      description="Switch instantly between Citizen, Locality Administrator, and City Coordinator viewpoints to test the full AquaPulse workflow."
    >
      {/* Explicit Local Demo Boundary Notice */}
      <div
        role="note"
        className={`rounded-2xl border p-5 ${
          isDark
            ? 'border-[#8984D8]/40 bg-[#1B1C20] text-[#F4F3EF]'
            : 'border-[#514AA6]/30 bg-[#FFFFFF] text-[#17181B]'
        }`}
      >
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#8984D8]" aria-hidden="true" />
          <div className="text-sm leading-relaxed">
            <p className="font-semibold">
              Local Demonstration Mode — No Real Passwords or Production Security Boundary
            </p>
            <p className={`mt-1 text-xs sm:text-sm ${mutedText}`}>
              All five profiles below are fictional demo accounts backed strictly by local browser
              IndexedDB and localStorage. They do not authenticate against a remote server or
              protect sensitive municipal data.
            </p>
          </div>
        </div>
      </div>

      {/* Preserved Guest Prompt Draft Preview */}
      {guestPromptDraft && (
        <div className={`mt-6 rounded-2xl border p-5 ${cardBg}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-tech text-xs uppercase tracking-wider text-[#8984D8]">
                Saved Observation Draft Ready
              </p>
              <p className="mt-1.5 text-sm font-medium leading-relaxed">
                “{guestPromptDraft.text}”
              </p>
              <p className={`mt-1 text-xs ${mutedText}`}>
                {draftLocalityName ? `Selected locality: ${draftLocalityName} · ` : ''}
                Signing into a Citizen profile will open Pulse Copilot with this draft preloaded.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setGuestPromptDraft(null)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${subtleBg}`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Discard draft</span>
            </button>
          </div>
        </div>
      )}

      {/* Active Session Banner */}
      {user && (
        <div className={`mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${cardBg}`}>
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-[var(--status-success-text)]" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">
                Currently active: {user.accountLabel} ({user.alias})
              </p>
              <p className={`text-xs ${mutedText}`}>
                Role: <span className="font-tech uppercase">{user.role}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              to={user.role === 'admin' || user.role === 'coordinator' ? '/admin' : '/citizen/copilot'}
              className="rounded-lg bg-[#514AA6] px-4 py-2 text-xs font-medium text-white hover:bg-[#433C91] ap-press"
            >
              Return to workspace
            </Link>
            <button
              type="button"
              onClick={() => signOut()}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium ap-press ${subtleBg}`}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}

      {/* 5 Fictional Profiles */}
      <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {demoProfiles.map((prof) => {
          const isCurrent = user?.id === prof.id;
          const loc = localities.find((l) => l.id === prof.localityId);
          const homeZone = microZones.find((z) => z.id === prof.zoneId);
          const isOperator = prof.role === 'admin' || prof.role === 'coordinator';

          return (
            <div
              key={prof.id}
              className={`flex flex-col justify-between rounded-2xl border p-6 ${cardBg} ${
                isCurrent ? 'ring-2 ring-[#8984D8]' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-tech text-[10px] uppercase tracking-wider ${subtleBg}`}
                  >
                    {prof.role}
                  </span>
                  {isCurrent && (
                    <span className="font-tech text-[11px] text-[var(--status-success-text)]">Active session</span>
                  )}
                </div>

                <h2 className="mt-3 font-editorial text-xl font-medium">{prof.accountLabel}</h2>
                <p className={`text-xs ${mutedText}`}>{prof.alias}</p>

                <div className={`mt-4 space-y-1.5 border-t border-inherit pt-3 text-xs ${mutedText}`}>
                  <p>
                    Primary locality: <span className="font-medium">{loc?.name ?? prof.localityId}</span>
                  </p>
                  <p>
                    Home micro-zone: <span className="font-medium">{homeZone?.name ?? prof.zoneId}</span>
                  </p>
                  {prof.role === 'admin' && (
                    <p>
                      Assigned zones:{' '}
                      <span className="font-tech">{prof.assignedZoneIds.length}</span> scoped zone(s)
                    </p>
                  )}
                  {prof.role === 'coordinator' && (
                    <p>Scope: City-wide synthetic network, tankers, and zone assignments</p>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={signingInId === prof.id}
                onClick={() => handleSelectProfile(prof)}
                className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium ap-press ${
                  isOperator
                    ? isDark
                      ? 'bg-[#F4F3EF] text-[#111214] hover:bg-[#E9E8E4]'
                      : 'bg-[#17181B] text-[#F4F3EF] hover:bg-[#28292E]'
                    : 'bg-[#514AA6] text-white hover:bg-[#433C91]'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {signingInId === prof.id
                    ? 'Signing in...'
                    : `Continue as ${prof.accountLabel}`}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </PublicLayout>
  );
};
