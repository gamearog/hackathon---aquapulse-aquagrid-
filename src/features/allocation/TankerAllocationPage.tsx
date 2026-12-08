import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, Plus, RotateCcw, Save, Trash2, Truck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '@/app/AppContext';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { THESIS_TANKER_WORKED_EXAMPLE } from '@/data/demo/seedData';
import { computeTankerAllocation } from '@/domain/algorithms/tankerAllocation';
import type { TankerZoneDemand } from '@/domain/entities';
import { AdminAccessBoundary } from '../administration/AdminGovernancePages';

export const TankerAllocationPage: React.FC = () => {
  const { snapshot, saveTankerAllocation, pushToast, theme, assignedZoneIdsForUser } = useApp();
  const isDark = theme === 'dark';
  const emergencyPlans = useMemo(() => {
    const scope = new Set(assignedZoneIdsForUser);
    return (snapshot?.tankerAllocations ?? []).filter(plan => plan.emergency && scope.has(plan.emergency.zoneId));
  }, [snapshot, assignedZoneIdsForUser]);

  const [availableWaterLiters, setAvailableWaterLiters] = useState<number>(
    THESIS_TANKER_WORKED_EXAMPLE.availableWaterLiters
  );
  const [tankerCount, setTankerCount] = useState<number>(
    THESIS_TANKER_WORKED_EXAMPLE.tankerCount
  );
  const [tankerCapacityLiters, setTankerCapacityLiters] = useState<number>(
    THESIS_TANKER_WORKED_EXAMPLE.tankerCapacityLiters
  );
  const [allowedTripsPerTanker, setAllowedTripsPerTanker] = useState<number>(
    THESIS_TANKER_WORKED_EXAMPLE.allowedTripsPerTanker
  );
  const [strategy, setStrategy] = useState<'priority' | 'equitable'>('priority');
  const [zones, setZones] = useState<TankerZoneDemand[]>(() =>
    THESIS_TANKER_WORKED_EXAMPLE.zones.map((z) => ({ ...z }))
  );
  const [saving, setSaving] = useState(false);

  const cardClass = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const priorityResult = useMemo(
    () =>
      computeTankerAllocation({
        strategy: 'priority',
        availableWaterLiters,
        tankerCount,
        tankerCapacityLiters,
        allowedTripsPerTanker,
        zones,
      }),
    [availableWaterLiters, tankerCount, tankerCapacityLiters, allowedTripsPerTanker, zones]
  );

  const equitableResult = useMemo(
    () =>
      computeTankerAllocation({
        strategy: 'equitable',
        availableWaterLiters,
        tankerCount,
        tankerCapacityLiters,
        allowedTripsPerTanker,
        zones,
      }),
    [availableWaterLiters, tankerCount, tankerCapacityLiters, allowedTripsPerTanker, zones]
  );

  const activeResult = strategy === 'priority' ? priorityResult : equitableResult;

  const comparisonData = useMemo(() => {
    return zones.map((z, idx) => {
      const pAlloc = priorityResult.allocations[idx];
      const eAlloc = equitableResult.allocations[idx];
      return {
        zone: z.zoneName,
        Demand: z.demandLiters,
        PriorityDelivered: pAlloc?.waterDeliveredLiters ?? 0,
        EquitableDelivered: eAlloc?.waterDeliveredLiters ?? 0,
      };
    });
  }, [zones, priorityResult, equitableResult]);

  const loadWorkedExample = () => {
    setAvailableWaterLiters(THESIS_TANKER_WORKED_EXAMPLE.availableWaterLiters);
    setTankerCount(THESIS_TANKER_WORKED_EXAMPLE.tankerCount);
    setTankerCapacityLiters(THESIS_TANKER_WORKED_EXAMPLE.tankerCapacityLiters);
    setAllowedTripsPerTanker(THESIS_TANKER_WORKED_EXAMPLE.allowedTripsPerTanker);
    setZones(THESIS_TANKER_WORKED_EXAMPLE.zones.map((z) => ({ ...z })));
    pushToast({
      title: 'Thesis worked example loaded',
      description: '40k / 30k / 20k L demand with 10 × 5,000 L tankers (50,000 L max cycle).',
      variant: 'default',
    });
  };

  const handleZoneChange = (
    idx: number,
    patch: Partial<TankerZoneDemand>
  ) => {
    setZones((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleAddZone = () => {
    const candidate = (snapshot?.microZones ?? []).find(
      (mz) => !zones.some((z) => z.zoneId === mz.id)
    );
    const id = candidate?.id ?? `zone-custom-${zones.length + 1}`;
    const name = candidate?.name ?? `Custom Zone ${zones.length + 1}`;
    setZones((prev) => [
      ...prev,
      {
        zoneId: id,
        zoneName: name,
        demandLiters: 20000,
        priorityWeight: 1,
      },
    ]);
  };

  const handleSavePlan = async () => {
    setSaving(true);
    try {
      await saveTankerAllocation(activeResult);
      pushToast({
        title: `Saved ${strategy} tanker allocation plan`,
        description: `${activeResult.totalWaterDeliveredLiters.toLocaleString()} L scheduled across ${activeResult.allocations.length} zones.`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Unable to save allocation plan',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminAccessBoundary
      title="Tanker Allocation Engine"
      subtitle="Deterministic whole-trip dispatch planner comparing Priority vs Equitable strategies"
    >
      <div className="space-y-6">
        <section aria-labelledby="emergency-allocation-title" className="community-intro">
          <div>
            <div className="flex items-center gap-3">
              <Truck className="text-[var(--workspace-accent)]" aria-hidden="true" />
              <h2 id="emergency-allocation-title" className="community-display">Emergency allocation</h2>
            </div>
            <p className="text-[var(--surface-ink-muted)]">
              Two accounts confirming a recent shortage or supply interruption trigger an automatic demo reservation.
              The system assigns up to two available tankers per zone per operating day.
            </p>
          </div>
          {emergencyPlans.length === 0
            ? <p className="text-[var(--surface-ink-muted)]">No automatic reservations in your zones yet.</p>
            : <ul className="grid w-full gap-2">
                {emergencyPlans.slice(0, 10).map(plan => (
                  <li key={plan.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-4 py-3 text-sm">
                    <span><strong>{plan.allocations[0].zoneName}</strong> · {plan.emergency?.tankerIds.join(', ')}</span>
                    <span className="text-[var(--surface-ink-muted)]">{plan.totalWaterDeliveredLiters.toLocaleString('en-IN')} L planned · {plan.emergency?.operatingDay}</span>
                  </li>
                ))}
              </ul>}
        </section>

        {/* Planning Simulation Notice */}
        <div
          role="note"
          className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
            isDark
              ? 'border-[#8984D8]/40 bg-[#8984D8]/10 text-[#F4F3EF]'
              : 'border-[#514AA6]/40 bg-[#514AA6]/10 text-[#17181B]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <Info
              className="h-5 w-5 shrink-0 mt-0.5 text-[#514AA6] dark:text-[#8984D8]"
              aria-hidden="true"
            />
            <p className="text-xs sm:text-sm">
              <strong>Planning simulation only — not live tanker dispatch.</strong> Whole-trip
              allocation respects source water availability, tanker count, capacity, and cycle limits.
            </p>
          </div>
          <button
            type="button"
            onClick={loadWorkedExample}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#514AA6] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#433C91] dark:bg-[#8984D8] dark:text-[#111214] ap-press"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Load Thesis Worked Example (40k / 30k / 20k L · 10×5,000 L tankers)
          </button>
        </div>

        {/* Summary KPI Strip */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className={`rounded-2xl border p-5 ${cardClass}`}>
            <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
              Fleet Capacity Ceiling
            </p>
            <p className="mt-2 text-2xl font-semibold">
              <AnimatedNumber
                value={activeResult.totalFleetCapacityLiters}
                formatter={(n) => `${Math.round(n).toLocaleString()} L`}
              />
            </p>
            <p className={`mt-1 text-xs ${mutedText}`}>
              {tankerCount} tankers × {tankerCapacityLiters.toLocaleString()} L × {allowedTripsPerTanker} trip(s)
            </p>
          </div>
          <div className={`rounded-2xl border p-5 ${cardClass}`}>
            <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
              Effective Deliverable
            </p>
            <p className="mt-2 text-2xl font-semibold">
              <AnimatedNumber
                value={activeResult.effectiveDeliverableLiters}
                formatter={(n) => `${Math.round(n).toLocaleString()} L`}
              />
            </p>
            <p className={`mt-1 text-xs ${mutedText}`}>
              Bounded by min(source water, fleet ceiling)
            </p>
          </div>
          <div className={`rounded-2xl border p-5 ${cardClass}`}>
            <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
              Delivered ({strategy})
            </p>
            <p className="mt-2 text-2xl font-semibold text-[#1E724A] dark:text-[#34B37B]">
              <AnimatedNumber
                value={activeResult.totalWaterDeliveredLiters}
                formatter={(n) => `${Math.round(n).toLocaleString()} L`}
              />
            </p>
            <p className={`mt-1 text-xs ${mutedText}`}>
              Whole-trip allocations active
            </p>
          </div>
          <div className={`rounded-2xl border p-5 ${cardClass}`}>
            <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
              Remaining Unmet Demand
            </p>
            <p
              className={`mt-2 text-2xl font-semibold ${
                activeResult.totalRemainingDemandLiters > 0
                  ? 'text-[#B83B3B] dark:text-[#DC5858]'
                  : ''
              }`}
            >
              <AnimatedNumber
                value={activeResult.totalRemainingDemandLiters}
                formatter={(n) => `${Math.round(n).toLocaleString()} L`}
              />
            </p>
            <p className={`mt-1 text-xs ${mutedText}`}>
              Across {zones.length} zone(s)
            </p>
          </div>
        </section>

        {/* Main Configuration + Comparison Grid */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left: Editable Parameters & Zones */}
          <section className={`rounded-2xl border p-6 xl:col-span-5 space-y-5 ${cardClass}`}>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-inherit">
              <div className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-[#514AA6] dark:text-[#8984D8]" aria-hidden="true" />
                <h2 className="font-editorial text-lg font-medium">Fleet & Demand Inputs</h2>
              </div>
              <div className="inline-flex rounded-lg border border-inherit p-0.5" role="group" aria-label="Allocation strategy">
                {(['priority', 'equitable'] as const).map((strat) => (
                  <button
                    key={strat}
                    type="button"
                    onClick={() => setStrategy(strat)}
                    aria-pressed={strategy === strat}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize ap-press ${
                      strategy === strat
                        ? 'bg-[#514AA6] text-white dark:bg-[#8984D8] dark:text-[#111214]'
                        : mutedText
                    }`}
                  >
                    {strat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="alloc-source-water" className="block text-xs font-medium mb-1">
                  Source Water (L)
                </label>
                <input
                  id="alloc-source-water"
                  type="number"
                  min={0}
                  step={5000}
                  value={availableWaterLiters}
                  onChange={(e) => setAvailableWaterLiters(Math.max(0, Number(e.target.value)))}
                  className={`w-full rounded-lg border px-3 py-1.5 font-tech text-sm tabular-nums ${
                    isDark
                      ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                      : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                  }`}
                />
              </div>
              <div>
                <label htmlFor="alloc-tanker-count" className="block text-xs font-medium mb-1">
                  Tanker Count
                </label>
                <input
                  id="alloc-tanker-count"
                  type="number"
                  min={0}
                  max={100}
                  value={tankerCount}
                  onChange={(e) => setTankerCount(Math.max(0, Number(e.target.value)))}
                  className={`w-full rounded-lg border px-3 py-1.5 font-tech text-sm tabular-nums ${
                    isDark
                      ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                      : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                  }`}
                />
              </div>
              <div>
                <label htmlFor="alloc-tanker-cap" className="block text-xs font-medium mb-1">
                  Capacity / Tanker (L)
                </label>
                <input
                  id="alloc-tanker-cap"
                  type="number"
                  min={1000}
                  step={500}
                  value={tankerCapacityLiters}
                  onChange={(e) =>
                    setTankerCapacityLiters(Math.max(500, Number(e.target.value)))
                  }
                  className={`w-full rounded-lg border px-3 py-1.5 font-tech text-sm tabular-nums ${
                    isDark
                      ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                      : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                  }`}
                />
              </div>
              <div>
                <label htmlFor="alloc-max-trips" className="block text-xs font-medium mb-1">
                  Max Trips / Tanker
                </label>
                <input
                  id="alloc-max-trips"
                  type="number"
                  min={0}
                  max={10}
                  value={allowedTripsPerTanker}
                  onChange={(e) =>
                    setAllowedTripsPerTanker(Math.max(0, Number(e.target.value)))
                  }
                  className={`w-full rounded-lg border px-3 py-1.5 font-tech text-sm tabular-nums ${
                    isDark
                      ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                      : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                  }`}
                />
              </div>
            </div>

            {/* Zone Demands */}
            <div className="space-y-2.5 pt-2 border-t border-inherit">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold">Zone Demands & Priority Weights</p>
                <button
                  type="button"
                  onClick={handleAddZone}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#514AA6] dark:text-[#8984D8] hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Zone
                </button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {zones.map((z, idx) => (
                  <div
                    key={`${z.zoneId}-${idx}`}
                    className={`rounded-xl border p-2.5 grid grid-cols-12 gap-2 items-center ${
                      isDark ? 'border-[#34363C] bg-[#28292E]/50' : 'border-[#D9D9D5] bg-[#F4F3EF]/70'
                    }`}
                  >
                    <div className="col-span-5">
                      <label className="sr-only" htmlFor={`z-name-${idx}`}>
                        Zone name
                      </label>
                      <input
                        id={`z-name-${idx}`}
                        type="text"
                        value={z.zoneName}
                        onChange={(e) =>
                          handleZoneChange(idx, { zoneName: e.target.value })
                        }
                        className="w-full bg-transparent text-xs font-medium focus:outline-none"
                      />
                    </div>
                    <div className="col-span-4">
                      <label className="sr-only" htmlFor={`z-demand-${idx}`}>
                        Demand in liters
                      </label>
                      <input
                        id={`z-demand-${idx}`}
                        type="number"
                        min={0}
                        step={5000}
                        value={z.demandLiters}
                        onChange={(e) =>
                          handleZoneChange(idx, {
                            demandLiters: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className={`w-full rounded border px-2 py-1 font-tech text-xs tabular-nums ${
                          isDark ? 'border-[#34363C] bg-[#1B1C20]' : 'border-[#D9D9D5] bg-[#FFFFFF]'
                        }`}
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="sr-only" htmlFor={`z-weight-${idx}`}>
                        Priority weight
                      </label>
                      <input
                        id={`z-weight-${idx}`}
                        type="number"
                        min={1}
                        max={10}
                        value={z.priorityWeight}
                        onChange={(e) =>
                          handleZoneChange(idx, {
                            priorityWeight: Math.max(1, Number(e.target.value)),
                          })
                        }
                        title="Priority weight (1-10)"
                        className={`w-full rounded border px-2 py-1 font-tech text-xs tabular-nums ${
                          isDark ? 'border-[#34363C] bg-[#1B1C20]' : 'border-[#D9D9D5] bg-[#FFFFFF]'
                        }`}
                      />
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <button
                        type="button"
                        disabled={zones.length <= 1}
                        onClick={() =>
                          setZones((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove ${z.zoneName}`}
                        className={`p-1 rounded hover:text-[#B83B3B] disabled:opacity-30 ${mutedText}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              <Link
                to="/admin/resources"
                className="text-xs font-medium text-[#514AA6] dark:text-[#8984D8] hover:underline"
              >
                Saved Fleet Plans →
              </Link>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSavePlan()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#514AA6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#433C91] disabled:opacity-40 dark:bg-[#8984D8] dark:text-[#111214] ap-press"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                {saving ? 'Saving...' : 'Save Plan'}
              </button>
            </div>
          </section>

          {/* Right: Side-by-Side Comparison + Whole-Trip Allocation Table */}
          <section className={`rounded-2xl border p-6 xl:col-span-7 space-y-6 ${cardClass}`}>
            <div>
              <h2 className="font-editorial text-lg font-medium">
                Priority vs Equitable Strategy Comparison
              </h2>
              <p className={`text-xs ${mutedText}`}>
                Comparing priority-weighted dispatch against round-robin proportional coverage under identical fleet constraints.
              </p>
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#34363C' : '#D9D9D5'} />
                  <XAxis
                    dataKey="zone"
                    tick={{ fontSize: 11, fill: isDark ? '#AEAFB5' : '#62646C' }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: isDark ? '#AEAFB5' : '#62646C' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#1B1C20' : '#FFFFFF',
                      borderColor: isDark ? '#34363C' : '#D9D9D5',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Demand" name="Demand (L)" fill="#7D808A" radius={[4, 4, 0, 0]} />
                  <Bar
                    dataKey="PriorityDelivered"
                    name="Priority Strategy (L)"
                    fill={isDark ? '#8984D8' : '#514AA6'}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="EquitableDelivered"
                    name="Equitable Baseline (L)"
                    fill="#228B5A"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Active Strategy Whole-Trip Table */}
            <div>
              <h3 className="font-editorial text-base font-medium mb-2">
                Active Plan Breakdown ({strategy === 'priority' ? 'Priority' : 'Equitable'})
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className={`border-b border-inherit font-tech uppercase tracking-wider ${mutedText}`}>
                      <th scope="col" className="py-2 pr-3">Zone</th>
                      <th scope="col" className="py-2 pr-3">Demand (L)</th>
                      <th scope="col" className="py-2 pr-3">Weight</th>
                      <th scope="col" className="py-2 pr-3">Trips</th>
                      <th scope="col" className="py-2 pr-3">Delivered (L)</th>
                      <th scope="col" className="py-2 pr-3">Unmet (L)</th>
                      <th scope="col" className="py-2">Equitable Trips</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-inherit font-tech tabular-nums">
                    {activeResult.allocations.map((row, idx) => {
                      const altRow =
                        strategy === 'priority'
                          ? equitableResult.allocations[idx]
                          : priorityResult.allocations[idx];
                      return (
                        <tr key={`${row.zoneId}-${idx}`}>
                          <td className="py-2.5 pr-3 font-ui font-medium">{row.zoneName}</td>
                          <td className="py-2.5 pr-3">{row.demandLiters.toLocaleString()}</td>
                          <td className="py-2.5 pr-3">{row.priorityWeight}</td>
                          <td className="py-2.5 pr-3 font-semibold text-[#514AA6] dark:text-[#8984D8]">
                            {row.tripsAllocated}
                          </td>
                          <td className="py-2.5 pr-3">{row.waterDeliveredLiters.toLocaleString()}</td>
                          <td
                            className={`py-2.5 pr-3 ${
                              row.remainingDemandLiters > 0 ? 'text-[#B83B3B] dark:text-[#DC5858]' : ''
                            }`}
                          >
                            {row.remainingDemandLiters.toLocaleString()}
                          </td>
                          <td className={`py-2.5 ${mutedText}`}>
                            {altRow ? `${altRow.tripsAllocated} (${altRow.waterDeliveredLiters.toLocaleString()} L)` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p
                className={`mt-3 rounded-xl border p-3 text-xs leading-relaxed ${
                  isDark ? 'border-[#34363C] bg-[#28292E]/50 text-[#AEAFB5]' : 'border-[#D9D9D5] bg-[#F4F3EF]/80 text-[#62646C]'
                }`}
              >
                <strong className={isDark ? 'text-[#F4F3EF]' : 'text-[#17181B]'}>
                  Calculation explanation:
                </strong>{' '}
                {activeResult.explanation}
              </p>
            </div>
          </section>
        </div>
      </div>
    </AdminAccessBoundary>
  );
};
