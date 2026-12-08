import type {
  Incident,
  IssueCategory,
  RelatedIncidentGroup,
  WaterReport,
} from '@/domain/entities';

export const DEFAULT_MATCH_WINDOW_HOURS = 24;

const CATEGORY_COMPATIBILITY: Record<IssueCategory, IssueCategory[]> = {
  water_shortage: ['water_shortage', 'supply_interruption'],
  supply_interruption: ['supply_interruption', 'water_shortage'],
  low_pressure: ['low_pressure', 'water_shortage'],
  water_leakage: ['water_leakage'],
  suspected_contamination: ['suspected_contamination'],
  other_observation: ['other_observation'],
};

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'since',
  'this',
  'that',
  'have',
  'been',
  'there',
  'near',
  'area',
  'block',
  'water',
  'since',
  'morning',
  'today',
  'in',
  'at',
  'on',
  'to',
  'of',
  'is',
  'no',
]);

export function tokenizeText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

export function computeLexicalSimilarity(a: string, b: string): number {
  const tokensA = new Set(tokenizeText(a));
  const tokensB = new Set(tokenizeText(b));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection += 1;
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  return union === 0 ? 0 : intersection / union;
}

export interface IncidentMatchCandidate {
  incident: Incident;
  score: number;
  zoneScore: number;
  categoryScore: number;
  timeScore: number;
  textScore: number;
  rationale: string;
}

export function areCategoriesCompatible(a: IssueCategory, b: IssueCategory): boolean {
  return a === b || (CATEGORY_COMPATIBILITY[a]?.includes(b) ?? false);
}

/**
 * Deterministic incident similarity based on thesis Section 07 weights:
 * zone 35%, category 30%, time 20%, text 15%.
 * Separate zones never auto-merge into one local incident.
 */
export function findMatchingIncidents(
  input: {
    zoneId: string;
    category: IssueCategory;
    observedAt: string;
    description: string;
    landmark?: string;
  },
  incidents: Incident[],
  windowHours = DEFAULT_MATCH_WINDOW_HOURS
): IncidentMatchCandidate[] {
  const observedMs = Date.parse(input.observedAt);
  if (Number.isNaN(observedMs)) return [];

  const candidates: IncidentMatchCandidate[] = [];

  for (const incident of incidents) {
    if (incident.status === 'resolved' || incident.status === 'rejected') continue;
    // Hard constraint: separate zones must remain separate incidents
    if (incident.zoneId !== input.zoneId) continue;
    if (!areCategoriesCompatible(input.category, incident.category)) continue;

    const incTimeMs = Date.parse(incident.lastObservedAt);
    const diffHours = Math.abs(observedMs - incTimeMs) / (1000 * 60 * 60);
    if (diffHours > windowHours) continue;

    // Physical leaks require compatible landmark/coarse location if both specify one
    if (
      input.category === 'water_leakage' &&
      input.landmark &&
      incident.landmark &&
      computeLexicalSimilarity(input.landmark, incident.landmark) === 0 &&
      input.landmark.toLowerCase().trim() !== incident.landmark.toLowerCase().trim()
    ) {
      continue;
    }

    const zoneScore = 1;
    const categoryScore = incident.category === input.category ? 1 : 0.7;
    const timeScore = Math.max(0, 1 - diffHours / windowHours);
    const textScore = computeLexicalSimilarity(
      `${input.description} ${input.landmark ?? ''}`,
      `${incident.title} ${incident.summary} ${incident.landmark ?? ''}`
    );

    const score =
      zoneScore * 0.35 + categoryScore * 0.3 + timeScore * 0.2 + textScore * 0.15;

    if (score >= 0.55) {
      candidates.push({
        incident,
        score: Number(score.toFixed(3)),
        zoneScore,
        categoryScore,
        timeScore: Number(timeScore.toFixed(2)),
        textScore: Number(textScore.toFixed(2)),
        rationale: `Same micro-zone (${incident.zoneId}), compatible category, within ${Math.round(diffHours)}h window (score ${(score * 100).toFixed(0)}%).`,
      });
    }
  }

  return candidates.sort((a, b) => b.score - a.score);
}

/**
 * Recompute incident reportIds, acceptedReportIds, distinctReporterIds, and status
 * purely from persisted WaterReport records so updates never inflate counts.
 */
export function recomputeIncidentMetrics(
  incident: Incident,
  allReports: WaterReport[]
): Incident {
  const linked = allReports.filter((r) => r.incidentId === incident.id);
  const reportIds = linked.map((r) => r.id);
  const acceptedStatuses = new Set(['submitted', 'corroborated', 'under_review', 'verified', 'resolved']);
  const accepted = linked.filter((r) => acceptedStatuses.has(r.status));
  const acceptedReportIds = accepted.map((r) => r.id);
  const distinctReporterIds = Array.from(new Set(accepted.map((r) => r.reporterId)));

  const sortedTimes = linked
    .map((r) => r.observedAt)
    .filter((d) => !Number.isNaN(Date.parse(d)))
    .sort((a, b) => Date.parse(a) - Date.parse(b));

  return {
    ...incident,
    reportIds,
    acceptedReportIds,
    distinctReporterIds,
    firstObservedAt: sortedTimes[0] ?? incident.firstObservedAt,
    lastObservedAt: sortedTimes[sortedTimes.length - 1] ?? incident.lastObservedAt,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Propose cross-zone candidate related incident groups without merging local incidents.
 * Explicitly labeled as suspected correlation, deduplicating accounts across member incidents.
 */
export function detectCrossZoneRelatedGroups(
  incidents: Incident[],
  existingGroups: RelatedIncidentGroup[],
  windowHours = DEFAULT_MATCH_WINDOW_HOURS
): RelatedIncidentGroup[] {
  const active = incidents.filter(
    (inc) => inc.status !== 'resolved' && inc.status !== 'rejected'
  );

  const byCategory = new Map<IssueCategory, Incident[]>();
  for (const inc of active) {
    const list = byCategory.get(inc.category) ?? [];
    list.push(inc);
    byCategory.set(inc.category, list);
  }

  const proposals: RelatedIncidentGroup[] = [];

  for (const [category, list] of byCategory.entries()) {
    const uniqueZones = new Set(list.map((i) => i.zoneId));
    if (uniqueZones.size < 2) continue;

    // Check temporal overlap within windowHours
    const times = list.map((i) => Date.parse(i.lastObservedAt));
    const minT = Math.min(...times);
    const maxT = Math.max(...times);
    if ((maxT - minT) / (1000 * 60 * 60) > windowHours * 1.5) continue;

    const incidentIds = list.map((i) => i.id).sort();
    const zoneIds = Array.from(uniqueZones).sort();
    const distinctAccounts = new Set<string>();
    for (const inc of list) {
      for (const rep of inc.distinctReporterIds) {
        distinctAccounts.add(rep);
      }
    }

    const existing = existingGroups.find(
      (g) =>
        g.incidentIds.length === incidentIds.length &&
        g.incidentIds.every((id, idx) => id === incidentIds[idx])
    );

    const now = new Date().toISOString();
    if (existing) {
      proposals.push({
        ...existing,
        zoneIds,
        distinctAccountCount: distinctAccounts.size,
        updatedAt: now,
      });
    } else {
      proposals.push({
        id: `REL-${category.slice(0, 4).toUpperCase()}-${zoneIds.join('-')}`,
        title: `Cross-zone ${category.replace(/_/g, ' ')} cluster (${zoneIds.length} micro-zones)`,
        incidentIds,
        zoneIds,
        distinctAccountCount: distinctAccounts.size,
        status: 'candidate',
        rationale: `${list.length} active incidents across ${zoneIds.length} distinct micro-zones sharing category and temporal overlap (${distinctAccounts.size} deduplicated accounts).`,
        correlationLabel: 'Suspected correlation — not confirmed shared cause',
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  return proposals;
}
