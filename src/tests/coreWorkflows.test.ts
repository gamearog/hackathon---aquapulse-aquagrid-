import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { IndexedDBAppRepository } from '@/services/repositories/appRepository';
import { DEMO_PROFILES, SYNTHETIC_NETWORK_NODES, SYNTHETIC_NETWORK_PIPELINES, THESIS_TANKER_WORKED_EXAMPLE } from '@/data/demo/seedData';
import { runNetworkSimulation } from '@/domain/algorithms/digitalTwin';
import { computeTankerAllocation } from '@/domain/algorithms/tankerAllocation';
import { runDemandForecast } from '@/domain/algorithms/demandForecast';
import { calculateWaterBudget } from '@/domain/algorithms/waterBudget';
import { validateEvidenceFile, reportSubmissionSchema } from '@/domain/schemas';
import { copilotEngine, computeDraftHash } from '@/services/ai/copilotEngine';

const citizenA = DEMO_PROFILES.find((p) => p.id === 'demo-citizen-a')!;
const citizenB = DEMO_PROFILES.find((p) => p.id === 'demo-citizen-b')!;
const adminA = DEMO_PROFILES.find((p) => p.id === 'demo-admin-a')!;
const adminB = DEMO_PROFILES.find((p) => p.id === 'demo-admin-b')!;

describe('AquaPulse Mandatory Acceptance Tests (Thesis & Spec Section 41)', () => {
  let repo: IndexedDBAppRepository;

  beforeEach(async () => {
    repo = new IndexedDBAppRepository();
    await repo.resetDemoData();
  });

  it('1-4 & 6: Citizen A and Citizen B matching reports group into one incident with 2 distinct reporters; updating does not inflate count', async () => {
    const now = new Date().toISOString();
    const resA = await repo.submitReport({
      actor: citizenA,
      localityId: 'loc-vijay-nagar',
      zoneId: 'zone-vijay-nagar-a',
      category: 'water_shortage',
      observedAt: now,
      description: 'There has been no water in Vijay Nagar A taps since morning.',
      idempotencyKey: 'idem-citizen-a-1',
      source: 'copilot',
    });

    expect(resA.report.trackingId).toMatch(/^AQ-\d+$/);
    expect(resA.incident.distinctReporterIds).toEqual([citizenA.id]);
    expect((await repo.loadSnapshot()).tankerAllocations).toHaveLength(0);

    const resB = await repo.submitReport({
      actor: citizenB,
      localityId: 'loc-vijay-nagar',
      zoneId: 'zone-vijay-nagar-a',
      category: 'water_shortage',
      observedAt: now,
      description: 'Taps have been dry in Vijay Nagar A since 8 AM.',
      idempotencyKey: 'idem-citizen-b-1',
      source: 'manual',
    });

    expect(resB.groupedWithExisting).toBe(true);
    expect(resB.incident.id).toBe(resA.incident.id);
    expect(resB.incident.acceptedReportIds.length).toBe(2);
    expect(resB.incident.distinctReporterIds.length).toBe(2);
    await repo.confirmIncident(citizenB, resB.incident.id);
    const allocated = await repo.loadSnapshot();
    expect(allocated.tankerAllocations).toHaveLength(1);
    expect(allocated.tankerAllocations[0].emergency).toMatchObject({
      incidentId: resB.incident.id,
      tankerIds: ['DEMO-T01', 'DEMO-T02'],
      corroboratingAccounts: 2,
    });
    expect(allocated.tankerAllocations[0].totalWaterDeliveredLiters).toBe(10000);
    expect(allocated.notifications.some(n => n.targetEntityId === allocated.tankerAllocations[0].id)).toBe(true);

    // Updating report 3 times must not inflate unique reporters
    await repo.updateReport(citizenA, resA.report.id, { correctionNote: 'Update 1' });
    await repo.updateReport(citizenA, resA.report.id, { correctionNote: 'Update 2' });
    const updated = await repo.updateReport(citizenA, resA.report.id, { correctionNote: 'Update 3' });
    expect(updated.revisionCount).toBe(4);

    const snap = await repo.loadSnapshot();
    const inc = snap.incidents.find((i) => i.id === resA.incident.id)!;
    expect(inc.distinctReporterIds.length).toBe(2);
    expect(inc.acceptedReportIds.length).toBe(2);
  });

  it('5: Idempotency key prevents duplicate submission', async () => {
    const now = new Date().toISOString();
    const first = await repo.submitReport({
      actor: citizenA,
      localityId: 'loc-vijay-nagar',
      zoneId: 'zone-vijay-nagar-a',
      category: 'water_shortage',
      observedAt: now,
      description: 'No water since morning in block A.',
      idempotencyKey: 'idem-duplicate-check',
      source: 'manual',
    });
    const second = await repo.submitReport({
      actor: citizenA,
      localityId: 'loc-vijay-nagar',
      zoneId: 'zone-vijay-nagar-a',
      category: 'water_shortage',
      observedAt: now,
      description: 'No water since morning in block A.',
      idempotencyKey: 'idem-duplicate-check',
      source: 'manual',
    });

    expect(first.deduplicated).toBe(false);
    expect(second.deduplicated).toBe(true);
    expect(second.report.id).toBe(first.report.id);
  });

  it('7-8: Separate zones retain separate incidents and create a suspected-correlation related group with deduplicated accounts', async () => {
    const now = new Date().toISOString();
    const rA = await repo.submitReport({
      actor: citizenA,
      localityId: 'loc-vijay-nagar',
      zoneId: 'zone-vijay-nagar-a',
      category: 'supply_interruption',
      observedAt: now,
      description: 'Morning supply cut in Vijay Nagar A.',
      idempotencyKey: 'idem-zone-a',
      source: 'manual',
    });

    const rB = await repo.submitReport({
      actor: citizenB,
      localityId: 'loc-vijay-nagar',
      zoneId: 'zone-vijay-nagar-b',
      category: 'supply_interruption',
      observedAt: now,
      description: 'Morning supply cut in Vijay Nagar B.',
      idempotencyKey: 'idem-zone-b',
      source: 'manual',
    });

    // Same user (citizenA) also reports in zone B -> should NOT inflate distinct accounts across group
    await repo.submitReport({
      actor: citizenA,
      localityId: 'loc-vijay-nagar',
      zoneId: 'zone-vijay-nagar-b',
      category: 'supply_interruption',
      observedAt: now,
      description: 'Noticed same interruption near Vijay Nagar B main road.',
      idempotencyKey: 'idem-zone-b-citA',
      source: 'manual',
    });

    expect(rA.incident.id).not.toBe(rB.incident.id);

    const snap = await repo.loadSnapshot();
    const rel = snap.relatedGroups.find(
      (g) => g.incidentIds.includes(rA.incident.id) && g.incidentIds.includes(rB.incident.id)
    );
    expect(rel).toBeDefined();
    expect(rel?.correlationLabel).toContain('Suspected correlation');
    expect(rel?.distinctAccountCount).toBe(2);
  });

  it('9-12: Admin notification links to record; Admin A cannot review Admin B zone; review updates citizen status', async () => {
    const now = new Date().toISOString();
    const res = await repo.submitReport({
      actor: citizenA,
      localityId: 'loc-vijay-nagar',
      zoneId: 'zone-vijay-nagar-a',
      category: 'water_shortage',
      observedAt: now,
      description: 'No supply in Vijay Nagar A taps.',
      idempotencyKey: 'idem-admin-notif',
      source: 'manual',
    });

    let snap = await repo.loadSnapshot();
    const adminANotif = snap.notifications.find(
      (n) => n.recipientId === adminA.id && n.targetEntityId === res.report.id
    );
    expect(adminANotif).toBeDefined();
    expect(adminANotif?.targetRoute).toContain(res.report.id);

    // Admin B cannot review Vijay Nagar A (belongs to Admin A)
    await expect(
      repo.reviewTarget(adminB, {
        targetType: 'report',
        targetId: res.report.id,
        decision: 'verify',
        reason: 'Cross-zone attempt',
      })
    ).rejects.toThrow(/Scope boundary/i);

    // Admin A must provide a valid reason (>= 5 chars)
    await expect(
      repo.reviewTarget(adminA, {
        targetType: 'report',
        targetId: res.report.id,
        decision: 'verify',
        reason: 'ok',
      })
    ).rejects.toThrow();

    snap = await repo.reviewTarget(adminA, {
      targetType: 'report',
      targetId: res.report.id,
      decision: 'verify',
      reason: 'Corroborated with pressure gauge log in Vijay Nagar A.',
    });

    const reviewedReport = snap.reports.find((r) => r.id === res.report.id)!;
    expect(reviewedReport.status).toBe('verified');
    const citizenNotif = snap.notifications.find(
      (n) => n.recipientId === citizenA.id && n.targetEntityId === res.report.id
    );
    expect(citizenNotif).toBeDefined();
  });

  it('13 & 15: Copilot never submits without explicit approval; community confirmation is once per account', async () => {
    const snapBefore = await repo.loadSnapshot();
    const turn = await copilotEngine.processMessage({
      message: 'There has been no water in Vijay Nagar A since 8 AM.',
      user: citizenA,
      snapshot: snapBefore,
    });
    expect(turn.draft).toBeDefined();
    expect(turn.draft?.approved).toBe(false);

    // Confirming an incident twice only counts once
    const firstConfirm = await repo.confirmIncident(citizenA, 'INC-001');
    expect(firstConfirm.alreadyConfirmed).toBe(false);
    const secondConfirm = await repo.confirmIncident(citizenA, 'INC-001');
    expect(secondConfirm.alreadyConfirmed).toBe(true);
    const countA = secondConfirm.incident.confirmationUserIds.filter((id) => id === citizenA.id).length;
    expect(countA).toBe(1);

    // Hash check changes on edit
    const hash1 = computeDraftHash({
      localityId: 'loc-vijay-nagar',
      zoneId: 'zone-vijay-nagar-a',
      category: 'water_shortage',
      observedAt: '2026-12-08T08:00:00Z',
      description: 'Original',
    });
    const hash2 = computeDraftHash({
      localityId: 'loc-vijay-nagar',
      zoneId: 'zone-vijay-nagar-a',
      category: 'water_shortage',
      observedAt: '2026-12-08T08:00:00Z',
      description: 'Edited description',
    });
    expect(hash1).not.toBe(hash2);
  });

  it('19-20: Privacy guards block Aadhaar patterns and identity document uploads', () => {
    const aadhaarFileCheck = validateEvidenceFile({
      name: 'my_aadhaar_front.jpg',
      type: 'image/jpeg',
      size: 102400,
    });
    expect(aadhaarFileCheck.valid).toBe(false);

    const parsedText = reportSubmissionSchema.safeParse({
      localityId: 'loc-vijay-nagar',
      zoneId: 'zone-vijay-nagar-a',
      category: 'water_shortage',
      observedAt: new Date().toISOString(),
      description: 'My Aadhaar is 1234 5678 9012 and taps are dry.',
      idempotencyKey: 'idem-privacy-123',
    });
    expect(parsedText.success).toBe(false);
  });

  it('Algorithms: Digital twin, tanker worked example (40k/30k/20k with 10x5k), demand forecast, and water budget', () => {
    // Digital twin: fail Vijay Nagar Main P-05 and bypass P-04 -> Vijay Nagar A & B cut off
    const sim = runNetworkSimulation(
      SYNTHETIC_NETWORK_NODES,
      SYNTHETIC_NETWORK_PIPELINES,
      ['pipe-4', 'pipe-5'],
      1
    );
    const vnA = sim.disruptedZones.find((z) => z.zoneId === 'zone-vijay-nagar-a')!;
    expect(vnA.status).toBe('cut_off');
    expect(vnA.deliveredLiters).toBe(0);

    // Tanker worked example: max 50,000 L delivered, 40,000 L remaining unmet
    const alloc = computeTankerAllocation({
      ...THESIS_TANKER_WORKED_EXAMPLE,
      strategy: 'priority',
    });
    expect(alloc.totalWaterDeliveredLiters).toBe(50000);
    expect(alloc.totalRemainingDemandLiters).toBe(40000);
    expect(alloc.allocations.reduce((s, z) => s + z.tripsAllocated, 0)).toBe(10);

    // Forecast 70/15/15 chronological split and real MAE/RMSE
    const fc = runDemandForecast('zone-vijay-nagar-a', 140000);
    expect(fc.trainDays + fc.validationDays + fc.testDays).toBe(365);
    expect(fc.modelMae).toBeGreaterThan(0);
    expect(fc.baselineRmse).toBeGreaterThan(0);

    // Household budget
    const budget = calculateWaterBudget({
      householdSize: 4,
      litersPerPersonPerDay: 100,
      storedWaterLiters: 800,
      planningDays: 3,
    });
    expect(budget.dailyHouseholdDemandLiters).toBe(400);
    expect(budget.estimatedStoredDurationDays).toBe(2);
    expect(budget.surplusOrDeficitLiters).toBe(-400);
  });

  it('18: Demo reset restores isolated seed dataset', async () => {
    await repo.submitReport({
      actor: citizenA,
      localityId: 'loc-vijay-nagar',
      zoneId: 'zone-vijay-nagar-a',
      category: 'water_shortage',
      observedAt: new Date().toISOString(),
      description: 'Temporary report before reset.',
      idempotencyKey: 'idem-before-reset',
      source: 'manual',
    });
    const before = await repo.loadSnapshot();
    expect(before.reports.some((r) => r.idempotencyKey === 'idem-before-reset')).toBe(true);

    const after = await repo.resetDemoData(citizenA);
    expect(after.reports.some((r) => r.idempotencyKey === 'idem-before-reset')).toBe(false);
    expect(after.reports.length).toBe(6);
  });
});
