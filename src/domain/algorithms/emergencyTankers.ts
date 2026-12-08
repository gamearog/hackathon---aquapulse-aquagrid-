import { THESIS_TANKER_WORKED_EXAMPLE } from '@/data/demo/seedData';
import type { Incident, MicroZone, TankerAllocationResult } from '@/domain/entities';
import { computeTankerAllocation } from './tankerAllocation';

const fleet = THESIS_TANKER_WORKED_EXAMPLE;
const emergencyCategories = new Set(['water_shortage', 'supply_interruption']);
const inactiveStatuses = new Set(['resolved', 'disputed', 'rejected']);
const syntheticTankers = Array.from({ length: fleet.tankerCount }, (_, i) => 'DEMO-T' + String(i + 1).padStart(2, '0'));
const shiftLengthMs = 24 * 60 * 60 * 1000;
const indiaOffsetMs = 330 * 60 * 1000;

export function planEmergencyTankers(
  incident: Incident,
  zones: MicroZone[],
  previous: TankerAllocationResult[],
  now: number,
): TankerAllocationResult | null {
  if (!emergencyCategories.has(incident.category) || inactiveStatuses.has(incident.status)) return null;
  const observed = Date.parse(incident.lastObservedAt);
  if (!Number.isFinite(observed) || observed > now || now - observed > shiftLengthMs) return null;
  const corroboratingAccounts = new Set(incident.confirmationUserIds).size;
  if (corroboratingAccounts < 2) return null;
  const zone = zones.find(({ id }) => id === incident.zoneId);
  if (!zone) return null;

  const operatingDay = new Date(now + indiaOffsetMs).toISOString().slice(0, 10);
  const todays = previous.flatMap(plan => plan.emergency?.operatingDay === operatingDay ? [plan.emergency] : []);
  if (todays.some(plan => plan.zoneId === zone.id || plan.incidentId === incident.id)) return null;
  const reserved = new Set(todays.flatMap(plan => plan.tankerIds));
  const tankerIds = syntheticTankers.filter(id => !reserved.has(id)).slice(0, 2);
  if (!tankerIds.length) return null;

  const remainingWater = Math.max(0, fleet.availableWaterLiters - reserved.size * fleet.tankerCapacityLiters);
  const result = computeTankerAllocation({
    strategy: 'priority',
    tankerCount: tankerIds.length,
    availableWaterLiters: remainingWater,
    tankerCapacityLiters: fleet.tankerCapacityLiters,
    allowedTripsPerTanker: fleet.allowedTripsPerTanker,
    zones: [{
      zoneId: zone.id,
      zoneName: zone.name,
      demandLiters: 2 * fleet.tankerCapacityLiters,
      priorityWeight: 3,
    }],
  });
  const assignedTrips = result.allocations[0].tripsAllocated;
  if (!assignedTrips) return null;

  return {
    ...result,
    id: 'EMERGENCY-' + operatingDay + '-' + zone.id,
    createdAt: new Date(now).toISOString(),
    emergency: { incidentId: incident.id, zoneId: zone.id, operatingDay, corroboratingAccounts, tankerIds: tankerIds.slice(0, assignedTrips) },
  };
}

