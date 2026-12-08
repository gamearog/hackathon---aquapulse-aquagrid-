export interface WaterBudgetInput {
  householdSize: number;
  litersPerPersonPerDay: number;
  storedWaterLiters: number;
  planningDays: number;
}

export interface WaterBudgetResult {
  dailyHouseholdDemandLiters: number;
  totalPlanningDemandLiters: number;
  estimatedStoredDurationDays: number;
  estimatedStoredDurationHours: number;
  surplusOrDeficitLiters: number;
  conservationSuggestions: string[];
  disclaimer: string;
}

export function calculateWaterBudget(input: WaterBudgetInput): WaterBudgetResult {
  const size = Math.max(1, Math.round(input.householdSize));
  const perPerson = Math.max(20, Math.round(input.litersPerPersonPerDay));
  const stored = Math.max(0, Math.round(input.storedWaterLiters));
  const days = Math.max(1, Math.round(input.planningDays));

  const dailyHouseholdDemandLiters = size * perPerson;
  const totalPlanningDemandLiters = dailyHouseholdDemandLiters * days;
  const estimatedStoredDurationDays =
    dailyHouseholdDemandLiters > 0
      ? Number((stored / dailyHouseholdDemandLiters).toFixed(2))
      : 0;
  const estimatedStoredDurationHours = Math.round(estimatedStoredDurationDays * 24);
  const surplusOrDeficitLiters = stored - totalPlanningDemandLiters;

  const conservationSuggestions: string[] = [
    'Keep drinking and cooking water stored in clean, covered food-grade containers separately from utility water.',
    'Reuse clean rinse water from vegetables or laundry for floor cleaning or plants when safe.',
    'Check toilet cisterns and tap washers for silent slow leaks, which can waste 30–80 L per day.',
  ];

  if (perPerson > 135) {
    conservationSuggestions.unshift(
      'Your selected per-person target exceeds 135 L/day; switching to bucket-measured bathing and low-flow aerators typically reduces household draw by 20–30%.'
    );
  }

  return {
    dailyHouseholdDemandLiters,
    totalPlanningDemandLiters,
    estimatedStoredDurationDays,
    estimatedStoredDurationHours,
    surplusOrDeficitLiters,
    conservationSuggestions,
    disclaimer:
      'Estimates reflect your user-selected consumption target and stored reserve only. They do not represent a guaranteed safe health minimum or municipal supply schedule.',
  };
}
