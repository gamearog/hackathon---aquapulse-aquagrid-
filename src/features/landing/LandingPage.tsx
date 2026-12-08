import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Droplets,
  FileText,
  Layers,
  MapPin,
  Network,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { AquaPulseLogo } from '@/components/brand/AquaPulseLogo';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { DotGridField } from '@/components/motion/DotGridField';
import { CinematicIntro } from './CinematicIntro';
import { ProductGallery } from './ProductGallery';
import { PromptBox } from '@/components/ui/PromptBox';
import './refinement.css';
import type { JabalpurMapProps } from '@/components/maps/mapContract';
import { JABALPUR_LOCALITIES, INITIAL_MICRO_ZONES } from '@/data/registry/jabalpurLocalities';
import {
  INITIAL_INCIDENTS,
  SYNTHETIC_NETWORK_NODES,
  SYNTHETIC_NETWORK_PIPELINES,
  THESIS_TANKER_WORKED_EXAMPLE,
} from '@/data/demo/seedData';
import { runNetworkSimulation } from '@/domain/algorithms/digitalTwin';
import { containsSensitiveIdentityPattern, sanitizePlainText } from '@/domain/schemas';

gsap.registerPlugin(ScrollTrigger);

const LazyJabalpurMap = React.lazy(() =>
  import('@/components/maps/JabalpurMap').then((m) => ({ default: m.JabalpurMap }))
) as React.LazyExoticComponent<React.FC<JabalpurMapProps>>;

const CAPABILITY_STRIP = [
  {
    title: 'Citizen reporting',
    description: 'Guided Pulse Copilot and manual forms with human confirmation before submission.',
    to: '/citizen/copilot',
    icon: Sparkles,
  },
  {
    title: 'Interactive maps',
    description: 'Jabalpur locality explorer separating reviewed coordinates from pending entries.',
    to: '/explore',
    icon: MapPin,
  },
  {
    title: 'Incident intelligence',
    description: 'Deterministic 24-hour zone-aware grouping instead of duplicate isolated tickets.',
    to: '/citizen/locality',
    icon: Layers,
  },
  {
    title: 'Community observations',
    description: 'Neighbourhood feeds where helpful observations convert cleanly into reports.',
    to: '/community',
    icon: Users,
  },
  {
    title: 'Infrastructure simulation',
    description: 'Synthetic network schematic testing pipeline outages and reachable flow.',
    to: '/admin/network',
    icon: Network,
  },
  {
    title: 'Resource planning',
    description: 'Whole-trip tanker allocation comparing priority and equitable coverage.',
    to: '/admin/allocation',
    icon: Truck,
  },
];

const FEATURE_SPY_ITEMS = [
  {
    id: 'feature-report',
    number: '01',
    title: 'Report',
    heading: 'Structured reporting from plain language',
    body: 'Residents describe what they observe in everyday language. Pulse Copilot extracts locality, micro-zone, category, and timestamp into an editable draft—never submitting automatically without explicit approval.',
    tag: 'Citizen · Human-in-the-loop',
    to: '/citizen/copilot',
    cta: 'Open Pulse Copilot',
    previewLabel: 'Draft Gate · Explicit Approval Required',
    previewPoints: [
      'Blocks 12-digit Aadhaar-like strings at schema validation',
      'Strips image EXIF metadata locally before preview',
      'Preserves offline drafts in IndexedDB if connectivity drops',
    ],
  },
  {
    id: 'feature-discover',
    number: '02',
    title: 'Discover',
    heading: 'Honest locality visibility across Jabalpur',
    body: 'Explore Jabalpur localities grounded in the District STD-PIN directory alongside clearly labelled synthetic micro-zones. Pending locations such as Shakti Nagar remain selectable without invented map pins.',
    tag: 'Public · Map & Directory',
    to: '/explore',
    cta: 'Explore Jabalpur Map',
    previewLabel: 'Directory Integrity',
    previewPoints: [
      'PIN codes documented as postal areas, not municipal ward borders',
      'Pending validation entries listed openly without fake coordinates',
      'Category and incident status filtering without residential pins',
    ],
  },
  {
    id: 'feature-connect',
    number: '03',
    title: 'Connect',
    heading: 'Corroboration without cross-zone confusion',
    body: 'Neighbouring reports inside the same synthetic micro-zone and 24-hour window surface candidate matches using deterministic weights (35% zone, 30% category, 20% time, 15% text), while separate zones never auto-merge.',
    tag: 'Intelligence · Deterministic Matching',
    to: '/citizen/locality',
    cta: 'View Locality Feed',
    previewLabel: 'Incident Aggregation Engine',
    previewPoints: [
      'One confirmation per account per incident (no vote inflation)',
      'Cross-zone links flagged only as suspected correlation for review',
      'Unique tracking IDs (e.g., AQ-101) with idempotent submission',
    ],
  },
  {
    id: 'feature-understand',
    number: '04',
    title: 'Understand',
    heading: 'Audit-logged review and community clarity',
    body: 'Locality administrators inspect submitted evidence, confirm or dispute clusters with mandatory written reasons, and publish official notices back to the community feed.',
    tag: 'Governance · Role-Scoped Review',
    to: '/admin/verification',
    cta: 'Open Verification Queue',
    previewLabel: 'Accountable Decision Trail',
    previewPoints: [
      'Every verify, dispute, merge, or split records an immutable audit log',
      'Zone-scoped assignments separate Locality Admins from City Coordinators',
      'Community flags allow moderation without erasing civic context',
    ],
  },
  {
    id: 'feature-simulate',
    number: '05',
    title: 'Simulate',
    heading: 'Synthetic pipeline reachability testing',
    body: 'Administrators toggle simulated pipeline disruptions and demand multipliers on a synthetic Ramnagara-inspired topology to observe downstream node reachability and shortfall—clearly separated from real underground pipes.',
    tag: 'Digital Twin · Synthetic Schematic',
    to: '/admin/network',
    cta: 'Launch Digital Twin',
    previewLabel: 'Graph Reachability Engine',
    previewPoints: [
      'Directed BFS from intake source through treatment & storage tanks',
      'Proportional edge capacity splitting across parallel feeders',
      'Instant identification of supplied, partial, and cut-off zones',
    ],
  },
  {
    id: 'feature-allocate',
    number: '06',
    title: 'Allocate',
    heading: 'Whole-trip tanker dispatch & demand forecasting',
    body: 'Compare priority-weighted versus equitable tanker routing under source and fleet constraints, and inspect 70/15/15 chronological forecast splits benchmarked transparently against a moving-average baseline.',
    tag: 'Operations · Tankers & Forecasting',
    to: '/admin/allocation',
    cta: 'Plan Tanker Allocation',
    previewLabel: 'Constrained Optimization & Benchmarks',
    previewPoints: [
      'Integer trip accounting bounded by fleet size and available water',
      'MAE & RMSE reported honestly—never hiding if baseline outperforms',
      'Household water budget planner available directly to citizens',
    ],
  },
];

const PIPELINE_STEPS = [
  {
    id: 'step-observation',
    short: 'Observation',
    title: 'Citizen observation',
    summary: 'A resident notices low pressure, a roadside leak, or delayed supply near a public landmark.',
    detail:
      'No residential GPS coordinates or personal identity documents are collected. Observations remain anchored to locality and synthetic micro-zone granularity.',
  },
  {
    id: 'step-report',
    short: 'Structured report',
    title: 'Structured report',
    summary: 'Pulse Copilot or the manual form produces a validated draft with an idempotency key.',
    detail:
      'The user reviews category, locality, micro-zone, and timestamp and clicks explicit approval before any report is written to local IndexedDB.',
  },
  {
    id: 'step-matching',
    short: 'Incident matching',
    title: 'Incident matching',
    summary: 'Deterministic 35 / 30 / 20 / 15 scoring checks existing incidents in the same zone within 24 hours.',
    detail:
      'Matching reports attach to an active incident cluster instead of creating noise; separate zones never auto-merge and can only be proposed for coordinator review.',
  },
  {
    id: 'step-review',
    short: 'Locality review',
    title: 'Locality review',
    summary: 'An assigned Locality Administrator verifies, disputes, or requests clarification with a recorded reason.',
    detail:
      'All status changes write to the audit trail and trigger targeted notifications to the reporting resident and zone subscribers.',
  },
  {
    id: 'step-update',
    short: 'Community update',
    title: 'Community update',
    summary: 'Verified status and restoration notices surface across the locality dashboard and community feed.',
    detail:
      'Residents track resolution progress without relying on unverified social chat rumours, while coordinators evaluate tanker or network contingency plans.',
  },
];

const IMPACT_SCENARIOS = [
  {
    tag: 'Illustrative Scenario Multi-storey pressure drop',
    title: 'Turning scattered morning complaints into one verifiable signal',
    description:
      'When three households in Vijay Nagar B log low pressure within two hours, deterministic matching groups them into one incident instead of three isolated tickets, helping a locality administrator prioritize a valve check.',
    route: '/citizen/locality',
    routeLabel: 'Inspect locality view',
  },
  {
    tag: 'Illustrative Scenario Corridor pipe disruption',
    title: 'Testing bypass capacity before dispatching emergency tankers',
    description:
      'A City Coordinator simulates a West Feeder outage on the synthetic network schematic to see which downstream demand nodes stay partially supplied via the bypass and which require immediate tanker trips.',
    route: '/admin/network',
    routeLabel: 'Open synthetic twin',
  },
  {
    tag: 'Illustrative Scenario Constrained fleet trade-offs',
    title: 'Balancing priority weights against equitable ward coverage',
    description:
      'With 50,000 L fleet capacity against 90,000 L combined demand across three zones, operators compare Priority versus Equitable allocation strategies with exact whole-trip accounting.',
    route: '/admin/allocation',
    routeLabel: 'Explore tanker planner',
  },
  {
    tag: 'Illustrative Scenario Offline-resilient reporting',
    title: 'Drafting a valve leakage report during unstable mobile connectivity',
    description:
      'A citizen drafts an observation while offline; IndexedDB saves both the recovery draft and approved outbox queue so the report can be flushed cleanly once connection returns without duplication.',
    route: '/citizen/report',
    routeLabel: 'Try report builder',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Is AquaPulse connected to live municipal sensors or Jabalpur Municipal Corporation servers?',
    a: 'No. AquaPulse is a hackathon prototype and research demonstration running locally in your browser with IndexedDB persistence. All pipeline topologies, micro-zones, tanker demands, and time-series records are clearly labelled synthetic or demonstration data.',
  },
  {
    q: 'Where do the Jabalpur locality names and PIN codes come from?',
    a: 'Locality entries are grounded in the District Administration Jabalpur STD-PIN Directory referenced in the AquaGrid AI Master Thesis. Postal PIN codes represent postal zones rather than official municipal ward boundaries. Entries pending coordinate review (such as Shakti Nagar) appear in directories without fabricated map pins.',
  },
  {
    q: 'Why does AquaPulse block Aadhaar uploads and residential GPS coordinates?',
    a: 'By design, AquaPulse excludes sensitive personal identity documents (filename blocklist plus 12-digit ID pattern rejection) and avoids collecting precise home coordinates. Reports use locality, synthetic micro-zone, and optional public landmarks to protect resident privacy.',
  },
  {
    q: 'How does the AI Pulse Copilot avoid hallucinating or auto-submitting reports?',
    a: 'Pulse Copilot parses free-text descriptions locally into a structured preview (locality, micro-zone, category, observed time, and potential matching incidents) and enforces an explicit human-in-the-loop approval gate before creating any report.',
  },
  {
    q: 'How are duplicate citizen reports grouped into incidents?',
    a: 'Reports in the same micro-zone within a 24-hour window are scored deterministically using 35% zone match, 30% category compatibility, 20% time proximity, and 15% lexical text similarity. Reports from separate micro-zones never auto-merge into a single local incident.',
  },
  {
    q: 'What happens to a prompt I type on the landing page?',
    a: 'Questions open directly in Pulse Copilot. If you start a water observation with the Report button, Copilot prepares a local draft for review.',
  },
  {
    q: 'How would this prototype transition to a production municipal deployment?',
    a: 'A production deployment would replace the local IndexedDB repository and demo role switcher with Supabase Postgres, authenticated JWT sessions, Row-Level Security (RLS) policies scoped by assigned zone, official GIS municipal ward shapefiles, and verified SCADA/telemetry feeds.',
  },
];

export const LandingPage: React.FC = () => {
  const {
    user,
    demoProfiles,
    snapshot,
    theme,
    toggleTheme,
    reducedMotion,
    setGuestPromptDraft,
  } = useApp();

  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const featureSectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const mapSectionRef = useRef<HTMLElement | null>(null);

  // Section D: Signature command input state
  const [promptText, setPromptText] = useState('');
  const [promptKind, setPromptKind] = useState<'chat' | 'report'>('chat');
  const [promptError, setPromptError] = useState<string | null>(null);

  // Section G: Sticky scroll-spy active feature
  const [activeFeatureId, setActiveFeatureId] = useState(FEATURE_SPY_ITEMS[0].id);

  // Section H: Interactive map locality highlight & deferred viewport mount
  const [mapLocalityId, setMapLocalityId] = useState<string>('loc-vijay-nagar');
  const [mapSectionVisible, setMapSectionVisible] = useState(false);

  // Section I: Interactive SVG flow selected step
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  // Section L: Mini Digital Twin interactive pipeline failure toggle
  const [previewFailedPipeIds, setPreviewFailedPipeIds] = useState<string[]>(['pipe-2']);

  // Section O: FAQ accordion open index
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const localities = snapshot?.localities ?? JABALPUR_LOCALITIES;
  const microZones = snapshot?.microZones ?? INITIAL_MICRO_ZONES;
  const incidents = snapshot?.incidents ?? INITIAL_INCIDENTS;
  const networkNodes = snapshot?.networkNodes ?? SYNTHETIC_NETWORK_NODES;
  const networkPipelines = snapshot?.networkPipelines ?? SYNTHETIC_NETWORK_PIPELINES;

  const isDarkTheme = theme === 'dark';
  const launchRoute =
    user?.role === 'admin' || user?.role === 'coordinator' ? '/admin' : '/citizen/copilot';

  // Scroll-spy IntersectionObserver for Section G (zero scroll-jacking)
  useEffect(() => {
    const els = FEATURE_SPY_ITEMS.map((item) => featureSectionRefs.current[item.id]).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (els.length === 0) return;

    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const id = visible[0].target.getAttribute('data-feature-id');
          if (id) setActiveFeatureId(id);
        }
      },
      {
        rootMargin: '-25% 0px -45% 0px',
        threshold: [0.15, 0.4, 0.7],
      }
    );

    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Deferred Section H mount so Leaflet JS + tiles do not block initial landing load
  useEffect(() => {
    if (mapSectionVisible) return;
    const el = mapSectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setMapSectionVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setMapSectionVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '400px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [mapSectionVisible]);

  // Subtle GSAP editorial reveals (only if !reducedMotion)
  useEffect(() => {
    if (reducedMotion || !rootRef.current) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.ap-reveal').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.65,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          }
        );
      });

      gsap.utils.toArray<HTMLElement>('.ap-reveal-group').forEach((group) => {
        const children = Array.from(group.children) as HTMLElement[];
        if (children.length === 0) return;
        gsap.fromTo(
          children,
          { y: 20, scale: 0.985, opacity: 0 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.55,
            stagger: { each: 0.07, ease: 'power2.out' },
            ease: 'power3.out',
            scrollTrigger: {
              trigger: group,
              start: 'top 86%',
              once: true,
            },
          }
        );
      });

      const mm = gsap.matchMedia();
      mm.add('(min-width: 1024px)', () => {
        const stackCards = gsap.utils.toArray<HTMLElement>('.ap-stack-card');
        stackCards.forEach((card, idx) => {
          const nextCard = stackCards[idx + 1];
          if (!nextCard) return;
          gsap.to(card, {
            scale: 0.965,
            opacity: 0.92,
            ease: 'none',
            scrollTrigger: {
              trigger: nextCard,
              start: 'top 78%',
              end: 'top 24%',
              scrub: true,
            },
          });
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  const handleCommandSubmit = () => {
    const cleaned = sanitizePlainText(promptText);
    if (!cleaned.trim()) {
      setPromptError('Enter a message to continue.');
      return;
    }
    if (containsSensitiveIdentityPattern(cleaned)) {
      setPromptError('Remove personal ID numbers before continuing.');
      return;
    }
    setPromptError(null);
    setGuestPromptDraft({
      text: cleaned,
      kind: promptKind,
      localityId: promptKind === 'report' ? user?.localityId ?? 'loc-vijay-nagar' : undefined,
      createdAt: new Date().toISOString(),
    });
    navigate('/citizen/copilot');
  };

  function beginReport() {
    setPromptKind('report');
  }

  // Section K: Live snapshot-derived metrics (zero fabricated numbers)
  const metrics = useMemo(() => {
    const fleetCapacityLiters =
      THESIS_TANKER_WORKED_EXAMPLE.tankerCount *
      THESIS_TANKER_WORKED_EXAMPLE.tankerCapacityLiters *
      THESIS_TANKER_WORKED_EXAMPLE.allowedTripsPerTanker;

    const pendingReviews = incidents.filter(
      (i) => i.status === 'unverified' || i.status === 'under_review'
    ).length;

    return [
      {
        label: 'Demonstration accounts',
        value: demoProfiles.length,
        suffix: '',
        note: '2 Citizens, 2 Locality Admins, 1 City Coordinator',
      },
      {
        label: 'Grouped local incidents',
        value: incidents.length,
        suffix: '',
        note: 'Aggregated from seeded and local reports',
      },
      {
        label: 'Monitored localities',
        value: localities.length,
        suffix: '',
        note: 'District STD-PIN entries (incl. pending validation)',
      },
      {
        label: 'Simulated tanker fleet capacity',
        value: fleetCapacityLiters,
        suffix: ' L',
        note: '10 tankers × 5,000 L × 1 cycle (worked example)',
      },
      {
        label: 'Pending incident reviews',
        value: pendingReviews,
        suffix: '',
        note: 'Awaiting operator verification or corroboration',
      },
    ];
  }, [demoProfiles.length, incidents, localities.length]);

  // Section L: Live Digital Twin preview calculation
  const twinSimulation = useMemo(
    () => runNetworkSimulation(networkNodes, networkPipelines, previewFailedPipeIds, 1),
    [networkNodes, networkPipelines, previewFailedPipeIds]
  );

  const togglePipelineDisruption = (pipelineId: string) => {
    setPreviewFailedPipeIds((prev) =>
      prev.includes(pipelineId) ? prev.filter((id) => id !== pipelineId) : [...prev, pipelineId]
    );
  };

  const pageSurface = isDarkTheme ? 'bg-[#0B0D11] text-[#F4F3EF]' : 'bg-[#F4F3EF] text-[#17181B]';
  const sectionBand = isDarkTheme
    ? 'border-[#2A2D36] bg-[#10131A]'
    : 'border-[#D9D9D5] bg-[#E9E8E4]/55';
  const cardSurface = isDarkTheme
    ? 'ap-frost-panel ap-depth-card ap-card-stack bg-[#161922] border-[#2A2D36] text-[#F4F3EF]'
    : 'ap-frost-panel ap-depth-card ap-card-stack bg-[#FFFFFF] border-[#D9D9D5] text-[#17181B]';
  const subtleSurface = isDarkTheme
    ? 'ap-frost-subtle bg-[#1C202B] border-[#2A2D36] text-[#F4F3EF]'
    : 'ap-frost-subtle bg-[#E9E8E4] border-[#D9D9D5] text-[#17181B]';
  const mutedText = isDarkTheme ? 'text-[#AEAFB5]' : 'text-[#62646C]';
  const irisText = isDarkTheme ? 'text-[#FF8547]' : 'text-[#514AA6]';
  const accentButton = isDarkTheme
    ? 'bg-[#FF8547] text-[#0B0D11] hover:bg-[#FF9C68]'
    : 'bg-[#E05A1F] text-[#FFFFFF] hover:bg-[#C64912]';

  const activeStep = PIPELINE_STEPS[activeStepIdx] ?? PIPELINE_STEPS[0];

  return (
    <div ref={rootRef} className={`cinematic-landing min-h-screen ${pageSurface}`}>
      <CinematicIntro
        launchRoute={launchRoute}
        accountLabel={user?.accountLabel}
        darkWorkspace={isDarkTheme}
        reducedMotion={reducedMotion}
        toggleTheme={toggleTheme}
        onReport={beginReport}
      />
      <main>
      <section id="command-input" aria-labelledby="landing-prompt-title" className="landing-prompt-section">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="landing-prompt-title" className="!mb-0">
            {promptKind === 'report' ? 'Start with a local water observation' : 'Ask AquaPulse'}
          </h2>
          <div
            role="group"
            aria-label="Prompt mode"
            className={`inline-flex items-center gap-1 rounded-full border p-0.5 text-xs ${
              isDarkTheme
                ? 'border-[#2A2D36] bg-[#161922]'
                : 'border-[#D9D9D5] bg-[#FFFFFF]'
            }`}
          >
            <button
              type="button"
              onClick={() => setPromptKind('chat')}
              aria-pressed={promptKind === 'chat'}
              className={`rounded-full px-3 py-1 font-medium transition-colors ap-press ${
                promptKind === 'chat'
                  ? isDarkTheme
                    ? 'bg-[#F4F3EF] text-[#0B0D11]'
                    : 'bg-[#17181B] text-[#F4F3EF]'
                  : mutedText
              }`}
            >
              Ask AquaPulse
            </button>
            <button
              type="button"
              onClick={() => setPromptKind('report')}
              aria-pressed={promptKind === 'report'}
              className={`rounded-full px-3 py-1 font-medium transition-colors ap-press ${
                promptKind === 'report'
                  ? isDarkTheme
                    ? 'bg-[#FF8547] text-[#0B0D11]'
                    : 'bg-[#E05A1F] text-[#FFFFFF]'
                  : mutedText
              }`}
            >
              Report a water issue
            </button>
          </div>
        </div>
        <PromptBox
          label={promptKind === 'report' ? 'Describe a water issue in your neighbourhood' : 'Ask AquaPulse about water'}
          placeholder={promptKind === 'report' ? 'Describe what happened in your neighbourhood…' : 'What would you like to know about water?'}
          submitLabel={promptKind === 'report' ? 'Prepare a report' : 'Send to Pulse Copilot'}
          value={promptText}
          onChange={(value) => { setPromptText(value); if (promptError) setPromptError(null); }}
          onSubmit={handleCommandSubmit}
          error={promptError}
          footer={
            <span>
              {promptKind === 'report'
                ? 'Prepares an editable local draft in Pulse Copilot — never auto-submitted.'
                : 'Opens in Pulse Copilot. Switch mode above to draft a neighbourhood report.'}
            </span>
          }
        />
      </section>

      <section aria-label="Core capabilities" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <ProductGallery />
        <div className="landing-capabilities ap-reveal-group">
          {CAPABILITY_STRIP.map(({ title, description, to, icon: Icon }) => (
            <Link key={title} to={to} title={description} className="text-sm font-semibold">
              <Icon className={irisText + ' h-4 w-4 shrink-0'} aria-hidden="true" />
              {title}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      {/* SECTION F: Asymmetric editorial "The problem" section */}
      <section
        aria-labelledby="problem-heading"
        className={`border-y py-20 sm:py-24 ${sectionBand}`}
      >
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8 ap-reveal">
          <div className="lg:col-span-5">
            <p className={`font-tech text-xs uppercase tracking-[0.18em] ${irisText}`}>
              The Problem
            </p>
            <h2
              id="problem-heading"
              className="mt-4 font-editorial text-3xl sm:text-4xl font-normal leading-[1.18] tracking-tight"
            >
              Water disruptions are lived locally, yet rarely understood as connected patterns.
            </h2>
          </div>

          <div className="lg:col-span-7 landing-problems">
            <div><p>Reports are scattered</p><p className={'mt-1 text-sm leading-relaxed ' + mutedText}>Calls and chat messages can describe the same outage without linking it to other reports.</p></div>
            <div><p>Operators need a shared map</p><p className={'mt-1 text-sm leading-relaxed ' + mutedText}>Locality and network views show where disruptions overlap and which zones may need help first.</p></div>
            <div><p>Restoration needs a clear status</p><p className={'mt-1 text-sm leading-relaxed ' + mutedText}>People can see which reports have been confirmed and when a verified incident has been resolved.</p></div>
          </div>
        </div>
      </section>

      {/* SECTION G: Sticky feature scroll-spy (Desktop ~24% sticky left nav, stacked mobile) */}
      <section
        id="platform"
        aria-labelledby="platform-heading"
        className="platform-scroll-scope mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
      >
        <div className="max-w-2xl ap-reveal">
          <p className={`font-tech text-xs uppercase tracking-[0.18em] ${irisText}`}>
            The Platform
          </p>
          <h2 id="platform-heading" className="mt-3 font-editorial text-3xl sm:text-4xl font-normal">
            Six connected workflows from observation to allocation
          </h2>
        </div>

        <div className="mt-12 flex flex-col gap-10 lg:flex-row lg:items-start">
          {/* Sticky left rail (~24% width on desktop) */}
          <aside
            aria-label="Platform capability index"
            className="lg:w-[24%] lg:sticky lg:top-[6.5rem] shrink-0"
          >
            <div className={`rounded-xl border p-3 ${cardSurface}`}>
              <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-1">
                {FEATURE_SPY_ITEMS.map((item) => {
                  const isActive = activeFeatureId === item.id;
                  return (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          setActiveFeatureId(item.id);
                          featureSectionRefs.current[item.id]?.scrollIntoView({
                            behavior: reducedMotion ? 'auto' : 'smooth',
                            block: 'start',
                          });
                        }}
                        className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                          isActive
                            ? isDarkTheme
                              ? 'bg-[#1C202B] text-[#F4F3EF] border-l-2 border-[#FF8547]'
                              : 'bg-[#E9E8E4] text-[#17181B] border-l-2 border-[#514AA6]'
                            : `${mutedText} ${
                                isDarkTheme
                                  ? 'hover:bg-[#1C202B]/60 hover:text-[#F4F3EF]'
                                  : 'hover:bg-[#E9E8E4]/60 hover:text-[#17181B]'
                              }`
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span className="font-tech text-xs tabular-nums opacity-70">
                            {item.number}
                          </span>
                          <span>{item.title}</span>
                        </span>
                        {isActive && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isDarkTheme ? 'bg-[#FF8547]' : 'bg-[#514AA6]'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </aside>

          {/* Sticky stack card deck */}
          <div className="flex-1 ap-stack-deck">
            {FEATURE_SPY_ITEMS.map((item, idx) => (
              <article
                key={item.id}
                id={item.id}
                data-feature-id={item.id}
                style={{ '--stack-index': idx } as React.CSSProperties}
                ref={(el) => {
                  featureSectionRefs.current[item.id] = el;
                }}
                className="ap-stack-card scroll-mt-28 rounded-2xl border p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`font-tech text-xs uppercase tracking-[0.16em] ${irisText}`}>
                    {item.number} · {item.title}
                  </span>
                  <span className={`rounded-full border px-3 py-1 font-tech text-[11px] ${subtleSurface}`}>
                    {item.tag}
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
                  <div className="lg:col-span-7">
                    <h3 className="font-editorial text-2xl sm:text-[1.7rem] font-normal leading-snug">
                      {item.heading}
                    </h3>
                    <p className={`mt-3 text-sm sm:text-base leading-relaxed ${mutedText}`}>
                      {item.body}
                    </p>
                    <Link
                      to={item.to}
                      className={`mt-5 inline-flex items-center gap-1.5 text-sm font-medium ${irisText} hover:underline`}
                    >
                      <span>{item.cta}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className={`lg:col-span-5 rounded-xl border p-4 ${subtleSurface}`}>
                    <p className="font-tech text-[11px] uppercase tracking-wider opacity-80">
                      {item.previewLabel}
                    </p>
                    <ul className="mt-3 space-y-2.5 text-xs leading-relaxed">
                      {item.previewPoints.map((pt) => (
                        <li key={pt} className="flex items-start gap-2">
                          <CheckCircle2
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${irisText}`}
                            aria-hidden="true"
                          />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION H: Interactive Jabalpur Preview */}
      <section
        ref={mapSectionRef}
        aria-labelledby="map-preview-heading"
        className={`border-y py-20 ${sectionBand}`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 ap-reveal">
            <div className="max-w-2xl">
              <p className={`font-tech text-xs uppercase tracking-[0.18em] ${irisText}`}>
                Spatial Transparency
              </p>
              <h2 id="map-preview-heading" className="mt-3 font-editorial text-3xl sm:text-4xl font-normal">
                Jabalpur demonstration map
              </h2>
              <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                Inspect reviewed STD-PIN directory localities, synthetic micro-zone overlays, and
                current demonstration incidents. Entries awaiting coordinate validation are listed in
                the directory without fabricated pins.
              </p>
            </div>
            <Link
              to="/explore"
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium ap-press ${cardSurface}`}
            >
              <span>Open full explorer</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className={`mt-8 overflow-hidden rounded-2xl border p-2 ${cardSurface}`}>
            {mapSectionVisible ? (
              <Suspense
                fallback={
                  <div
                    className={`flex h-[420px] items-center justify-center rounded-xl text-sm ${
                      isDarkTheme ? 'bg-[#161922] text-[#AEAFB5]' : 'bg-[#E9E8E4]/60 text-[#62646C]'
                    }`}
                  >
                    Loading interactive Jabalpur demonstration map...
                  </div>
                }
              >
                <LazyJabalpurMap
                  localities={localities}
                  microZones={microZones}
                  incidents={incidents}
                  selectedLocalityId={mapLocalityId}
                  onSelectLocality={(id) => setMapLocalityId(id)}
                  heightClassName="h-[420px]"
                />
              </Suspense>
            ) : (
              <div
                className={`flex h-[420px] items-center justify-center rounded-xl text-sm ${
                  isDarkTheme ? 'bg-[#161922] text-[#AEAFB5]' : 'bg-[#E9E8E4]/60 text-[#62646C]'
                }`}
              >
                Preparing interactive Jabalpur demonstration map...
              </div>
            )}
          </div>

          <p className={`mt-3 text-xs ${mutedText}`}>
            Demonstration data notice: Map layers use OpenStreetMap tiles with reviewed postal-directory
            coordinates and synthetic demonstration micro-zones (not official municipal ward shapefiles).
          </p>
        </div>
      </section>

      {/* SECTION I: "One report, connected intelligence" — Interactive 5-step animated SVG flow */}
      <section
        id="intelligence"
        aria-labelledby="flow-heading"
        className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
      >
        <div className="max-w-2xl ap-reveal">
          <p className={`font-tech text-xs uppercase tracking-[0.18em] ${irisText}`}>
            Connected Intelligence
          </p>
          <h2 id="flow-heading" className="mt-3 font-editorial text-3xl sm:text-4xl font-normal">
            One report, connected intelligence
          </h2>
          <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
            Select any stage in the pipeline to inspect how an everyday observation moves through
            validation, deterministic matching, and community updates.
          </p>
        </div>

        <div className={`mt-10 rounded-2xl border p-6 sm:p-8 ${cardSurface}`}>
          {/* Interactive SVG Flow Diagram */}
          <div className="overflow-x-auto pb-2">
            <svg
              viewBox="0 0 920 132"
              className="w-full min-w-[680px] h-auto"
              role="group"
              aria-label="Five-stage AquaPulse report intelligence flow"
            >
              {/* Connecting base line */}
              <line
                x1="92"
                y1="52"
                x2="828"
                y2="52"
                stroke={isDarkTheme ? '#2A2D36' : '#D9D9D5'}
                strokeWidth="2"
              />
              {/* Animated active progress line */}
              <line
                x1="92"
                y1="52"
                x2="828"
                y2="52"
                stroke={isDarkTheme ? '#8984D8' : '#514AA6'}
                strokeWidth="3"
                strokeDasharray={reducedMotion ? undefined : '8 6'}
                className={!reducedMotion ? 'ap-flow-pipe' : undefined}
                style={{
                  transform: 'scaleX(' + activeStepIdx / (PIPELINE_STEPS.length - 1) + ')',
                  transformOrigin: '92px 52px',
                  transition: reducedMotion ? 'none' : 'transform 360ms var(--ease-out)',
                }}
              />

              {PIPELINE_STEPS.map((step, idx) => {
                const cx = 92 + idx * 184;
                const isSelected = idx === activeStepIdx;
                const isReached = idx <= activeStepIdx;
                return (
                  <g
                    key={step.id}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isSelected}
                    aria-label={step.title}
                    onClick={() => setActiveStepIdx(idx)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveStepIdx(idx);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    <circle
                      cx={cx}
                      cy="52"
                      r={isSelected ? 22 : 17}
                      fill={
                        isSelected
                          ? isDarkTheme
                            ? '#FF8547'
                            : '#514AA6'
                          : isReached
                            ? isDarkTheme
                              ? '#1C202B'
                              : '#E9E8E4'
                            : isDarkTheme
                              ? '#0B0D11'
                              : '#FFFFFF'
                      }
                      stroke={
                        isReached
                          ? isDarkTheme
                            ? '#FF8547'
                            : '#514AA6'
                          : isDarkTheme
                            ? '#2A2D36'
                            : '#D9D9D5'
                      }
                      strokeWidth="2"
                      style={{
                        transition: reducedMotion ? 'none' : 'fill 220ms ease, stroke 220ms ease, r 240ms var(--ease-out)',
                      }}
                    />
                    <text
                      x={cx}
                      y="56"
                      textAnchor="middle"
                      fill={
                        isSelected
                          ? isDarkTheme
                            ? '#0B0D11'
                            : '#FFFFFF'
                          : isDarkTheme
                            ? '#F4F3EF'
                            : '#17181B'
                      }
                      fontSize="12"
                      fontFamily="Space Grotesk, sans-serif"
                      fontWeight="600"
                    >
                      0{idx + 1}
                    </text>
                    <text
                      x={cx}
                      y="102"
                      textAnchor="middle"
                      fill={
                        isSelected
                          ? isDarkTheme
                            ? '#F4F3EF'
                            : '#17181B'
                          : isDarkTheme
                            ? '#AEAFB5'
                            : '#62646C'
                      }
                      fontSize="12"
                      fontFamily="Inter, sans-serif"
                      fontWeight={isSelected ? '600' : '500'}
                    >
                      {step.title}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Step selector pills for touch/mobile */}
          <div className="mt-4 flex flex-wrap gap-2">
            {PIPELINE_STEPS.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveStepIdx(idx)}
                className={`rounded-lg border px-3 py-1.5 font-tech text-xs ap-press ${
                  idx === activeStepIdx
                    ? isDarkTheme
                      ? 'border-[#FF8547] bg-[#FF8547] text-[#0B0D11] font-semibold'
                      : 'border-[#514AA6] bg-[#514AA6] text-[#FFFFFF] font-semibold'
                    : `${subtleSurface} ${isDarkTheme ? 'hover:border-[#FF8547]' : 'hover:border-[#514AA6]'}`
                }`}
              >
                {step.short}
              </button>
            ))}
          </div>

          <div className={`mt-6 rounded-xl border p-5 ${subtleSurface}`}>
            <p className={`font-tech text-xs uppercase tracking-wider ${irisText}`}>
              {activeStep.short}
            </p>
            <h3 className="mt-1 font-editorial text-xl font-medium">{activeStep.title}</h3>
            <p className="mt-2 text-sm font-medium leading-relaxed">{activeStep.summary}</p>
            <p className={`mt-1.5 text-sm leading-relaxed ${mutedText}`}>{activeStep.detail}</p>
          </div>
        </div>
      </section>

      {/* SECTION J: Product perspectives (Citizens vs Administrators) */}
      <section
        aria-labelledby="perspectives-heading"
        className={`border-y py-20 ${sectionBand}`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl ap-reveal">
            <p className={`font-tech text-xs uppercase tracking-[0.18em] ${irisText}`}>
              Role Perspectives
            </p>
            <h2 id="perspectives-heading" className="mt-3 font-editorial text-3xl sm:text-4xl font-normal">
              Built for both neighbourhoods and water operators
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2 ap-reveal-group">
            <div className={`rounded-2xl border p-6 sm:p-8 ${cardSurface}`}>
              <div className="flex items-center gap-2.5">
                <Droplets className={`h-5 w-5 ${irisText}`} aria-hidden="true" />
                <span className="font-tech text-xs uppercase tracking-wider">For Citizens</span>
              </div>
              <h3 className="mt-3 font-editorial text-2xl font-normal">
                Report clearly, track honestly, plan household reserves
              </h3>
              <ul className={`mt-5 space-y-3 text-sm ${mutedText}`}>
                <li>• Convert plain observations into structured reports with Pulse Copilot.</li>
                <li>• Confirm matching neighbourhood incidents once per account.</li>
                <li>• Follow locality notices, community updates, and personal water budgets.</li>
                <li>• Submit offline-resilient drafts without exposing personal Aadhaar or home GPS.</li>
              </ul>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/citizen/copilot"
                  className={`rounded-lg px-4 py-2.5 text-xs font-semibold ap-press ${accentButton}`}
                >
                  Open Citizen Workspace
                </Link>
                <Link
                  to="/community"
                  className={`rounded-lg border px-4 py-2.5 text-xs font-medium ap-press ${subtleSurface}`}
                >
                  Community Feed
                </Link>
              </div>
            </div>

            <div className={`rounded-2xl border p-6 sm:p-8 ${cardSurface}`}>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className={`h-5 w-5 ${irisText}`} aria-hidden="true" />
                <span className="font-tech text-xs uppercase tracking-wider">
                  For Locality Administrators &amp; Coordinators
                </span>
              </div>
              <h3 className="mt-3 font-editorial text-2xl font-normal">
                Verify with evidence, simulate failures, allocate tankers
              </h3>
              <ul className={`mt-5 space-y-3 text-sm ${mutedText}`}>
                <li>• Triage reports and corroborate clusters in an audit-logged review queue.</li>
                <li>• Inspect cross-zone correlation candidates without silent auto-merging.</li>
                <li>• Test synthetic pipeline failures on the Digital Twin reachability model.</li>
                <li>• Compare Priority vs Equitable tanker dispatches and MAE/RMSE forecasts.</li>
              </ul>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/admin"
                  className={`rounded-lg px-4 py-2.5 text-xs font-semibold ap-press ${
                    isDarkTheme
                      ? 'bg-[#F4F3EF] text-[#0B0D11] hover:bg-[#FFFFFF]'
                      : 'bg-[#17181B] text-[#F4F3EF] hover:bg-[#28292E]'
                  }`}
                >
                  Open Admin Operations
                </Link>
                <Link
                  to="/admin/network"
                  className={`rounded-lg border px-4 py-2.5 text-xs font-medium ap-press ${subtleSurface}`}
                >
                  Digital Twin
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION K: Numerical storytelling driven by live snapshot data */}
      <section aria-labelledby="numbers-heading" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl ap-reveal">
          <p className={`font-tech text-xs uppercase tracking-[0.18em] ${irisText}`}>
            Live Demonstration State
          </p>
          <h2 id="numbers-heading" className="mt-3 font-editorial text-3xl sm:text-4xl font-normal">
            Numbers directly from the active workspace state
          </h2>
          <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
            Every figure below reads directly from the local demonstration dataset and worked
            parameter examples—no inflated marketing metrics.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 ap-reveal-group">
          {metrics.map((m) => (
            <div key={m.label} className={`rounded-xl border p-5 ${cardSurface}`}>
              <p className={`text-xs font-medium ${mutedText}`}>{m.label}</p>
              <p className="mt-3 text-3xl font-semibold tracking-tight">
                <AnimatedNumber
                  value={m.value}
                  formatter={(n) => `${Math.round(n).toLocaleString()}${m.suffix}`}
                />
              </p>
              <p className={`mt-2 text-[11px] leading-relaxed ${mutedText}`}>{m.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION L: Interactive synthetic infrastructure preview */}
      <section
        aria-labelledby="twin-preview-heading"
        className={`border-y py-20 ${sectionBand}`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className={`font-tech text-xs uppercase tracking-[0.18em] ${irisText}`}>
                Synthetic Digital Twin Preview
              </p>
              <h2 id="twin-preview-heading" className="mt-3 font-editorial text-3xl sm:text-4xl font-normal">
                Click any pipeline to simulate a disruption
              </h2>
              <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                Runs the live graph reachability engine against our synthetic Ramnagara-inspired
                topology. Clearly synthetic—does not depict real underground municipal pipes.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewFailedPipeIds([])}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ap-press ${cardSurface}`}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restore all pipes</span>
              </button>
              <Link
                to="/admin/network"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ap-press ${accentButton}`}
              >
                <span>Full simulator</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className={`lg:col-span-8 rounded-2xl border p-4 overflow-x-auto ${cardSurface}`}>
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className={`font-tech uppercase tracking-wider ${irisText}`}>
                  Synthetic Topology Schematic (Click edges to toggle failure)
                </span>
                <span className={mutedText}>
                  {previewFailedPipeIds.length} simulated outage(s)
                </span>
              </div>
              <svg
                viewBox="0 0 920 355"
                className="w-full min-w-[640px] h-auto"
                role="group"
                aria-label="Interactive synthetic water network schematic"
              >
                {networkPipelines.map((pipe) => {
                  const from = networkNodes.find((n) => n.id === pipe.fromNodeId);
                  const to = networkNodes.find((n) => n.id === pipe.toNodeId);
                  if (!from || !to) return null;
                  const failed = previewFailedPipeIds.includes(pipe.id);
                  const midX = (from.x + to.x) / 2;
                  const midY = (from.y + to.y) / 2;

                  return (
                    <g
                      key={pipe.id}
                      tabIndex={0}
                      role="button"
                      aria-pressed={failed}
                      aria-label={`${pipe.name}: ${failed ? 'Simulated outage, click to restore' : 'Operational, click to fail'}`}
                      onClick={() => togglePipelineDisruption(pipe.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          togglePipelineDisruption(pipe.id);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      <line
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                        stroke="transparent"
                        strokeWidth="16"
                      />
                      <line
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                        stroke={failed ? '#B83B3B' : isDarkTheme ? '#8984D8' : '#514AA6'}
                        strokeWidth={failed ? '3' : '2.5'}
                        strokeDasharray={failed ? '6 5' : reducedMotion ? undefined : '8 6'}
                        className={!failed && !reducedMotion ? 'ap-flow-pipe' : undefined}
                      />
                      <rect
                        x={midX - 24}
                        y={midY - 10}
                        width="48"
                        height="20"
                        rx="6"
                        fill={failed ? '#B83B3B' : isDarkTheme ? '#1C202B' : '#FFFFFF'}
                        stroke={failed ? '#B83B3B' : isDarkTheme ? '#2A2D36' : '#D9D9D5'}
                      />
                      <text
                        x={midX}
                        y={midY + 4}
                        textAnchor="middle"
                        fontSize="10"
                        fontFamily="Space Grotesk, sans-serif"
                        fill={failed ? '#FFFFFF' : isDarkTheme ? '#F4F3EF' : '#17181B'}
                      >
                        {pipe.name.split(' ').pop()}
                      </text>
                    </g>
                  );
                })}

                {networkNodes.map((node) => {
                  const isAffected = twinSimulation.affectedNodeIds.includes(node.id);
                  const zoneResult = twinSimulation.disruptedZones.find((z) => z.nodeId === node.id);
                  const fill =
                    zoneResult?.status === 'cut_off' || isAffected
                      ? '#B83B3B'
                      : zoneResult?.status === 'partial'
                        ? '#B7791F'
                        : node.type === 'source'
                          ? '#2F7A5B'
                          : isDarkTheme
                            ? '#161922'
                            : '#FFFFFF';

                  return (
                    <g key={node.id}>
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={node.type === 'demand' ? 17 : 15}
                        fill={fill}
                        stroke={isDarkTheme ? '#F4F3EF' : '#17181B'}
                        strokeWidth="1.8"
                      />
                      <text
                        x={node.x}
                        y={node.y + 30}
                        textAnchor="middle"
                        fontSize="11"
                        fontFamily="Inter, sans-serif"
                        fill={isDarkTheme ? '#F4F3EF' : '#17181B'}
                      >
                        {node.name.replace(' (Synthetic)', '')}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className={`lg:col-span-4 rounded-2xl border p-5 flex flex-col justify-between ${cardSurface}`}>
              <div>
                <p className={`font-tech text-xs uppercase tracking-wider ${irisText}`}>
                  Simulation Output
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                    <p className={`text-[11px] ${mutedText}`}>Impacted demand zones</p>
                    <p className="mt-1 font-tech text-2xl font-semibold tabular-nums">
                      {twinSimulation.disruptedZones.filter((z) => z.status !== 'supplied').length}
                      <span className="text-xs font-normal opacity-70">
                        {' '}
                        / {twinSimulation.disruptedZones.length}
                      </span>
                    </p>
                  </div>
                  <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                    <p className={`text-[11px] ${mutedText}`}>Simulated deficit</p>
                    <p className="mt-1 font-tech text-2xl font-semibold tabular-nums text-[var(--status-danger-text)]">
                      {(twinSimulation.totalDeficitLiters / 1000).toFixed(0)}k L
                    </p>
                  </div>
                </div>

                <p className={`mt-4 text-xs leading-relaxed ${mutedText}`}>
                  {twinSimulation.explanation}
                </p>

                <ul className="mt-4 space-y-2 text-xs">
                  {twinSimulation.disruptedZones.map((zone) => (
                    <li
                      key={zone.nodeId}
                      className="flex items-center justify-between border-b border-inherit pb-1.5"
                    >
                      <span>{zone.name}</span>
                      <span
                        className={`font-tech uppercase text-[11px] ${
                          zone.status === 'supplied'
                            ? 'text-[var(--status-success-text)]'
                            : zone.status === 'partial'
                              ? 'text-[var(--status-warning-text)]'
                              : 'text-[var(--status-danger-text)]'
                        }`}
                      >
                        {zone.status.replace('_', ' ')} ({zone.deliveredLiters.toLocaleString()} L)
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className={`mt-4 text-[11px] ${mutedText}`}>
                * Synthetic model inspired by thesis Ramnagara mention.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION M: Human impact scenarios (4 clearly labelled illustrative scenarios) */}
      <section aria-labelledby="scenarios-heading" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl ap-reveal">
          <p className={`font-tech text-xs uppercase tracking-[0.18em] ${irisText}`}>
            Illustrative Scenarios
          </p>
          <h2 id="scenarios-heading" className="mt-3 font-editorial text-3xl sm:text-4xl font-normal">
            How communities and operators use AquaPulse together
          </h2>
          <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
            Example workflows for common water service disruptions.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 ap-reveal-group">
          {IMPACT_SCENARIOS.map((sc) => (
            <article key={sc.title} className={`rounded-2xl border p-6 ${cardSurface}`}>
              <p className={`font-tech text-[11px] uppercase tracking-wider ${irisText}`}>
                {sc.tag}
              </p>
              <h3 className="mt-2 font-editorial text-xl font-normal leading-snug">{sc.title}</h3>
              <p className={`mt-2.5 text-sm leading-relaxed ${mutedText}`}>{sc.description}</p>
              <Link
                to={sc.route}
                className={`mt-4 inline-flex items-center gap-1.5 text-xs font-medium ${irisText} hover:underline`}
              >
                <span>{sc.routeLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* SECTION N: Research & transparency summary */}
      <section
        aria-labelledby="research-summary-heading"
        className={`border-y py-20 ${sectionBand}`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl ap-reveal">
            <p className={`font-tech text-xs uppercase tracking-[0.18em] ${irisText}`}>
              Research &amp; Transparency
            </p>
            <h2 id="research-summary-heading" className="mt-3 font-editorial text-3xl sm:text-4xl font-normal">
              Open provenance, clear boundaries, zero false precision
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3 ap-reveal-group">
            <Link
              to="/research"
              className={`rounded-2xl border p-6 transition-colors ${
                isDarkTheme ? 'hover:border-[#FF8547]' : 'hover:border-[#514AA6]'
              } ${cardSurface}`}
            >
              <FileText className={`h-5 w-5 ${irisText}`} aria-hidden="true" />
              <h3 className="mt-4 font-editorial text-xl font-medium">Research &amp; Provenance</h3>
              <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                AquaGrid AI Master Thesis basis, District Administration Jabalpur STD-PIN dataset,
                known limitations, and municipal rollout requirements.
              </p>
              <span className={`mt-4 inline-flex items-center gap-1 text-xs font-medium ${irisText}`}>
                Read research brief <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>

            <Link
              to="/methodology"
              className={`rounded-2xl border p-6 transition-colors ${
                isDarkTheme ? 'hover:border-[#FF8547]' : 'hover:border-[#514AA6]'
              } ${cardSurface}`}
            >
              <Activity className={`h-5 w-5 ${irisText}`} aria-hidden="true" />
              <h3 className="mt-4 font-editorial text-xl font-medium">Deterministic Methodology</h3>
              <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                35/30/20/15 incident similarity weights, BFS reachability equations, 50,000 L tanker
                worked example, and 70/15/15 forecast evaluation.
              </p>
              <span className={`mt-4 inline-flex items-center gap-1 text-xs font-medium ${irisText}`}>
                Inspect methodology <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>

            <Link
              to="/privacy"
              className={`rounded-2xl border p-6 transition-colors ${
                isDarkTheme ? 'hover:border-[#FF8547]' : 'hover:border-[#514AA6]'
              } ${cardSurface}`}
            >
              <ShieldCheck className={`h-5 w-5 ${irisText}`} aria-hidden="true" />
              <h3 className="mt-4 font-editorial text-xl font-medium">Privacy &amp; Architecture</h3>
              <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                Why real Aadhaar documents and residential GPS coordinates are blocked, how EXIF
                stripping works, and our deferred Supabase RLS model.
              </p>
              <span className={`mt-4 inline-flex items-center gap-1 text-xs font-medium ${irisText}`}>
                Review privacy controls <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION O: Accessible FAQ accordion */}
      <section aria-labelledby="faq-heading" className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center ap-reveal">
          <p className={`font-tech text-xs uppercase tracking-[0.18em] ${irisText}`}>
            10 · Frequently Asked Questions
          </p>
          <h2 id="faq-heading" className="mt-3 font-editorial text-3xl sm:text-4xl font-normal">
            Clarity on data, privacy, and demonstration scope
          </h2>
        </div>

        <div className="mt-10 space-y-3 ap-reveal-group">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            const panelId = `faq-panel-${idx}`;
            const buttonId = `faq-button-${idx}`;
            return (
              <div key={item.q} className={`rounded-xl border ${cardSurface}`}>
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm sm:text-base font-medium"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      } ${mutedText}`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  hidden={!isOpen}
                  className={`border-t border-inherit px-5 py-4 text-sm leading-relaxed ${mutedText}`}
                >
                  {item.a}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION P: Final CTA with DotGridField */}
      <section
        aria-label="Launch AquaPulse demonstration"
        className={`relative overflow-hidden border-t py-24 px-4 text-center ${
          isDarkTheme
            ? 'border-[#2A2D36] bg-[#0B0D11] text-[#F4F3EF]'
            : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
        }`}
      >
        <DotGridField
          dotColor={isDarkTheme ? 'rgba(255, 255, 255, 0.10)' : 'rgba(23, 24, 27, 0.12)'}
          accentColor={isDarkTheme ? 'rgba(255, 133, 71, 0.72)' : 'rgba(224, 90, 31, 0.72)'}
        />
        <div className="relative z-10 mx-auto max-w-3xl ap-reveal">
          <p className={`font-tech text-xs uppercase tracking-[0.2em] ${irisText}`}>
            Ready to explore
          </p>
          <h2 className="mt-4 font-editorial text-3xl sm:text-5xl font-normal leading-tight">
            The future of water starts with understanding.
          </h2>
          <p className={`mx-auto mt-4 max-w-xl text-sm sm:text-base leading-relaxed ${mutedText}`}>
            Test the Citizen Copilot, inspect Jabalpur locality visibility, or explore operator
            verification, digital twin simulations, and tanker allocation in local demonstration mode.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={user ? launchRoute : '/demo'}
              className={`inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold shadow-sm ap-press ${
                isDarkTheme
                  ? 'bg-[#F4F3EF] text-[#0B0D11] hover:bg-[#FFFFFF]'
                  : 'bg-[#17181B] text-[#F4F3EF] hover:bg-[#28292E]'
              }`}
            >
              <span>Launch AquaPulse</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/explore"
              className={`inline-flex items-center gap-2 rounded-lg border px-5 py-3 text-sm font-medium ap-press ${
                isDarkTheme
                  ? 'ap-frost-panel border-[#2A2D36] bg-[#161922] text-[#F4F3EF] hover:border-[#FF8547] hover:bg-[#1C202B]'
                  : 'ap-frost-panel border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B] hover:border-[#514AA6] hover:bg-[#E9E8E4]'
              }`}
            >
              <span>Explore the demonstration</span>
            </Link>
          </div>
        </div>
      </section>

      </main>

      {/* SECTION Q: Minimal Footer */}
      <footer
        className={`border-t py-12 px-4 sm:px-6 lg:px-8 ${
          isDarkTheme
            ? 'border-[#2A2D36] bg-[#0B0D11] text-[#AEAFB5]'
            : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#62646C]'
        }`}
      >
        <div className="mx-auto max-w-7xl flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <AquaPulseLogo variant={isDarkTheme ? 'dark' : 'light'} size="sm" />
            <p className="mt-3 text-xs leading-relaxed">
              AquaPulse is a civic water intelligence prototype grounded in the AquaGrid AI Master
              Thesis. All runtime state persists locally in browser IndexedDB for demonstration.
            </p>
            <p className="mt-2 text-[11px]">
              Map tiles &amp; geographic base layers © OpenStreetMap contributors.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 text-xs">
            <div className="space-y-2">
              <p className="font-tech uppercase tracking-wider text-[11px] opacity-80">Explore</p>
              <ul className="space-y-1.5">
                <li>
                  <Link to="/explore" className="hover:underline">
                    Jabalpur Map
                  </Link>
                </li>
                <li>
                  <Link to="/demo" className="hover:underline">
                    Demo Access
                  </Link>
                </li>
                <li>
                  <Link to="/community" className="hover:underline">
                    Community Feed
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="font-tech uppercase tracking-wider text-[11px] opacity-80">Workspaces</p>
              <ul className="space-y-1.5">
                <li>
                  <Link to="/citizen/copilot" className="hover:underline">
                    Pulse Copilot
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="hover:underline">
                    Admin Operations
                  </Link>
                </li>
                <li>
                  <Link to="/admin/network" className="hover:underline">
                    Digital Twin
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="font-tech uppercase tracking-wider text-[11px] opacity-80">Provenance</p>
              <ul className="space-y-1.5">
                <li>
                  <Link to="/research" className="hover:underline">
                    Research
                  </Link>
                </li>
                <li>
                  <Link to="/methodology" className="hover:underline">
                    Methodology
                  </Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:underline">
                    Privacy &amp; Security
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
