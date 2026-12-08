export type UserRole = 'guest' | 'citizen' | 'admin' | 'coordinator';

export type IssueCategory =
  | 'water_shortage'
  | 'low_pressure'
  | 'water_leakage'
  | 'suspected_contamination'
  | 'supply_interruption'
  | 'other_observation';

export type ReportStatus =
  | 'submitted'
  | 'corroborated'
  | 'under_review'
  | 'verified'
  | 'disputed'
  | 'resolved'
  | 'expired'
  | 'rejected';

export type IncidentStatus =
  | 'unverified'
  | 'under_review'
  | 'verified'
  | 'disputed'
  | 'resolved'
  | 'rejected';

export type ValidationStatus = 'reviewed' | 'pending_validation' | 'synthetic';

export type DataClassification = 'observed' | 'verified' | 'estimated' | 'synthetic';

export interface Profile {
  id: string;
  alias: string;
  role: UserRole;
  accountLabel: string;
  localityId: string;
  zoneId: string;
  assignedZoneIds: string[];
  emailVerified: boolean;
  consentLocalityAttestation: boolean;
  createdAt: string;
  isDemoAccount: boolean;
}

export interface Locality {
  id: string;
  name: string;
  postalCode: string;
  parentArea: string;
  coordinates?: { lat: number; lng: number } | null;
  source: string;
  lastValidatedAt: string;
  validationStatus: ValidationStatus;
  notes?: string;
}

export interface MicroZone {
  id: string;
  localityId: string;
  name: string;
  label: string;
  boundaryType: 'synthetic_grid' | 'synthetic_polygon';
  center?: { lat: number; lng: number } | null;
  polygon?: Array<[number, number]>;
  isSynthetic: true;
  createdAt: string;
}

export interface AdminAssignment {
  id: string;
  adminId: string;
  zoneId: string;
  role: 'locality_admin' | 'city_coordinator';
  activeFrom: string;
  activeUntil?: string;
  assignedBy: string;
}

export interface EvidenceRecord {
  id: string;
  reportId: string;
  uploaderId: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  sha256Hex: string;
  metadataStripped: boolean;
  blurWarning: boolean;
  previewDataUrl?: string;
  storagePath: string;
  classification: 'non_sensitive_water_evidence' | 'fictional_demo_resident_card';
  createdAt: string;
}

export interface WaterReport {
  id: string;
  trackingId: string;
  reporterId: string;
  reporterAlias: string;
  localityId: string;
  zoneId: string;
  category: IssueCategory;
  observedAt: string;
  description: string;
  landmark?: string;
  evidenceIds: string[];
  status: ReportStatus;
  incidentId: string;
  idempotencyKey: string;
  source: 'copilot' | 'manual' | 'community_conversion';
  revisionCount: number;
  correctionNote?: string;
  resolutionFeedback?: string;
  reviewReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Incident {
  id: string;
  localityId: string;
  zoneId: string;
  category: IssueCategory;
  title: string;
  summary: string;
  status: IncidentStatus;
  landmark?: string;
  reportIds: string[];
  acceptedReportIds: string[];
  distinctReporterIds: string[];
  confirmationUserIds: string[];
  firstObservedAt: string;
  lastObservedAt: string;
  groupingRationale: string;
  reviewReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IncidentConfirmation {
  id: string;
  incidentId: string;
  userId: string;
  createdAt: string;
}

export interface ReviewRecord {
  id: string;
  targetType: 'report' | 'incident' | 'evidence' | 'related_group';
  targetId: string;
  reviewerId: string;
  reviewerAlias: string;
  decision: 'accept' | 'reject' | 'verify' | 'dispute' | 'resolve' | 'merge' | 'split' | 'request_clarification';
  reason: string;
  createdAt: string;
}

export interface RelatedIncidentGroup {
  id: string;
  title: string;
  incidentIds: string[];
  zoneIds: string[];
  distinctAccountCount: number;
  status: 'candidate' | 'reviewed_correlated' | 'dismissed';
  rationale: string;
  correlationLabel: 'Suspected correlation — not confirmed shared cause';
  reviewedBy?: string;
  reviewReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RelatedGroupMember {
  groupId: string;
  incidentId: string;
  addedAt: string;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorAlias: string;
  localityId: string;
  zoneId: string;
  category: IssueCategory;
  observedAt: string;
  title: string;
  body: string;
  linkedIncidentId?: string;
  convertedReportId?: string;
  postType: 'observation' | 'restoration_update' | 'official_notice';
  helpfulUserIds: string[];
  followerUserIds: string[];
  flaggedByUserIds: string[];
  moderationStatus: 'visible' | 'flagged' | 'redacted' | 'removed';
  moderationReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityComment {
  id: string;
  postId: string;
  authorId: string;
  authorAlias: string;
  body: string;
  createdAt: string;
}

export interface CommunityReaction {
  id: string;
  postId: string;
  userId: string;
  type: 'helpful';
  createdAt: string;
}

export interface AppNotification {
  id: string;
  recipientId: string;
  eventType:
    | 'new_report'
    | 'new_evidence'
    | 'corroboration'
    | 'report_status_changed'
    | 'disputed_incident'
    | 'related_group_proposed'
    | 'admin_notice';
  title: string;
  message: string;
  targetRoute: string;
  targetEntityId: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorAlias: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadata?: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface AIActionDraft {
  id: string;
  ownerId: string;
  localityId: string;
  zoneId: string;
  category: IssueCategory;
  observedAt: string;
  description: string;
  landmark?: string;
  candidateIncidentId?: string;
  draftHash: string;
  idempotencyKey: string;
  approved: boolean;
  expiresAt: string;
  outcome?: 'pending' | 'submitted' | 'cancelled' | 'expired';
  submittedReportId?: string;
  createdAt: string;
}

export interface NetworkNode {
  id: string;
  name: string;
  type: 'source' | 'treatment' | 'storage' | 'junction' | 'demand';
  zoneId?: string;
  x: number;
  y: number;
  capacityLiters: number;
  reserveLiters?: number;
  demandLiters?: number;
  isSynthetic: true;
}

export interface NetworkPipeline {
  id: string;
  name: string;
  fromNodeId: string;
  toNodeId: string;
  capacityLiters: number;
  status: 'operational' | 'failed';
  isSynthetic: true;
}

export interface NetworkScenario {
  id: string;
  name: string;
  failedPipelineIds: string[];
  demandMultiplier: number;
  affectedNodeIds: string[];
  totalDemandLiters: number;
  reachableSupplyLiters: number;
  deficitLiters: number;
  createdAt: string;
}

export interface TankerUnit {
  id: string;
  label: string;
  capacityLiters: number;
  maxTripsPerCycle: number;
}

export interface TankerZoneDemand {
  zoneId: string;
  zoneName: string;
  demandLiters: number;
  priorityWeight: number;
}

export interface TankerAllocationResult {
  id: string;
  emergency?: { incidentId: string; zoneId: string; operatingDay: string; corroboratingAccounts: number; tankerIds: string[] };
  strategy: 'priority' | 'equitable';
  availableWaterLiters: number;
  tankerCount: number;
  tankerCapacityLiters: number;
  allowedTripsPerTanker: number;
  totalFleetCapacityLiters: number;
  effectiveDeliverableLiters: number;
  allocations: Array<{
    zoneId: string;
    zoneName: string;
    demandLiters: number;
    priorityWeight: number;
    tripsAllocated: number;
    waterDeliveredLiters: number;
    remainingDemandLiters: number;
  }>;
  totalWaterDeliveredLiters: number;
  totalRemainingDemandLiters: number;
  explanation: string;
  createdAt: string;
}

export interface WaterRecord {
  date: string;
  zoneId: string;
  demandLiters: number;
  supplyLiters: number;
  classification: DataClassification;
}

export interface ForecastModelRun {
  id: string;
  zoneId: string;
  modelName: string;
  baselineName: string;
  trainDays: number;
  validationDays: number;
  testDays: number;
  modelMae: number;
  modelRmse: number;
  baselineMae: number;
  baselineRmse: number;
  outperformsBaseline: boolean;
  points: Array<{
    date: string;
    split: 'train' | 'validation' | 'test' | 'forecast';
    actualLiters: number | null;
    predictedLiters: number;
    baselineLiters: number;
  }>;
  limitations: string;
  createdAt: string;
}

export interface DraftRecoveryState {
  ownerId: string;
  localityId: string;
  zoneId: string;
  category: IssueCategory;
  observedAt: string;
  description: string;
  landmark: string;
  updatedAt: string;
}

export interface OfflineQueuedReport {
  id: string;
  ownerId: string;
  localityId: string;
  zoneId: string;
  category: IssueCategory;
  observedAt: string;
  description: string;
  landmark?: string;
  idempotencyKey: string;
  approvedByUser: boolean;
  queuedAt: string;
}
