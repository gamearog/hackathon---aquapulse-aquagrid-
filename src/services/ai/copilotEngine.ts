import type {
  AIActionDraft,
  Incident,
  IssueCategory,
  Profile,
  WaterReport,
} from '@/domain/entities';
import { ISSUE_CATEGORY_LABELS } from '@/domain/schemas';
import { findMatchingIncidents } from '@/domain/algorithms/incidentAggregation';
import { calculateWaterBudget } from '@/domain/algorithms/waterBudget';
import type { AquaPulseSnapshot } from '@/services/repositories/appRepository';

export type CopilotToolName =
  | 'get_locality_status'
  | 'search_incidents'
  | 'prepare_report'
  | 'submit_approved_report'
  | 'confirm_incident'
  | 'get_my_reports'
  | 'get_report_status'
  | 'calculate_water_budget'
  | 'get_notices';

export interface CopilotTurnResult {
  assistantMessage: string;
  providerLabel: string;
  toolUsed?: CopilotToolName;
  draft?: AIActionDraft;
  matchingIncidents?: Incident[];
  suggestedQuestions?: string[];
}

export interface AIProviderAdapter {
  readonly mode: 'deterministic_guided' | 'hosted_proxy';
  readonly displayLabel: string;
  processMessage(params: {
    message: string;
    user: Profile;
    snapshot: AquaPulseSnapshot;
    selectedLocalityId?: string;
    selectedZoneId?: string;
  }): Promise<CopilotTurnResult>;
}

export function computeDraftHash(draft: {
  localityId: string;
  zoneId: string;
  category: IssueCategory;
  observedAt: string;
  description: string;
  landmark?: string;
}): string {
  const raw = JSON.stringify(draft);
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `dh-${(hash >>> 0).toString(16)}`;
}

function detectLocalityFromText(text: string, snapshot: AquaPulseSnapshot, fallbackId: string): string {
  const lower = text.toLowerCase();
  for (const loc of snapshot.localities) {
    const clean = loc.name.split('/')[0].trim().toLowerCase();
    if (lower.includes(clean)) {
      return loc.id;
    }
  }
  return fallbackId;
}

function detectZoneFromText(
  text: string,
  localityId: string,
  snapshot: AquaPulseSnapshot,
  fallbackZoneId: string
): string {
  const lower = text.toLowerCase();
  const zones = snapshot.microZones.filter((z) => z.localityId === localityId);
  for (const z of zones) {
    if (lower.includes(z.name.toLowerCase())) {
      return z.id;
    }
  }
  if (lower.includes('block b') || lower.includes('zone b')) {
    const b = zones.find((z) => z.name.toLowerCase().endsWith(' b'));
    if (b) return b.id;
  }
  if (zones.some((z) => z.id === fallbackZoneId)) {
    return fallbackZoneId;
  }
  return zones[0]?.id ?? fallbackZoneId;
}

function detectCategoryFromText(text: string): IssueCategory | null {
  const lower = text.toLowerCase();
  if (
    lower.includes('no water') ||
    lower.includes('dry tap') ||
    lower.includes('taps have been dry') ||
    lower.includes('shortage') ||
    lower.includes('empty')
  ) {
    return 'water_shortage';
  }
  if (lower.includes('low pressure') || lower.includes('weak flow') || lower.includes('trickle')) {
    return 'low_pressure';
  }
  if (lower.includes('leak') || lower.includes('pipe burst') || lower.includes('overflow') || lower.includes('pooling')) {
    return 'water_leakage';
  }
  if (
    lower.includes('dirty') ||
    lower.includes('smell') ||
    lower.includes('odor') ||
    lower.includes('cloudy') ||
    lower.includes('turbid') ||
    lower.includes('contaminat')
  ) {
    return 'suspected_contamination';
  }
  if (lower.includes('interrupt') || lower.includes('cut') || lower.includes('stopped') || lower.includes('missed')) {
    return 'supply_interruption';
  }
  return null;
}

function detectObservedAtFromText(text: string): string {
  const lower = text.toLowerCase();
  const now = new Date();
  if (lower.includes('morning') || lower.includes('8 am') || lower.includes('7 am')) {
    const d = new Date(now);
    d.setHours(8, 0, 0, 0);
    return d.toISOString();
  }
  if (lower.includes('yesterday')) {
    const d = new Date(now.getTime() - 86400000);
    return d.toISOString();
  }
  return now.toISOString();
}

export class DeterministicGuidedCopilot implements AIProviderAdapter {
  readonly mode = 'deterministic_guided' as const;
  readonly displayLabel = 'Guided Demonstration Assistant (Deterministic · No external LLM connected)';

  async processMessage({
    message,
    user,
    snapshot,
    selectedLocalityId,
    selectedZoneId,
  }: {
    message: string;
    user: Profile;
    snapshot: AquaPulseSnapshot;
    selectedLocalityId?: string;
    selectedZoneId?: string;
  }): Promise<CopilotTurnResult> {
    const trimmed = message.trim();
    const lower = trimmed.toLowerCase();

    // 1. Check my reports tool
    if (lower.includes('my report') || lower.includes('track') || lower.includes('status of aq-')) {
      const myReports: WaterReport[] = snapshot.reports.filter((r) => r.reporterId === user.id);
      if (myReports.length === 0) {
        return {
          assistantMessage:
            'You have not submitted any reports under this demonstration account yet. Describe a water issue in your neighbourhood to prepare a structured report draft.',
          providerLabel: this.displayLabel,
          toolUsed: 'get_my_reports',
          suggestedQuestions: [
            'There has been no water in my area since morning.',
            'Show water issues near Vijay Nagar.',
          ],
        };
      }
      const summaryLines = myReports
        .slice(0, 4)
        .map(
          (r) =>
            `• ${r.trackingId} (${ISSUE_CATEGORY_LABELS[r.category]}) — Status: ${r.status.replace(/_/g, ' ')} · Linked incident: ${r.incidentId}`
        )
        .join('\n');

      return {
        assistantMessage: `Retrieved ${myReports.length} report(s) for ${user.alias} via get_my_reports:\n\n${summaryLines}`,
        providerLabel: this.displayLabel,
        toolUsed: 'get_my_reports',
      };
    }

    // 2. Water budget calculation tool
    if (
      lower.includes('budget') ||
      lower.includes('calculate') ||
      lower.includes('household') ||
      lower.includes('how much water')
    ) {
      const sizeMatch = lower.match(/(\d+)\s*(people|person|member|members|family)/);
      const householdSize = sizeMatch ? Math.min(20, Math.max(1, Number(sizeMatch[1]))) : 4;
      const budget = calculateWaterBudget({
        householdSize,
        litersPerPersonPerDay: 110,
        storedWaterLiters: 500,
        planningDays: 2,
      });

      return {
        assistantMessage:
          `Computed sample household water budget (calculate_water_budget) for ${householdSize} residents at 110 L/person/day:\n\n` +
          `• Estimated daily demand: ${budget.dailyHouseholdDemandLiters.toLocaleString()} L/day\n` +
          `• 500 L stored reserve lasts approximately ${budget.estimatedStoredDurationDays} days (${budget.estimatedStoredDurationHours} hours)\n\n` +
          `${budget.disclaimer} Open the Household Water Budget tool to customize reserve and per-person targets.`,
        providerLabel: this.displayLabel,
        toolUsed: 'calculate_water_budget',
      };
    }

    // 3. Notices lookup
    if (lower.includes('notice') || lower.includes('announcement')) {
      const notices = snapshot.posts.filter((p) => p.postType === 'official_notice');
      const lines =
        notices.length > 0
          ? notices.map((n) => `• ${n.title} — ${n.body}`).join('\n')
          : 'No active administrator demo notices at this time.';
      return {
        assistantMessage: `Retrieved official demo notices (get_notices):\n\n${lines}`,
        providerLabel: this.displayLabel,
        toolUsed: 'get_notices',
      };
    }

    // 4. Locality / incident lookup query
    const localityId = detectLocalityFromText(
      trimmed,
      snapshot,
      selectedLocalityId || user.localityId
    );
    const zoneId = detectZoneFromText(trimmed, localityId, snapshot, selectedZoneId || user.zoneId);
    const localityObj = snapshot.localities.find((l) => l.id === localityId);
    const zoneObj = snapshot.microZones.find((z) => z.id === zoneId);

    if (
      (lower.includes('show') ||
        lower.includes('status') ||
        lower.includes('explore') ||
        lower.includes('what is happening') ||
        lower.includes('issues near')) &&
      !lower.includes('since') &&
      !lower.includes('my area')
    ) {
      const locIncidents = snapshot.incidents.filter((i) => i.localityId === localityId);
      if (locIncidents.length === 0) {
        return {
          assistantMessage: `Checked ${localityObj?.name ?? 'selected locality'} via get_locality_status: no open or recent demonstration incidents recorded here yet.`,
          providerLabel: this.displayLabel,
          toolUsed: 'get_locality_status',
        };
      }
      const lines = locIncidents
        .slice(0, 5)
        .map(
          (i) =>
            `• ${i.id} [${i.status.replace(/_/g, ' ')}] — ${i.title} (${i.distinctReporterIds.length} distinct reporter(s), ${i.acceptedReportIds.length} accepted report(s))`
        )
        .join('\n');

      return {
        assistantMessage: `Current status for ${localityObj?.name ?? 'locality'} via get_locality_status:\n\n${lines}`,
        providerLabel: this.displayLabel,
        toolUsed: 'get_locality_status',
        matchingIncidents: locIncidents,
      };
    }

    // 5. Issue description -> extract facts, search matching incidents, prepare editable draft (NO auto-submit!)
    const category = detectCategoryFromText(trimmed);

    if (!category || trimmed.length < 10) {
      return {
        assistantMessage:
          `I can help structure an observation for ${zoneObj?.name ?? localityObj?.name ?? 'your locality'}. Could you share a bit more detail — for example, whether it is a water shortage, low pressure, leakage, or suspected cloudiness/odour, and when you first noticed it?`,
        providerLabel: this.displayLabel,
        suggestedQuestions: [
          `There has been no water in ${zoneObj?.name ?? 'Vijay Nagar A'} since 8 AM.`,
          `Low water pressure near ${localityObj?.name ?? 'Vijay Nagar'} since morning.`,
          `Water leakage noticed near ${localityObj?.name ?? 'Wright Town'} road valve.`,
        ],
      };
    }

    const observedAt = detectObservedAtFromText(trimmed);
    const matches = findMatchingIncidents(
      {
        zoneId,
        category,
        observedAt,
        description: trimmed,
      },
      snapshot.incidents
    );

    const draftPayload = {
      localityId,
      zoneId,
      category,
      observedAt,
      description: trimmed,
      landmark: '',
    };

    const draft: AIActionDraft = {
      id: `draft-${Date.now()}`,
      ownerId: user.id,
      ...draftPayload,
      candidateIncidentId: matches[0]?.incident.id,
      draftHash: computeDraftHash(draftPayload),
      idempotencyKey: `idem-${user.id}-${Date.now()}`,
      approved: false,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      outcome: 'pending',
      createdAt: new Date().toISOString(),
    };

    const matchNote =
      matches.length > 0
        ? `I found a compatible active incident in ${zoneObj?.name}: ${matches[0].incident.id} ("${matches[0].incident.title}", currently ${matches[0].incident.distinctReporterIds.length} distinct reporter(s), status: ${matches[0].incident.status.replace(/_/g, ' ')}).`
        : `No active matching incident was found in ${zoneObj?.name}; submitting will open a new unverified incident for administrator review.`;

    const contaminationNote =
      category === 'suspected_contamination'
        ? '\n\nNote: Suspected contamination is recorded strictly as a citizen observation, not a laboratory-verified water-quality diagnosis.'
        : '';

    return {
      assistantMessage:
        `I prepared a structured report draft for ${localityObj?.name} (${zoneObj?.name}) classified as ${ISSUE_CATEGORY_LABELS[category]}. ${matchNote}${contaminationNote}\n\n` +
        `Please review and edit the draft panel, then press "Approve & Submit Report" to persist it. Nothing is saved until you explicitly approve.`,
      providerLabel: this.displayLabel,
      toolUsed: 'prepare_report',
      draft,
      matchingIncidents: matches.map((m) => m.incident),
    };
  }
}

export const copilotEngine: AIProviderAdapter = new DeterministicGuidedCopilot();
