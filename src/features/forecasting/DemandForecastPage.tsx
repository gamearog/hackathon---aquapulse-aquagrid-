import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Save,
  Table as TableIcon,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '@/app/AppContext';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { runDemandForecast } from '@/domain/algorithms/demandForecast';
import { AdminAccessBoundary } from '../administration/AdminGovernancePages';

type SplitView = 'recent' | 'val_test' | 'all';

export const DemandForecastPage: React.FC = () => {
  const {
    user,
    snapshot,
    assignedZoneIdsForUser,
    saveForecastRun,
    pushToast,
    theme,
  } = useApp();
  const isDark = theme === 'dark';

  const allowedZoneSet = useMemo(
    () => new Set(assignedZoneIdsForUser),
    [assignedZoneIdsForUser]
  );

  const availableZones = useMemo(() => {
    if (!snapshot || !user) return [];
    if (user.role === 'coordinator') return snapshot.microZones;
    return snapshot.microZones.filter((z) => allowedZoneSet.has(z.id));
  }, [snapshot, user, allowedZoneSet]);

  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [baseDemand, setBaseDemand] = useState<number>(140000);
  const [splitView, setSplitView] = useState<SplitView>('recent');
  const [showTable, setShowTable] = useState(false);
  const [saving, setSaving] = useState(false);

  const effectiveZoneId =
    (selectedZoneId && availableZones.some((z) => z.id === selectedZoneId)
      ? selectedZoneId
      : availableZones[0]?.id) ?? 'zone-vijay-nagar-a';

  const effectiveZoneName =
    availableZones.find((z) => z.id === effectiveZoneId)?.name ?? effectiveZoneId;

  const forecastRun = useMemo(
    () => runDemandForecast(effectiveZoneId, baseDemand),
    [effectiveZoneId, baseDemand]
  );

  const visiblePoints = useMemo(() => {
    if (splitView === 'recent') {
      return forecastRun.points.filter(
        (p) => p.split === 'test' || p.split === 'forecast'
      );
    }
    if (splitView === 'val_test') {
      return forecastRun.points.filter((p) => p.split !== 'train');
    }
    return forecastRun.points;
  }, [forecastRun, splitView]);

  const cardClass = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const handleSaveRun = async () => {
    setSaving(true);
    try {
      await saveForecastRun(forecastRun);
      pushToast({
        title: 'Forecast evaluation run saved',
        description: `Stored ${effectiveZoneName} Ridge vs 7-day MA benchmark locally.`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Unable to save forecast run',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminAccessBoundary
      title="Synthetic Demand Forecasting"
      subtitle="Chronological 70/15/15 train/validation/test evaluation comparing Seasonal Ridge vs 7-Day Moving Average"
    >
      <div className="space-y-6">
        {/* Synthetic Evaluation Only Banner */}
        <div
          role="note"
          className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
            isDark
              ? 'border-[#8984D8]/40 bg-[#8984D8]/10 text-[#F4F3EF]'
              : 'border-[#514AA6]/40 bg-[#514AA6]/10 text-[#17181B]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="h-5 w-5 shrink-0 mt-0.5 text-[#514AA6] dark:text-[#8984D8]"
              aria-hidden="true"
            />
            <p className="text-xs sm:text-sm leading-relaxed">
              <strong>Synthetic Data Evaluation Only:</strong> {forecastRun.limitations}
            </p>
          </div>
          <span className="rounded-full border border-[#514AA6]/40 px-2.5 py-0.5 font-tech text-[10px] uppercase text-[#514AA6] dark:border-[#8984D8]/40 dark:text-[#8984D8]">
            Synthetic Benchmark
          </span>
        </div>

        {/* Controls Bar */}
        <section
          className={`rounded-2xl border p-5 grid gap-5 md:grid-cols-12 items-end ${cardClass}`}
        >
          <div className="md:col-span-4">
            <label htmlFor="fc-zone" className="block text-xs font-medium mb-1.5">
              Micro-Zone (Seeded 365-Day Series)
            </label>
            <select
              id="fc-zone"
              value={effectiveZoneId}
              onChange={(e) => setSelectedZoneId(e.target.value)}
              className={`w-full rounded-lg border px-3 py-2 text-sm ${
                isDark
                  ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                  : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
              }`}
            >
              {availableZones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="fc-base-demand" className="font-medium">
                Synthetic Base Daily Demand
              </label>
              <span className="font-tech font-semibold tabular-nums text-[#514AA6] dark:text-[#8984D8]">
                {baseDemand.toLocaleString()} L/day
              </span>
            </div>
            <input
              id="fc-base-demand"
              type="range"
              min={60000}
              max={260000}
              step={5000}
              value={baseDemand}
              onChange={(e) => setBaseDemand(Number(e.target.value))}
              className="w-full accent-[#514AA6]"
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveRun()}
              className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#514AA6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#433C91] disabled:opacity-40 dark:bg-[#8984D8] dark:text-[#111214] ap-press"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {saving ? 'Saving...' : 'Save Benchmark Run'}
            </button>
          </div>
        </section>

        {/* Honest Held-Out Test Metrics + Baseline Comparison */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className={`rounded-2xl border p-5 ${cardClass}`}>
            <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
              Ridge Test MAE ({forecastRun.testDays}d)
            </p>
            <p className="mt-2 text-2xl font-semibold">
              <AnimatedNumber
                value={forecastRun.modelMae}
                formatter={(n) => `${Math.round(n).toLocaleString()} L`}
              />
            </p>
            <p className={`mt-1 text-xs ${mutedText}`}>Seasonal Ridge Regression</p>
          </div>

          <div className={`rounded-2xl border p-5 ${cardClass}`}>
            <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
              Ridge Test RMSE ({forecastRun.testDays}d)
            </p>
            <p className="mt-2 text-2xl font-semibold">
              <AnimatedNumber
                value={forecastRun.modelRmse}
                formatter={(n) => `${Math.round(n).toLocaleString()} L`}
              />
            </p>
            <p className={`mt-1 text-xs ${mutedText}`}>Held-out chronological 15% split</p>
          </div>

          <div className={`rounded-2xl border p-5 ${cardClass}`}>
            <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
              7-Day MA Baseline MAE / RMSE
            </p>
            <p className="mt-2 text-2xl font-semibold font-tech tabular-nums">
              {forecastRun.baselineMae.toLocaleString()} / {forecastRun.baselineRmse.toLocaleString()} L
            </p>
            <p className={`mt-1 text-xs ${mutedText}`}>Moving-average benchmark</p>
          </div>

          <div className={`rounded-2xl border p-5 ${cardClass}`}>
            <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
              Baseline Verdict
            </p>
            <div className="mt-2 flex items-center gap-2">
              {forecastRun.outperformsBaseline ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#228B5A]/40 bg-[#228B5A]/10 px-2.5 py-1 text-xs font-semibold text-[#1E724A] dark:border-[#34B37B]/40 dark:text-[#34B37B]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Outperforms 7-Day MA
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B7791F]/40 bg-[#B7791F]/10 px-2.5 py-1 text-xs font-semibold text-[#975A16] dark:border-[#D99B38]/40 dark:text-[#D99B38]">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  7-Day MA Wins Test RMSE
                </span>
              )}
            </div>
            <p className={`mt-2 text-xs ${mutedText}`}>
              Split: {forecastRun.trainDays}d train / {forecastRun.validationDays}d val / {forecastRun.testDays}d test + 14d forecast
            </p>
          </div>
        </section>

        {/* Chart + Accessible Table */}
        <section className={`rounded-2xl border p-6 ${cardClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-inherit">
            <div className="flex items-center gap-2">
              <TrendingUp
                className="h-5 w-5 text-[#514AA6] dark:text-[#8984D8]"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-editorial text-lg font-medium">
                  {effectiveZoneName} — Synthetic Demand vs Model & Baseline (L/day)
                </h2>
                <p className={`text-xs ${mutedText}`}>
                  {forecastRun.modelName} compared against {forecastRun.baselineName}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-inherit p-0.5" role="group" aria-label="Split window">
                {(
                  [
                    ['recent', 'Test + 14d Forecast'],
                    ['val_test', 'Val + Test + 14d'],
                    ['all', 'Full 379d'],
                  ] as Array<[SplitView, string]>
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSplitView(key)}
                    aria-pressed={splitView === key}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium ap-press ${
                      splitView === key
                        ? 'bg-[#514AA6] text-white dark:bg-[#8984D8] dark:text-[#111214]'
                        : mutedText
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowTable((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ap-press ${
                  isDark
                    ? 'border-[#34363C] hover:bg-[#28292E]'
                    : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
                }`}
              >
                <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {showTable ? 'Show Line Chart' : 'Inspect Data Table'}
              </button>
            </div>
          </div>

          {!showTable ? (
            <div className="mt-5 h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={visiblePoints} margin={{ top: 8, right: 16, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#34363C' : '#D9D9D5'} />
                  <XAxis
                    dataKey="date"
                    minTickGap={24}
                    tick={{ fontSize: 11, fill: isDark ? '#AEAFB5' : '#62646C' }}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 11, fill: isDark ? '#AEAFB5' : '#62646C' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#1B1C20' : '#FFFFFF',
                      borderColor: isDark ? '#34363C' : '#D9D9D5',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="actualLiters"
                    name="Actual Synthetic (L/day)"
                    stroke={isDark ? '#F4F3EF' : '#17181B'}
                    strokeWidth={1.75}
                    dot={false}
                    connectNulls={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="predictedLiters"
                    name="Seasonal Ridge Predicted (L/day)"
                    stroke={isDark ? '#8984D8' : '#514AA6'}
                    strokeWidth={2.2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="baselineLiters"
                    name="7-Day Moving Avg Baseline (L/day)"
                    stroke="#D99B38"
                    strokeWidth={1.75}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-4 max-h-96 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className={`border-b border-inherit font-tech uppercase ${mutedText}`}>
                    <th scope="col" className="py-2 pr-4">Date</th>
                    <th scope="col" className="py-2 pr-4">Split</th>
                    <th scope="col" className="py-2 pr-4">Actual Synthetic (L)</th>
                    <th scope="col" className="py-2 pr-4">Ridge Predicted (L)</th>
                    <th scope="col" className="py-2">7-Day MA Baseline (L)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-inherit font-tech tabular-nums">
                  {visiblePoints.map((pt) => (
                    <tr key={pt.date}>
                      <td className="py-2 pr-4">{pt.date}</td>
                      <td className="py-2 pr-4 uppercase">{pt.split}</td>
                      <td className="py-2 pr-4">
                        {pt.actualLiters !== null ? pt.actualLiters.toLocaleString() : '— (14d forecast)'}
                      </td>
                      <td className="py-2 pr-4">{pt.predictedLiters.toLocaleString()}</td>
                      <td className="py-2">{pt.baselineLiters.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AdminAccessBoundary>
  );
};
