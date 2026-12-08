import type {
  AIActionDraft,
  AdminAssignment,
  AppNotification,
  AuditLog,
  CommunityComment,
  CommunityPost,
  DraftRecoveryState,
  EvidenceRecord,
  ForecastModelRun,
  Incident,
  Locality,
  MicroZone,
  NetworkNode,
  NetworkPipeline,
  NetworkScenario,
  OfflineQueuedReport,
  Profile,
  RelatedIncidentGroup,
  ReviewRecord,
  TankerAllocationResult,
  WaterReport,
} from '@/domain/entities';
import {
  adminReviewSchema,
  communityPostSchema,
  reportSubmissionSchema,
  sanitizePlainText,
} from '@/domain/schemas';
import {
  detectCrossZoneRelatedGroups,
  findMatchingIncidents,
  recomputeIncidentMetrics,
} from '@/domain/algorithms/incidentAggregation';
import { JABALPUR_LOCALITIES, INITIAL_MICRO_ZONES } from '@/data/registry/jabalpurLocalities';
import {
  DEMO_PROFILES,
  INITIAL_ADMIN_ASSIGNMENTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_COMMENTS,
  INITIAL_COMMUNITY_POSTS,
  INITIAL_INCIDENTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_RELATED_GROUPS,
  INITIAL_REPORTS,
  INITIAL_REVIEWS,
  SYNTHETIC_NETWORK_NODES,
  SYNTHETIC_NETWORK_PIPELINES,
} from '@/data/demo/seedData';
import { planEmergencyTankers } from '@/domain/algorithms/emergencyTankers';
import { localNotificationBus } from '@/services/notifications/notificationService';

export interface AquaPulseSnapshot {
  schemaVersion: number;
  lastUpdatedAt: string;
  localities: Locality[];
  microZones: MicroZone[];
  adminAssignments: AdminAssignment[];
  reports: WaterReport[];
  incidents: Incident[];
  relatedGroups: RelatedIncidentGroup[];
  evidence: EvidenceRecord[];
  reviews: ReviewRecord[];
  posts: CommunityPost[];
  comments: CommunityComment[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  aiActionDrafts: AIActionDraft[];
  networkNodes: NetworkNode[];
  networkPipelines: NetworkPipeline[];
  networkScenarios: NetworkScenario[];
  tankerAllocations: TankerAllocationResult[];
  forecastRuns: ForecastModelRun[];
  draftRecovery: Record<string, DraftRecoveryState>;
  offlineQueue: OfflineQueuedReport[];
}

export interface SubmitReportInput {
  actor: Profile;
  localityId: string;
  zoneId: string;
  category: WaterReport['category'];
  observedAt: string;
  description: string;
  landmark?: string;
  idempotencyKey: string;
  source: WaterReport['source'];
  targetIncidentId?: string;
  evidence?: Omit<EvidenceRecord, 'id' | 'reportId' | 'createdAt'>;
}

export interface SubmitReportResult {
  report: WaterReport;
  incident: Incident;
  deduplicated: boolean;
  groupedWithExisting: boolean;
}

export interface AppRepository {
  loadSnapshot(): Promise<AquaPulseSnapshot>;
  resetDemoData(actor?: Profile): Promise<AquaPulseSnapshot>;
  submitReport(input: SubmitReportInput): Promise<SubmitReportResult>;
  updateReport(
    actor: Profile,
    reportId: string,
    patch: { description?: string; correctionNote?: string; resolutionFeedback?: string }
  ): Promise<WaterReport>;
  confirmIncident(actor: Profile, incidentId: string): Promise<{ incident: Incident; alreadyConfirmed: boolean }>;
  reviewTarget(
    actor: Profile,
    input: {
      targetType: ReviewRecord['targetType'];
      targetId: string;
      decision: ReviewRecord['decision'];
      reason: string;
    }
  ): Promise<AquaPulseSnapshot>;
  createCommunityPost(
    actor: Profile,
    input: {
      localityId: string;
      zoneId: string;
      category: CommunityPost['category'];
      observedAt: string;
      title: string;
      body: string;
      linkedIncidentId?: string;
      postType?: CommunityPost['postType'];
    }
  ): Promise<CommunityPost>;
  addComment(actor: Profile, postId: string, body: string): Promise<CommunityComment>;
  togglePostHelpful(actor: Profile, postId: string): Promise<CommunityPost>;
  togglePostFollow(actor: Profile, postId: string): Promise<CommunityPost>;
  flagCommunityPost(actor: Profile, postId: string, reason: string): Promise<CommunityPost>;
  moderateCommunityPost(
    actor: Profile,
    postId: string,
    status: CommunityPost['moderationStatus'],
    reason: string
  ): Promise<CommunityPost>;
  markPostConverted(actor: Profile, postId: string, reportId: string): Promise<void>;
  markNotificationRead(actor: Profile, notificationId: string): Promise<void>;
  markAllNotificationsRead(actor: Profile): Promise<void>;
  addMicroZone(
    actor: Profile,
    input: { localityId: string; name: string; label: string }
  ): Promise<MicroZone>;
  assignAdminZone(
    actor: Profile,
    input: { adminId: string; zoneId: string }
  ): Promise<AdminAssignment>;
  saveDraftRecovery(ownerId: string, draft: DraftRecoveryState | null): Promise<void>;
  enqueueOfflineReport(item: OfflineQueuedReport): Promise<void>;
  removeOfflineQueuedReport(id: string): Promise<void>;
  saveAIActionDraft(draft: AIActionDraft): Promise<void>;
  saveSimulationScenario(scenario: NetworkScenario): Promise<void>;
  saveTankerAllocation(result: TankerAllocationResult): Promise<void>;
  saveForecastRun(run: ForecastModelRun): Promise<void>;
}

const DB_NAME = 'aquapulse_demo_db';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';
const SNAPSHOT_KEY = 'primary_v1';
export const CURRENT_SCHEMA_VERSION = 1;

export function createSeedSnapshot(): AquaPulseSnapshot {
  const reports = INITIAL_REPORTS.map((r) => ({ ...r }));
  const incidents = INITIAL_INCIDENTS.map((inc) =>
    recomputeIncidentMetrics({ ...inc }, reports)
  );
  const relatedGroups = detectCrossZoneRelatedGroups(incidents, INITIAL_RELATED_GROUPS);

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    lastUpdatedAt: new Date().toISOString(),
    localities: JABALPUR_LOCALITIES.map((l) => ({ ...l })),
    microZones: INITIAL_MICRO_ZONES.map((z) => ({ ...z })),
    adminAssignments: INITIAL_ADMIN_ASSIGNMENTS.map((a) => ({ ...a })),
    reports,
    incidents,
    relatedGroups,
    evidence: [],
    reviews: INITIAL_REVIEWS.map((r) => ({ ...r })),
    posts: INITIAL_COMMUNITY_POSTS.map((p) => ({ ...p })),
    comments: INITIAL_COMMENTS.map((c) => ({ ...c })),
    notifications: INITIAL_NOTIFICATIONS.map((n) => ({ ...n })),
    auditLogs: INITIAL_AUDIT_LOGS.map((a) => ({ ...a })),
    aiActionDrafts: [],
    networkNodes: SYNTHETIC_NETWORK_NODES.map((n) => ({ ...n })),
    networkPipelines: SYNTHETIC_NETWORK_PIPELINES.map((p) => ({ ...p })),
    networkScenarios: [],
    tankerAllocations: [],
    forecastRuns: [],
    draftRecovery: {},
    offlineQueue: [],
  };
}

function openIndexedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function idbGetSnapshot(): Promise<AquaPulseSnapshot | null> {
  const db = await openIndexedDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(SNAPSHOT_KEY);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as AquaPulseSnapshot | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('IndexedDB read error'));
    };
  });
}

async function idbPutSnapshot(snapshot: AquaPulseSnapshot): Promise<void> {
  const db = await openIndexedDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(snapshot, SNAPSHOT_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB write error'));
    };
  });
}

function nextSequentialCode(prefix: string, existingIds: string[], startNum: number): string {
  let max = startNum - 1;
  for (const id of existingIds) {
    const match = id.match(/(\d+)$/);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (num > max) max = num;
    }
  }
  return `${prefix}-${String(max + 1).padStart(3, '0')}`;
}

export class IndexedDBAppRepository implements AppRepository {
  private memoryFallback: AquaPulseSnapshot | null = null;
  private writeQueue: Promise<unknown> = Promise.resolve();

  private runSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const run = async (): Promise<T> => typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request(DB_NAME + ':write', fn)
      : fn();
    const next = this.writeQueue.then(run, run);
    this.writeQueue = next.catch(() => {});
    return next;
  }

  private allocateEmergency(snapshot: AquaPulseSnapshot, incident: Incident, actor: Profile, now: string): AppNotification[] {
    const plan = planEmergencyTankers(incident, snapshot.microZones, snapshot.tankerAllocations, Date.parse(now));
    if (!plan?.emergency) return [];
    snapshot.tankerAllocations.unshift(plan);
    const tankerIds = plan.emergency.tankerIds.join(', ');
    snapshot.auditLogs.unshift({
      id: 'audit-' + plan.id,
      actorId: actor.id,
      actorAlias: actor.alias,
      actorRole: actor.role,
      action: 'auto_allocate_emergency_tankers',
      entityType: 'tanker_allocation',
      entityId: plan.id,
      summary: 'Automatically reserved ' + tankerIds + ' in the demo fleet for ' + incident.id + '.',
      metadata: { source: 'emergency_rule', corroboratingAccounts: plan.emergency.corroboratingAccounts },
      createdAt: now,
    });

    const recipients = new Set(['demo-coordinator', ...snapshot.adminAssignments
      .filter(assignment => assignment.zoneId === incident.zoneId && (!assignment.activeUntil || assignment.activeUntil > now))
      .map(assignment => assignment.adminId)]);
    const notifications: AppNotification[] = [...recipients].map(recipientId => ({
      id: 'notif-' + plan.id + '-' + recipientId,
      recipientId,
      eventType: 'admin_notice',
      title: 'Emergency tanker allocation recorded',
      message: 'Demo tankers ' + tankerIds + ' reserved for ' + incident.id + '.',
      targetRoute: '/admin/allocation',
      targetEntityId: plan.id,
      read: false,
      createdAt: now,
    }));
    snapshot.notifications.unshift(...notifications);
    return notifications;
  }

  private async readCurrent(): Promise<AquaPulseSnapshot> {
    try {
      const existing = await idbGetSnapshot();
      if (existing && existing.schemaVersion === CURRENT_SCHEMA_VERSION) {
        this.memoryFallback = existing;
        return existing;
      }
      const seeded = createSeedSnapshot();
      await idbPutSnapshot(seeded);
      this.memoryFallback = seeded;
      return seeded;
    } catch {
      if (!this.memoryFallback) {
        this.memoryFallback = createSeedSnapshot();
      }
      return this.memoryFallback;
    }
  }

  private async persist(snapshot: AquaPulseSnapshot): Promise<AquaPulseSnapshot> {
    const updated: AquaPulseSnapshot = {
      ...snapshot,
      lastUpdatedAt: new Date().toISOString(),
    };
    this.memoryFallback = updated;
    try {
      await idbPutSnapshot(updated);
    } catch {
      // Keep memory fallback if IndexedDB quota/context fails
    }
    return updated;
  }

  async loadSnapshot(): Promise<AquaPulseSnapshot> {
    return this.readCurrent();
  }

  async resetDemoData(actor?: Profile): Promise<AquaPulseSnapshot> {
    return this.runSerialized(async () => {
      const fresh = createSeedSnapshot();
      if (actor) {
        fresh.auditLogs.unshift({
          id: `audit-reset-${Date.now()}`,
          actorId: actor.id,
          actorAlias: actor.alias,
          actorRole: actor.role,
          action: 'reset_demo_data',
          entityType: 'system',
          entityId: 'demo-seed',
          summary: 'Confirmed demo data reset executed; isolated seed dataset restored.',
          createdAt: new Date().toISOString(),
        });
      }
      return this.persist(fresh);
    });
  }

  async submitReport(input: SubmitReportInput): Promise<SubmitReportResult> {
    return this.runSerialized(async () => {
      if (input.actor.role === 'guest') {
        throw new Error('Guest users must select a demonstration account before submitting a report.');
      }

      const parsed = reportSubmissionSchema.parse({
        localityId: input.localityId,
        zoneId: input.zoneId,
        category: input.category,
        observedAt: input.observedAt,
        description: sanitizePlainText(input.description),
        landmark: input.landmark ? sanitizePlainText(input.landmark) : undefined,
        idempotencyKey: input.idempotencyKey,
      });

      const snap = await this.readCurrent();

      // Idempotency enforcement: prevent duplicate submission with same key
      const existingReport = snap.reports.find(
        (r) => r.idempotencyKey === parsed.idempotencyKey
      );
      if (existingReport) {
        const linkedIncident = snap.incidents.find(
          (i) => i.id === existingReport.incidentId
        );
        if (linkedIncident) {
          return {
            report: existingReport,
            incident: linkedIncident,
            deduplicated: true,
            groupedWithExisting: true,
          };
        }
      }

      const locality = snap.localities.find((l) => l.id === parsed.localityId);
      const zone = snap.microZones.find((z) => z.id === parsed.zoneId);
      if (!locality || !zone || zone.localityId !== locality.id) {
        throw new Error('Selected locality and micro-zone do not match registry records.');
      }

      const now = new Date().toISOString();
      const trackingId = nextSequentialCode(
        'AQ',
        snap.reports.map((r) => r.trackingId),
        107
      );
      const reportId = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      // Determine incident grouping
      let targetIncident: Incident | undefined;
      let groupedWithExisting = false;

      if (input.targetIncidentId) {
        const candidate = snap.incidents.find((i) => i.id === input.targetIncidentId);
        if (candidate && candidate.zoneId === parsed.zoneId) {
          targetIncident = candidate;
          groupedWithExisting = true;
        }
      }

      if (!targetIncident) {
        const matches = findMatchingIncidents(
          {
            zoneId: parsed.zoneId,
            category: parsed.category,
            observedAt: parsed.observedAt,
            description: parsed.description,
            landmark: parsed.landmark,
          },
          snap.incidents
        );
        if (matches.length > 0) {
          targetIncident = matches[0].incident;
          groupedWithExisting = true;
        }
      }

      let evidenceIds: string[] = [];
      if (input.evidence) {
        const evId = `ev-${Date.now()}`;
        const evRecord: EvidenceRecord = {
          ...input.evidence,
          id: evId,
          reportId,
          createdAt: now,
        };
        snap.evidence.push(evRecord);
        evidenceIds = [evId];
      }

      if (!targetIncident) {
        const incId = nextSequentialCode(
          'INC',
          snap.incidents.map((i) => i.id),
          6
        );
        targetIncident = {
          id: incId,
          localityId: parsed.localityId,
          zoneId: parsed.zoneId,
          category: parsed.category,
          title: `${parsed.category.replace(/_/g, ' ')} in ${zone.name}`,
          summary: parsed.description.slice(0, 180),
          status: 'unverified',
          landmark: parsed.landmark,
          reportIds: [],
          acceptedReportIds: [],
          distinctReporterIds: [],
          confirmationUserIds: [input.actor.id],
          firstObservedAt: parsed.observedAt,
          lastObservedAt: parsed.observedAt,
          groupingRationale: `Created new incident for ${zone.name}.`,
          createdAt: now,
          updatedAt: now,
        };
        snap.incidents.unshift(targetIncident);
      } else {
        if (!targetIncident.confirmationUserIds.includes(input.actor.id)) {
          targetIncident.confirmationUserIds = [
            ...targetIncident.confirmationUserIds,
            input.actor.id,
          ];
        }
      }

      const newReport: WaterReport = {
        id: reportId,
        trackingId,
        reporterId: input.actor.id,
        reporterAlias: input.actor.alias,
        localityId: parsed.localityId,
        zoneId: parsed.zoneId,
        category: parsed.category,
        observedAt: parsed.observedAt,
        description: parsed.description,
        landmark: parsed.landmark,
        evidenceIds,
        status: groupedWithExisting ? 'corroborated' : 'submitted',
        incidentId: targetIncident.id,
        idempotencyKey: parsed.idempotencyKey,
        source: input.source,
        revisionCount: 1,
        createdAt: now,
        updatedAt: now,
      };

      snap.reports.unshift(newReport);

      // Recompute metrics cleanly from persisted reports
      const updatedIncident = recomputeIncidentMetrics(targetIncident, snap.reports);
      snap.incidents = snap.incidents.map((i) =>
        i.id === updatedIncident.id ? updatedIncident : i
      );

      // Recompute cross-zone suspected correlations without merging local incidents
      snap.relatedGroups = detectCrossZoneRelatedGroups(
        snap.incidents,
        snap.relatedGroups
      );

      // Emit durable notifications for authorized assigned admins & coordinator
      const assignedAdminIds = snap.adminAssignments
        .filter((a) => a.zoneId === parsed.zoneId)
        .map((a) => a.adminId);
      const recipients = Array.from(
        new Set([...assignedAdminIds, 'demo-coordinator'])
      );

      const createdNotifs: AppNotification[] = recipients.map((recipientId) => ({
        id: `notif-${Date.now()}-${recipientId}`,
        recipientId,
        eventType: groupedWithExisting ? 'corroboration' : 'new_report',
        title: groupedWithExisting
          ? `Corroboration ${trackingId} on ${updatedIncident.id}`
          : `New report ${trackingId} in ${zone.name}`,
        message: `${input.actor.alias} reported ${parsed.category.replace(/_/g, ' ')} in ${zone.name}. Distinct reporters: ${updatedIncident.distinctReporterIds.length}.`,
        targetRoute: `/admin/verification?reportId=${newReport.id}`,
        targetEntityId: newReport.id,
        read: false,
        createdAt: now,
      }));

      snap.notifications.unshift(...createdNotifs);

      snap.auditLogs.unshift({
        id: `audit-${Date.now()}`,
        actorId: input.actor.id,
        actorAlias: input.actor.alias,
        actorRole: input.actor.role,
        action: 'submit_report',
        entityType: 'report',
        entityId: newReport.id,
        summary: `Submitted ${trackingId} (${zone.name}) linked to ${updatedIncident.id}.`,
        createdAt: now,
      });

      // Clear draft recovery for owner on success
      if (snap.draftRecovery[input.actor.id]) {
        delete snap.draftRecovery[input.actor.id];
      }

      const emergencyNotifs = this.allocateEmergency(snap, updatedIncident, input.actor, now);
      await this.persist(snap);
      localNotificationBus.publish([...createdNotifs, ...emergencyNotifs]);

      return {
        report: newReport,
        incident: updatedIncident,
        deduplicated: false,
        groupedWithExisting,
      };
    });
  }

  async updateReport(
    actor: Profile,
    reportId: string,
    patch: { description?: string; correctionNote?: string; resolutionFeedback?: string }
  ): Promise<WaterReport> {
    return this.runSerialized(async () => {
      const snap = await this.readCurrent();
      const idx = snap.reports.findIndex((r) => r.id === reportId);
      if (idx === -1) throw new Error('Report not found.');
      const existing = snap.reports[idx];
      if (existing.reporterId !== actor.id && actor.role !== 'coordinator') {
        throw new Error('Only the reporting account can update this report.');
      }

      const now = new Date().toISOString();
      const updated: WaterReport = {
        ...existing,
        description: patch.description
          ? sanitizePlainText(patch.description)
          : existing.description,
        correctionNote: patch.correctionNote
          ? sanitizePlainText(patch.correctionNote)
          : existing.correctionNote,
        resolutionFeedback: patch.resolutionFeedback
          ? sanitizePlainText(patch.resolutionFeedback)
          : existing.resolutionFeedback,
        revisionCount: existing.revisionCount + 1,
        updatedAt: now,
      };

      snap.reports[idx] = updated;

      // Recompute incident metrics — confirms revision does NOT inflate unique reporters
      const incIdx = snap.incidents.findIndex((i) => i.id === updated.incidentId);
      if (incIdx !== -1) {
        snap.incidents[incIdx] = recomputeIncidentMetrics(
          snap.incidents[incIdx],
          snap.reports
        );
      }

      snap.auditLogs.unshift({
        id: `audit-upd-${Date.now()}`,
        actorId: actor.id,
        actorAlias: actor.alias,
        actorRole: actor.role,
        action: 'update_report',
        entityType: 'report',
        entityId: updated.id,
        summary: `Updated report ${updated.trackingId} (revision ${updated.revisionCount}).`,
        createdAt: now,
      });

      await this.persist(snap);
      return updated;
    });
  }

  async confirmIncident(
    actor: Profile,
    incidentId: string
  ): Promise<{ incident: Incident; alreadyConfirmed: boolean }> {
    return this.runSerialized(async () => {
      if (actor.role === 'guest') {
        throw new Error('Sign in with a demo account to confirm an observation.');
      }
      const snap = await this.readCurrent();
      const idx = snap.incidents.findIndex((i) => i.id === incidentId);
      if (idx === -1) throw new Error('Incident not found.');
      const inc = snap.incidents[idx];

      if (inc.confirmationUserIds.includes(actor.id)) {
        return { incident: inc, alreadyConfirmed: true };
      }

      const updated: Incident = {
        ...inc,
        confirmationUserIds: [...inc.confirmationUserIds, actor.id],
        updatedAt: new Date().toISOString(),
      };
      snap.incidents[idx] = updated;

      snap.auditLogs.unshift({
        id: `audit-conf-${Date.now()}`,
        actorId: actor.id,
        actorAlias: actor.alias,
        actorRole: actor.role,
        action: 'confirm_incident',
        entityType: 'incident',
        entityId: inc.id,
        summary: `${actor.alias} confirmed experiencing ${inc.id} (unique per account).`,
        createdAt: new Date().toISOString(),
      });

      const emergencyNotifs = this.allocateEmergency(snap, updated, actor, updated.updatedAt);
      await this.persist(snap);
      if (emergencyNotifs.length) localNotificationBus.publish(emergencyNotifs);
      return { incident: updated, alreadyConfirmed: false };
    });
  }

  async reviewTarget(
    actor: Profile,
    input: {
      targetType: ReviewRecord['targetType'];
      targetId: string;
      decision: ReviewRecord['decision'];
      reason: string;
    }
  ): Promise<AquaPulseSnapshot> {
    return this.runSerialized(async () => {
      if (actor.role !== 'admin' && actor.role !== 'coordinator') {
        throw new Error('Only assigned locality administrators or coordinators may review records.');
      }
      const parsed = adminReviewSchema.parse({
        ...input,
        reason: sanitizePlainText(input.reason),
      });

      const snap = await this.readCurrent();
      const now = new Date().toISOString();

      const assignedZones = new Set(
        snap.adminAssignments
          .filter((a) => a.adminId === actor.id)
          .map((a) => a.zoneId)
      );

      if (parsed.targetType === 'report') {
        const rep = snap.reports.find((r) => r.id === parsed.targetId);
        if (!rep) throw new Error('Target report not found.');
        if (actor.role === 'admin' && !assignedZones.has(rep.zoneId)) {
          throw new Error(
            'Scope boundary: you are not assigned to this report’s micro-zone.'
          );
        }

        const nextStatus: WaterReport['status'] =
          parsed.decision === 'accept'
            ? 'under_review'
            : parsed.decision === 'verify'
              ? 'verified'
              : parsed.decision === 'reject'
                ? 'rejected'
                : parsed.decision === 'dispute'
                  ? 'disputed'
                  : parsed.decision === 'resolve'
                    ? 'resolved'
                    : 'under_review';

        rep.status = nextStatus;
        rep.reviewReason = parsed.reason;
        rep.updatedAt = now;

        const inc = snap.incidents.find((i) => i.id === rep.incidentId);
        if (inc) {
          if (parsed.decision === 'verify') inc.status = 'verified';
          else if (parsed.decision === 'reject' && inc.acceptedReportIds.length <= 1) {
            inc.status = 'rejected';
          } else if (parsed.decision === 'dispute') inc.status = 'disputed';
          else if (parsed.decision === 'resolve') inc.status = 'resolved';
          else if (parsed.decision === 'accept') inc.status = 'under_review';

          inc.reviewReason = parsed.reason;
          inc.reviewedBy = actor.id;
          inc.reviewedAt = now;

          const recomputed = recomputeIncidentMetrics(inc, snap.reports);
          snap.incidents = snap.incidents.map((i) =>
            i.id === recomputed.id ? recomputed : i
          );
        }

        // Notify the citizen reporter
        const notif: AppNotification = {
          id: `notif-rev-${Date.now()}`,
          recipientId: rep.reporterId,
          eventType: 'report_status_changed',
          title: `Report ${rep.trackingId} ${nextStatus.replace(/_/g, ' ')}`,
          message: `Reviewed by ${actor.alias}: ${parsed.reason}`,
          targetRoute: '/citizen/reports',
          targetEntityId: rep.id,
          read: false,
          createdAt: now,
        };
        snap.notifications.unshift(notif);
        localNotificationBus.publish([notif]);
      } else if (parsed.targetType === 'incident') {
        const inc = snap.incidents.find((i) => i.id === parsed.targetId);
        if (!inc) throw new Error('Incident not found.');
        if (actor.role === 'admin' && !assignedZones.has(inc.zoneId)) {
          throw new Error('Scope boundary: incident is outside your assigned zones.');
        }

        inc.status =
          parsed.decision === 'verify'
            ? 'verified'
            : parsed.decision === 'reject'
              ? 'rejected'
              : parsed.decision === 'dispute'
                ? 'disputed'
                : parsed.decision === 'resolve'
                  ? 'resolved'
                  : 'under_review';
        inc.reviewReason = parsed.reason;
        inc.reviewedBy = actor.id;
        inc.reviewedAt = now;
        inc.updatedAt = now;
      } else if (parsed.targetType === 'related_group') {
        const group = snap.relatedGroups.find((g) => g.id === parsed.targetId);
        if (!group) throw new Error('Related incident group not found.');
        group.status =
          parsed.decision === 'reject' ? 'dismissed' : 'reviewed_correlated';
        group.reviewedBy = actor.id;
        group.reviewReason = parsed.reason;
        group.updatedAt = now;
      }

      snap.reviews.unshift({
        id: `rev-${Date.now()}`,
        targetType: parsed.targetType,
        targetId: parsed.targetId,
        reviewerId: actor.id,
        reviewerAlias: actor.alias,
        decision: parsed.decision,
        reason: parsed.reason,
        createdAt: now,
      });

      snap.auditLogs.unshift({
        id: `audit-rev-${Date.now()}`,
        actorId: actor.id,
        actorAlias: actor.alias,
        actorRole: actor.role,
        action: `review_${parsed.targetType}`,
        entityType: parsed.targetType,
        entityId: parsed.targetId,
        summary: `${parsed.decision} (${parsed.targetType} ${parsed.targetId}): ${parsed.reason}`,
        createdAt: now,
      });

      return this.persist(snap);
    });
  }

  async createCommunityPost(
    actor: Profile,
    input: {
      localityId: string;
      zoneId: string;
      category: CommunityPost['category'];
      observedAt: string;
      title: string;
      body: string;
      linkedIncidentId?: string;
      postType?: CommunityPost['postType'];
    }
  ): Promise<CommunityPost> {
    return this.runSerialized(async () => {
      if (actor.role === 'guest') {
        throw new Error('Sign in with a demo account to publish an observation.');
      }
      const parsed = communityPostSchema.parse({
        localityId: input.localityId,
        zoneId: input.zoneId,
        category: input.category,
        observedAt: input.observedAt,
        title: sanitizePlainText(input.title),
        body: sanitizePlainText(input.body),
      });

      const snap = await this.readCurrent();
      const now = new Date().toISOString();
      const post: CommunityPost = {
        id: `post-${Date.now()}`,
        authorId: actor.id,
        authorAlias: actor.alias,
        localityId: parsed.localityId,
        zoneId: parsed.zoneId,
        category: parsed.category,
        observedAt: parsed.observedAt,
        title: parsed.title,
        body: parsed.body,
        linkedIncidentId: input.linkedIncidentId,
        postType:
          input.postType === 'official_notice' && (actor.role === 'admin' || actor.role === 'coordinator')
            ? 'official_notice'
            : input.postType === 'restoration_update'
              ? 'restoration_update'
              : 'observation',
        helpfulUserIds: [],
        followerUserIds: [actor.id],
        flaggedByUserIds: [],
        moderationStatus: 'visible',
        createdAt: now,
        updatedAt: now,
      };

      snap.posts.unshift(post);
      snap.auditLogs.unshift({
        id: `audit-post-${Date.now()}`,
        actorId: actor.id,
        actorAlias: actor.alias,
        actorRole: actor.role,
        action: 'create_community_post',
        entityType: 'post',
        entityId: post.id,
        summary: `Published community post "${post.title}".`,
        createdAt: now,
      });

      await this.persist(snap);
      return post;
    });
  }

  async addComment(actor: Profile, postId: string, body: string): Promise<CommunityComment> {
    return this.runSerialized(async () => {
      if (actor.role === 'guest') {
        throw new Error('Sign in to comment.');
      }
      const clean = sanitizePlainText(body);
      if (clean.length < 2) throw new Error('Comment cannot be empty.');
      const snap = await this.readCurrent();
      const comment: CommunityComment = {
        id: `cmt-${Date.now()}`,
        postId,
        authorId: actor.id,
        authorAlias: actor.alias,
        body: clean,
        createdAt: new Date().toISOString(),
      };
      snap.comments.push(comment);
      await this.persist(snap);
      return comment;
    });
  }

  async togglePostHelpful(actor: Profile, postId: string): Promise<CommunityPost> {
    return this.runSerialized(async () => {
      if (actor.role === 'guest') throw new Error('Sign in to react.');
      const snap = await this.readCurrent();
      const post = snap.posts.find((p) => p.id === postId);
      if (!post) throw new Error('Post not found.');
      const exists = post.helpfulUserIds.includes(actor.id);
      post.helpfulUserIds = exists
        ? post.helpfulUserIds.filter((id) => id !== actor.id)
        : [...post.helpfulUserIds, actor.id];
      post.updatedAt = new Date().toISOString();
      await this.persist(snap);
      return post;
    });
  }

  async togglePostFollow(actor: Profile, postId: string): Promise<CommunityPost> {
    return this.runSerialized(async () => {
      if (actor.role === 'guest') throw new Error('Sign in to follow topics.');
      const snap = await this.readCurrent();
      const post = snap.posts.find((p) => p.id === postId);
      if (!post) throw new Error('Post not found.');
      const exists = post.followerUserIds.includes(actor.id);
      post.followerUserIds = exists
        ? post.followerUserIds.filter((id) => id !== actor.id)
        : [...post.followerUserIds, actor.id];
      await this.persist(snap);
      return post;
    });
  }

  async flagCommunityPost(actor: Profile, postId: string, reason: string): Promise<CommunityPost> {
    return this.runSerialized(async () => {
      if (actor.role === 'guest') throw new Error('Sign in to flag posts.');
      const snap = await this.readCurrent();
      const post = snap.posts.find((p) => p.id === postId);
      if (!post) throw new Error('Post not found.');
      if (!post.flaggedByUserIds.includes(actor.id)) {
        post.flaggedByUserIds.push(actor.id);
      }
      post.moderationStatus = 'flagged';
      post.moderationReason = sanitizePlainText(reason) || 'Flagged for moderator review';
      post.updatedAt = new Date().toISOString();
      await this.persist(snap);
      return post;
    });
  }

  async moderateCommunityPost(
    actor: Profile,
    postId: string,
    status: CommunityPost['moderationStatus'],
    reason: string
  ): Promise<CommunityPost> {
    return this.runSerialized(async () => {
      if (actor.role !== 'admin' && actor.role !== 'coordinator') {
        throw new Error('Only moderators/administrators can moderate posts.');
      }
      const snap = await this.readCurrent();
      const post = snap.posts.find((p) => p.id === postId);
      if (!post) throw new Error('Post not found.');
      post.moderationStatus = status;
      post.moderationReason = sanitizePlainText(reason);
      if (status === 'redacted') {
        post.body = '[Personal details or unverified identifiers removed by moderator]';
      }
      post.updatedAt = new Date().toISOString();
      snap.auditLogs.unshift({
        id: `audit-mod-${Date.now()}`,
        actorId: actor.id,
        actorAlias: actor.alias,
        actorRole: actor.role,
        action: 'moderate_post',
        entityType: 'post',
        entityId: postId,
        summary: `Set post ${postId} moderation status to ${status}: ${post.moderationReason}`,
        createdAt: new Date().toISOString(),
      });
      await this.persist(snap);
      return post;
    });
  }

  async markPostConverted(actor: Profile, postId: string, reportId: string): Promise<void> {
    return this.runSerialized(async () => {
      const snap = await this.readCurrent();
      const post = snap.posts.find((p) => p.id === postId);
      if (post && post.authorId === actor.id) {
        post.convertedReportId = reportId;
        post.updatedAt = new Date().toISOString();
        await this.persist(snap);
      }
    });
  }

  async markNotificationRead(actor: Profile, notificationId: string): Promise<void> {
    return this.runSerialized(async () => {
      const snap = await this.readCurrent();
      for (const n of snap.notifications) {
        if (n.id === notificationId && n.recipientId === actor.id) {
          n.read = true;
        }
      }
      await this.persist(snap);
    });
  }

  async markAllNotificationsRead(actor: Profile): Promise<void> {
    return this.runSerialized(async () => {
      const snap = await this.readCurrent();
      for (const n of snap.notifications) {
        if (n.recipientId === actor.id) {
          n.read = true;
        }
      }
      await this.persist(snap);
    });
  }

  async addMicroZone(
    actor: Profile,
    input: { localityId: string; name: string; label: string }
  ): Promise<MicroZone> {
    return this.runSerialized(async () => {
      if (actor.role !== 'coordinator' && actor.role !== 'admin') {
        throw new Error('Only administrators or coordinators can register synthetic micro-zones.');
      }
      const snap = await this.readCurrent();
      const loc = snap.localities.find((l) => l.id === input.localityId);
      if (!loc) throw new Error('Locality not found.');

      const cleanName = sanitizePlainText(input.name);
      const id = `zone-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-3)}`;
      const zone: MicroZone = {
        id,
        localityId: loc.id,
        name: cleanName,
        label: sanitizePlainText(input.label) || `${cleanName} (Synthetic Demo Zone)`,
        boundaryType: 'synthetic_grid',
        center: loc.coordinates ? { lat: loc.coordinates.lat + 0.002, lng: loc.coordinates.lng + 0.002 } : null,
        isSynthetic: true,
        createdAt: new Date().toISOString(),
      };
      snap.microZones.push(zone);
      snap.auditLogs.unshift({
        id: `audit-zone-${Date.now()}`,
        actorId: actor.id,
        actorAlias: actor.alias,
        actorRole: actor.role,
        action: 'add_micro_zone',
        entityType: 'zone',
        entityId: zone.id,
        summary: `Added synthetic micro-zone ${zone.name} under ${loc.name}.`,
        createdAt: new Date().toISOString(),
      });
      await this.persist(snap);
      return zone;
    });
  }

  async assignAdminZone(
    actor: Profile,
    input: { adminId: string; zoneId: string }
  ): Promise<AdminAssignment> {
    return this.runSerialized(async () => {
      if (actor.role !== 'coordinator') {
        throw new Error('Only the City Coordinator can assign or reassign locality admin zones.');
      }
      const snap = await this.readCurrent();
      const admin = DEMO_PROFILES.find((p) => p.id === input.adminId && p.role === 'admin');
      const zone = snap.microZones.find((z) => z.id === input.zoneId);
      if (!admin || !zone) throw new Error('Invalid administrator or micro-zone.');

      const existing = snap.adminAssignments.find(
        (a) => a.adminId === admin.id && a.zoneId === zone.id
      );
      if (existing) return existing;

      const assignment: AdminAssignment = {
        id: `assign-${Date.now()}`,
        adminId: admin.id,
        zoneId: zone.id,
        role: 'locality_admin',
        activeFrom: new Date().toISOString(),
        assignedBy: actor.id,
      };
      snap.adminAssignments.push(assignment);
      snap.auditLogs.unshift({
        id: `audit-assign-${Date.now()}`,
        actorId: actor.id,
        actorAlias: actor.alias,
        actorRole: actor.role,
        action: 'assign_admin_zone',
        entityType: 'admin_assignment',
        entityId: assignment.id,
        summary: `Assigned ${admin.alias} to ${zone.name}.`,
        createdAt: new Date().toISOString(),
      });
      await this.persist(snap);
      return assignment;
    });
  }

  async saveDraftRecovery(ownerId: string, draft: DraftRecoveryState | null): Promise<void> {
    return this.runSerialized(async () => {
      const snap = await this.readCurrent();
      if (draft === null) {
        delete snap.draftRecovery[ownerId];
      } else {
        snap.draftRecovery[ownerId] = draft;
      }
      await this.persist(snap);
    });
  }

  async enqueueOfflineReport(item: OfflineQueuedReport): Promise<void> {
    return this.runSerialized(async () => {
      const snap = await this.readCurrent();
      snap.offlineQueue.push(item);
      await this.persist(snap);
    });
  }

  async removeOfflineQueuedReport(id: string): Promise<void> {
    return this.runSerialized(async () => {
      const snap = await this.readCurrent();
      snap.offlineQueue = snap.offlineQueue.filter((q) => q.id !== id);
      await this.persist(snap);
    });
  }

  async saveAIActionDraft(draft: AIActionDraft): Promise<void> {
    return this.runSerialized(async () => {
      const snap = await this.readCurrent();
      const idx = snap.aiActionDrafts.findIndex((d) => d.id === draft.id);
      if (idx === -1) {
        snap.aiActionDrafts.unshift(draft);
      } else {
        snap.aiActionDrafts[idx] = draft;
      }
      await this.persist(snap);
    });
  }

  async saveSimulationScenario(scenario: NetworkScenario): Promise<void> {
    return this.runSerialized(async () => {
      const snap = await this.readCurrent();
      snap.networkScenarios.unshift(scenario);
      snap.networkScenarios = snap.networkScenarios.slice(0, 12);
      await this.persist(snap);
    });
  }

  async saveTankerAllocation(result: TankerAllocationResult): Promise<void> {
    return this.runSerialized(async () => {
      const snap = await this.readCurrent();
      snap.tankerAllocations.unshift(result);
      const manual = snap.tankerAllocations.filter(plan => !plan.emergency).slice(0, 12);
      const emergency = snap.tankerAllocations.filter(plan => plan.emergency);
      snap.tankerAllocations = [...emergency, ...manual].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      await this.persist(snap);
    });
  }

  async saveForecastRun(run: ForecastModelRun): Promise<void> {
    return this.runSerialized(async () => {
      const snap = await this.readCurrent();
      snap.forecastRuns.unshift(run);
      snap.forecastRuns = snap.forecastRuns.slice(0, 8);
      await this.persist(snap);
    });
  }
}

export const appRepository: AppRepository = new IndexedDBAppRepository();
