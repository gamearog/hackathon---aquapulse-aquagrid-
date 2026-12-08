import type { TankerAllocationResult, TankerZoneDemand } from '@/domain/entities';

export interface TankerAllocationInput {
  strategy: 'priority' | 'equitable';
  availableWaterLiters: number;
  tankerCount: number;
  tankerCapacityLiters: number;
  allowedTripsPerTanker: number;
  zones: TankerZoneDemand[];
}

/**
 * Deterministic whole-trip tanker allocation engine.
 * Respects source water availability, tanker count, tanker capacity, and max trips.
 * Supports thesis worked example: 40,000 / 30,000 / 20,000 L with 10 x 5,000 L tankers (1 trip) = 50,000 L max.
 */
export function computeTankerAllocation(input: TankerAllocationInput): TankerAllocationResult {
  const safeAvailable = Math.max(0, Math.floor(input.availableWaterLiters));
  const safeTankers = Math.max(0, Math.floor(input.tankerCount));
  const safeCapacity = Math.max(1, Math.floor(input.tankerCapacityLiters));
  const safeTripsPerTanker = Math.max(0, Math.floor(input.allowedTripsPerTanker));

  const totalFleetTrips = safeTankers * safeTripsPerTanker;
  const totalFleetCapacityLiters = totalFleetTrips * safeCapacity;
  const maxWaterTrips = Math.floor(safeAvailable / safeCapacity);
  const usableTrips = Math.min(totalFleetTrips, maxWaterTrips);
  const effectiveDeliverableLiters = Math.min(safeAvailable, totalFleetCapacityLiters);

  const state = input.zones.map((z) => ({
    zoneId: z.zoneId,
    zoneName: z.zoneName,
    demandLiters: Math.max(0, Math.round(z.demandLiters)),
    priorityWeight: Math.max(1, Number(z.priorityWeight) || 1),
    tripsAllocated: 0,
    waterDeliveredLiters: 0,
    remainingDemandLiters: Math.max(0, Math.round(z.demandLiters)),
  }));

  let remainingTrips = usableTrips;

  if (input.strategy === 'equitable') {
    // Round-robin fair allocation while zones still have unmet demand >= 1 trip or highest unmet fraction
    let progress = true;
    while (remainingTrips > 0 && progress) {
      progress = false;
      // Sort by lowest delivered ratio first so every zone receives equitable coverage
      const eligible = state
        .filter((z) => z.remainingDemandLiters > 0)
        .sort((a, b) => {
          const ratioA = a.demandLiters > 0 ? a.waterDeliveredLiters / a.demandLiters : 1;
          const ratioB = b.demandLiters > 0 ? b.waterDeliveredLiters / b.demandLiters : 1;
          if (ratioA !== ratioB) return ratioA - ratioB;
          return b.remainingDemandLiters - a.remainingDemandLiters;
        });

      if (eligible.length === 0) break;

      const target = eligible[0];
      const deliver = Math.min(safeCapacity, target.remainingDemandLiters);
      if (deliver > 0) {
        target.tripsAllocated += 1;
        target.waterDeliveredLiters += deliver;
        target.remainingDemandLiters = Math.max(0, target.demandLiters - target.waterDeliveredLiters);
        remainingTrips -= 1;
        progress = true;
      }
    }
  } else {
    // Priority-weighted allocation: allocate each whole trip to zone with highest (priorityWeight * unmetRatio)
    while (remainingTrips > 0) {
      const eligible = state
        .filter((z) => z.remainingDemandLiters > 0)
        .sort((a, b) => {
          const scoreA =
            a.priorityWeight * (a.demandLiters > 0 ? a.remainingDemandLiters / a.demandLiters : 0);
          const scoreB =
            b.priorityWeight * (b.demandLiters > 0 ? b.remainingDemandLiters / b.demandLiters : 0);
          if (scoreB !== scoreA) return scoreB - scoreA;
          return b.remainingDemandLiters - a.remainingDemandLiters;
        });

      if (eligible.length === 0) break;
      const target = eligible[0];
      const deliver = Math.min(safeCapacity, target.remainingDemandLiters);
      target.tripsAllocated += 1;
      target.waterDeliveredLiters += deliver;
      target.remainingDemandLiters = Math.max(0, target.demandLiters - target.waterDeliveredLiters);
      remainingTrips -= 1;
    }
  }

  const totalWaterDeliveredLiters = state.reduce((sum, z) => sum + z.waterDeliveredLiters, 0);
  const totalRemainingDemandLiters = state.reduce((sum, z) => sum + z.remainingDemandLiters, 0);
  const tripsUsed = state.reduce((sum, z) => sum + z.tripsAllocated, 0);

  const explanation =
    `${tripsUsed} of ${usableTrips} usable tanker trips (${safeCapacity.toLocaleString()} L/trip) allocated under the ${input.strategy} strategy. ` +
    `Delivered ${totalWaterDeliveredLiters.toLocaleString()} L out of ${effectiveDeliverableLiters.toLocaleString()} L max fleet/source ceiling; ` +
    `${totalRemainingDemandLiters.toLocaleString()} L demand remains unmet. Planning simulation only — not live municipal dispatch.`;

  return {
    id: `ALLOC-${Date.now()}`,
    strategy: input.strategy,
    availableWaterLiters: safeAvailable,
    tankerCount: safeTankers,
    tankerCapacityLiters: safeCapacity,
    allowedTripsPerTanker: safeTripsPerTanker,
    totalFleetCapacityLiters,
    effectiveDeliverableLiters,
    allocations: state,
    totalWaterDeliveredLiters,
    totalRemainingDemandLiters,
    explanation,
    createdAt: new Date().toISOString(),
  };
}
