import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Droplets,
  Info,
  Lightbulb,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import {
  calculateWaterBudget,
  type WaterBudgetInput,
} from '@/domain/algorithms/waterBudget';
import { waterBudgetInputSchema } from '@/domain/schemas';

const DEFAULT_INPUT: WaterBudgetInput = {
  householdSize: 4,
  litersPerPersonPerDay: 110,
  storedWaterLiters: 1000,
  planningDays: 3,
};

const TARGET_PRESETS = [
  { label: 'Emergency Conservation (55 L)', liters: 55 },
  { label: 'Moderate Target (90 L)', liters: 90 },
  { label: 'Standard Urban Target (135 L)', liters: 135 },
] as const;

export const WaterBudgetPage: React.FC = () => {
  const { theme } = useApp();
  const isDark = theme === 'dark';

  const [input, setInput] = useState<WaterBudgetInput>(DEFAULT_INPUT);

  const surfaceCard = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const subtleCard = isDark
    ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#E9E8E4] text-[#17181B]';
  const inputClass = isDark
    ? 'border-[#34363C] bg-[#111214] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';
  const accentText = isDark ? 'text-[#8984D8]' : 'text-[#514AA6]';

  const validation = useMemo(() => waterBudgetInputSchema.safeParse(input), [input]);

  const clampedInput: WaterBudgetInput = useMemo(
    () => ({
      householdSize: Number.isFinite(input.householdSize)
        ? Math.min(25, Math.max(1, Math.round(input.householdSize)))
        : 1,
      litersPerPersonPerDay: Number.isFinite(input.litersPerPersonPerDay)
        ? Math.min(500, Math.max(20, input.litersPerPersonPerDay))
        : 20,
      storedWaterLiters: Number.isFinite(input.storedWaterLiters)
        ? Math.min(100000, Math.max(0, input.storedWaterLiters))
        : 0,
      planningDays: Number.isFinite(input.planningDays)
        ? Math.min(60, Math.max(1, Math.round(input.planningDays)))
        : 1,
    }),
    [input]
  );

  const budget = useMemo(() => calculateWaterBudget(clampedInput), [clampedInput]);
  const isSurplus = budget.surplusOrDeficitLiters >= 0;

  return (
    <WorkspaceShell
      mode="citizen"
      title="Household Water Budget"
      subtitle="Interactive reserve duration and conservation calculator for your selected targets"
    >
      <div className="space-y-6">
        {/* Explicit Disclaimer Banner */}
        <div
          role="note"
          className={`flex items-start gap-3 rounded-2xl border p-4 text-xs ${surfaceCard}`}
        >
          <Info className={`h-4 w-4 shrink-0 mt-0.5 ${accentText}`} aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>User-Configured Planning Estimate:</strong> {budget.disclaimer} Selected
            liters-per-person targets are user-configured planning preferences, not a guaranteed
            safe health minimum.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Controls */}
          <section
            aria-label="Household Budget Parameters"
            className={`lg:col-span-5 rounded-2xl border p-6 space-y-5 ${surfaceCard}`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-editorial text-lg font-medium">Configure Household</h2>
              <button
                type="button"
                onClick={() => setInput(DEFAULT_INPUT)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ap-press ${
                  isDark ? 'border-[#34363C]' : 'border-[#D9D9D5]'
                }`}
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset
              </button>
            </div>

            {/* Household Size */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="wb-size" className="font-medium">
                  Household Size (residents)
                </label>
                <span className="font-tech font-semibold">{input.householdSize}</span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  id="wb-size-range"
                  type="range"
                  min={1}
                  max={25}
                  value={Math.min(25, Math.max(1, input.householdSize || 1))}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, householdSize: Number(e.target.value) }))
                  }
                  aria-label="Household size slider"
                  className="flex-1 accent-[#514AA6]"
                />
                <input
                  id="wb-size"
                  type="number"
                  min={1}
                  max={25}
                  value={input.householdSize}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, householdSize: Number(e.target.value) }))
                  }
                  className={`w-20 rounded-lg border px-2.5 py-1.5 text-xs font-tech ${inputClass}`}
                />
              </div>
            </div>

            {/* Target Liters Per Person */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="wb-lpcd" className="font-medium">
                  Selected Target (L / person / day)
                </label>
                <span className="font-tech font-semibold">{input.litersPerPersonPerDay} L</span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  id="wb-lpcd-range"
                  type="range"
                  min={20}
                  max={500}
                  step={5}
                  value={Math.min(500, Math.max(20, input.litersPerPersonPerDay || 20))}
                  onChange={(e) =>
                    setInput((p) => ({
                      ...p,
                      litersPerPersonPerDay: Number(e.target.value),
                    }))
                  }
                  aria-label="Liters per person per day slider"
                  className="flex-1 accent-[#514AA6]"
                />
                <input
                  id="wb-lpcd"
                  type="number"
                  min={20}
                  max={500}
                  value={input.litersPerPersonPerDay}
                  onChange={(e) =>
                    setInput((p) => ({
                      ...p,
                      litersPerPersonPerDay: Number(e.target.value),
                    }))
                  }
                  className={`w-20 rounded-lg border px-2.5 py-1.5 text-xs font-tech ${inputClass}`}
                />
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {TARGET_PRESETS.map((preset) => (
                  <button
                    key={preset.liters}
                    type="button"
                    onClick={() =>
                      setInput((p) => ({ ...p, litersPerPersonPerDay: preset.liters }))
                    }
                    className={`rounded-full border px-2.5 py-1 text-[11px] ap-press ${
                      input.litersPerPersonPerDay === preset.liters
                        ? 'border-[#514AA6] bg-[#514AA6] text-white'
                        : subtleCard
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Stored Water Reserve */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="wb-stored" className="font-medium">
                  Stored Water Reserve (Liters)
                </label>
                <span className="font-tech font-semibold">
                  {input.storedWaterLiters.toLocaleString()} L
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  id="wb-stored-range"
                  type="range"
                  min={0}
                  max={10000}
                  step={50}
                  value={Math.min(10000, Math.max(0, input.storedWaterLiters || 0))}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, storedWaterLiters: Number(e.target.value) }))
                  }
                  aria-label="Stored water reserve slider"
                  className="flex-1 accent-[#514AA6]"
                />
                <input
                  id="wb-stored"
                  type="number"
                  min={0}
                  max={100000}
                  value={input.storedWaterLiters}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, storedWaterLiters: Number(e.target.value) }))
                  }
                  className={`w-24 rounded-lg border px-2.5 py-1.5 text-xs font-tech ${inputClass}`}
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[500, 1000, 2000, 5000].map((liters) => (
                  <button
                    key={liters}
                    type="button"
                    onClick={() => setInput((p) => ({ ...p, storedWaterLiters: liters }))}
                    className={`rounded-lg border px-2.5 py-1 font-tech text-[11px] ap-press ${subtleCard}`}
                  >
                    {liters.toLocaleString()} L tank
                  </button>
                ))}
              </div>
            </div>

            {/* Planning Horizon */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="wb-days" className="font-medium">
                  Planning Horizon (days)
                </label>
                <span className="font-tech font-semibold">{input.planningDays} days</span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  id="wb-days-range"
                  type="range"
                  min={1}
                  max={60}
                  value={Math.min(60, Math.max(1, input.planningDays || 1))}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, planningDays: Number(e.target.value) }))
                  }
                  aria-label="Planning horizon days slider"
                  className="flex-1 accent-[#514AA6]"
                />
                <input
                  id="wb-days"
                  type="number"
                  min={1}
                  max={60}
                  value={input.planningDays}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, planningDays: Number(e.target.value) }))
                  }
                  className={`w-20 rounded-lg border px-2.5 py-1.5 text-xs font-tech ${inputClass}`}
                />
              </div>
            </div>

            {!validation.success && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#B83B3B]/60 bg-[#B83B3B]/10 p-3 text-xs text-[#B83B3B] dark:text-[#E06D6D]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  {validation.error.issues.map((issue) => (
                    <p key={issue.path.join('.')}>{issue.message}</p>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Animated Output Metrics & Conservation Guidance */}
          <div className="lg:col-span-7 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className={`rounded-2xl border p-5 ${surfaceCard}`}>
                <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
                  Estimated Daily Demand
                </p>
                <p className="mt-2 text-3xl font-semibold">
                  <AnimatedNumber value={budget.dailyHouseholdDemandLiters} />{' '}
                  <span className={`text-sm font-normal ${mutedText}`}>L / day</span>
                </p>
                <p className={`mt-1 text-xs ${mutedText}`}>
                  {clampedInput.householdSize} resident(s) × {clampedInput.litersPerPersonPerDay}{' '}
                  L/day selected target
                </p>
              </div>

              <div className={`rounded-2xl border p-5 ${surfaceCard}`}>
                <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
                  Stored Reserve Duration
                </p>
                <p className="mt-2 text-3xl font-semibold">
                  <AnimatedNumber
                    value={budget.estimatedStoredDurationDays}
                    formatter={(n) => n.toFixed(1)}
                  />{' '}
                  <span className={`text-sm font-normal ${mutedText}`}>days</span>
                </p>
                <p className={`mt-1 text-xs font-tech ${mutedText}`}>
                  Approx. <AnimatedNumber value={budget.estimatedStoredDurationHours} /> hours at
                  current draw
                </p>
              </div>

              <div className={`rounded-2xl border p-5 ${surfaceCard}`}>
                <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
                  {clampedInput.planningDays}-Day Planning Demand
                </p>
                <p className="mt-2 text-3xl font-semibold">
                  <AnimatedNumber value={budget.totalPlanningDemandLiters} />{' '}
                  <span className={`text-sm font-normal ${mutedText}`}>L</span>
                </p>
                <p className={`mt-1 text-xs ${mutedText}`}>
                  Total volume needed across {clampedInput.planningDays} day(s)
                </p>
              </div>

              <div
                className={`rounded-2xl border p-5 ${
                  isSurplus
                    ? 'border-[#2F7A5B]/60 bg-[#2F7A5B]/10'
                    : 'border-[#B83B3B]/60 bg-[#B83B3B]/10'
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className="font-tech text-[11px] uppercase tracking-wider">
                    {isSurplus ? 'Reserve Surplus' : 'Reserve Deficit'}
                  </p>
                  {isSurplus ? (
                    <CheckCircle2
                      className="h-4 w-4 text-[#2F7A5B] dark:text-[#55B68D]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Droplets
                      className="h-4 w-4 text-[#B83B3B] dark:text-[#E06D6D]"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <p className="mt-2 text-3xl font-semibold">
                  {isSurplus ? '+' : '−'}
                  <AnimatedNumber value={Math.abs(budget.surplusOrDeficitLiters)} />{' '}
                  <span className="text-sm font-normal">L</span>
                </p>
                <p className="mt-1 text-xs">
                  {isSurplus
                    ? 'Stored reserve covers your selected planning horizon.'
                    : 'Additional replenishment or target reduction needed for this horizon.'}
                </p>
              </div>
            </div>

            <section
              aria-label="Conservation Suggestions"
              className={`rounded-2xl border p-6 space-y-4 ${surfaceCard}`}
            >
              <div className="flex items-center gap-2">
                <Lightbulb className={`h-5 w-5 ${accentText}`} aria-hidden="true" />
                <h2 className="font-editorial text-lg font-medium">
                  Practical Conservation Suggestions
                </h2>
              </div>
              <ul className="space-y-2.5 text-sm">
                {budget.conservationSuggestions.map((tip) => (
                  <li
                    key={tip}
                    className={`rounded-xl border p-3.5 leading-relaxed text-xs ${subtleCard}`}
                  >
                    {tip}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
};
