import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertTriangle, Network, RotateCcw, Save } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import {
  SYNTHETIC_NETWORK_NODES,
  SYNTHETIC_NETWORK_PIPELINES,
} from '@/data/demo/seedData';
import { runNetworkSimulation } from '@/domain/algorithms/digitalTwin';
import type { NetworkScenario } from '@/domain/entities';
import { AdminAccessBoundary } from '../administration/AdminGovernancePages';

interface RestoredScenarioState {
  failedPipelineIds?: string[];
  demandMultiplier?: number;
  scenarioName?: string;
}

export const DigitalTwinPage: React.FC = () => {
  const {
    snapshot,
    reducedMotion,
    saveSimulationScenario,
    pushToast,
    theme,
  } = useApp();
  const isDark = theme === 'dark';
  const location = useLocation();

  const [failedIds, setFailedIds] = useState<string[]>([]);
  const [demandMultiplier, setDemandMultiplier] = useState<number>(1);
  const [scenarioName, setScenarioName] = useState<string>('Custom Network Stress Test');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const state = location.state as RestoredScenarioState | null;
    if (state) {
      if (Array.isArray(state.failedPipelineIds)) {
        setFailedIds(state.failedPipelineIds);
      }
      if (typeof state.demandMultiplier === 'number') {
        setDemandMultiplier(state.demandMultiplier);
      }
      if (typeof state.scenarioName === 'string' && state.scenarioName.trim()) {
        setScenarioName(state.scenarioName);
      }
    }
  }, [location.state]);

  const nodes = snapshot?.networkNodes ?? SYNTHETIC_NETWORK_NODES;
  const pipelines = snapshot?.networkPipelines ?? SYNTHETIC_NETWORK_PIPELINES;

  const sim = useMemo(
    () => runNetworkSimulation(nodes, pipelines, failedIds, demandMultiplier),
    [nodes, pipelines, failedIds, demandMultiplier]
  );

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const reachableSet = useMemo(() => new Set(sim.reachableNodeIds), [sim.reachableNodeIds]);
  const failedSet = useMemo(() => new Set(failedIds), [failedIds]);
  const zoneStatusMap = useMemo(
    () => new Map(sim.disruptedZones.map((z) => [z.nodeId, z])),
    [sim.disruptedZones]
  );

  const cardClass = isDark
    ? 'border-[#34363C] bg-[#1B1C20] text-[#F4F3EF]'
    : 'border-[#D9D9D5] bg-[#FFFFFF] text-[#17181B]';
  const mutedText = isDark ? 'text-[#AEAFB5]' : 'text-[#62646C]';

  const togglePipeline = (pipeId: string) => {
    setFailedIds((prev) =>
      prev.includes(pipeId) ? prev.filter((id) => id !== pipeId) : [...prev, pipeId]
    );
  };

  const handleReset = () => {
    setFailedIds([]);
    setDemandMultiplier(1);
    setScenarioName('Baseline Nominal Flow');
  };

  const handleSave = async () => {
    const cleanName = scenarioName.trim() || `Scenario (${failedIds.length} failed)`;
    const scenario: NetworkScenario = {
      id: `SCEN-${Date.now()}`,
      name: cleanName,
      failedPipelineIds: [...failedIds],
      demandMultiplier,
      affectedNodeIds: [...sim.affectedNodeIds],
      totalDemandLiters: sim.totalDemandLiters,
      reachableSupplyLiters: sim.reachableSupplyLiters,
      deficitLiters: sim.totalDeficitLiters,
      createdAt: new Date().toISOString(),
    };
    setSaving(true);
    try {
      await saveSimulationScenario(scenario);
      pushToast({
        title: `Saved scenario "${cleanName}"`,
        description: 'View or restore saved stress tests in Scenarios Archive.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Unable to save scenario',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminAccessBoundary
      title="Synthetic Water Network Digital Twin"
      subtitle="Directed graph reachability & capacity-constrained disruption simulator"
    >
      <div className="space-y-6">
        {/* Mandatory Synthetic Disclaimer Banner */}
        <div
          role="note"
          className={`rounded-2xl border p-4 flex items-start gap-3 ${
            isDark
              ? 'border-[#8984D8]/40 bg-[#8984D8]/10 text-[#F4F3EF]'
              : 'border-[#514AA6]/40 bg-[#514AA6]/10 text-[#17181B]'
          }`}
        >
          <AlertTriangle
            className="h-5 w-5 shrink-0 mt-0.5 text-[#514AA6] dark:text-[#8984D8]"
            aria-hidden="true"
          />
          <p className="text-xs sm:text-sm leading-relaxed">
            <strong>
              Synthetic Infrastructure Schematic — Fictional topology for planning simulation; does not represent actual underground municipal pipelines in Jabalpur.
            </strong>{' '}
            Click any pipeline edge or toggle below to simulate isolation valves and inspect downstream shortfall.
          </p>
        </div>

        {/* Live Animated Summary Cards */}
        <section
          aria-label="Simulation summary metrics"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className={`rounded-2xl border p-5 ${cardClass}`}>
            <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
              Total Demand (L)
            </p>
            <p className="mt-2 text-2xl font-semibold">
              <AnimatedNumber value={sim.totalDemandLiters} formatter={(n) => `${Math.round(n).toLocaleString()} L`} />
            </p>
            <p className={`mt-1 text-xs ${mutedText}`}>
              Multiplier: {demandMultiplier.toFixed(2)}×
            </p>
          </div>
          <div className={`rounded-2xl border p-5 ${cardClass}`}>
            <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
              Delivered Supply (L)
            </p>
            <p className="mt-2 text-2xl font-semibold text-[#1E724A] dark:text-[#34B37B]">
              <AnimatedNumber value={sim.totalDeliveredLiters} formatter={(n) => `${Math.round(n).toLocaleString()} L`} />
            </p>
            <p className={`mt-1 text-xs ${mutedText}`}>
              Source cap: {sim.reachableSupplyLiters.toLocaleString()} L
            </p>
          </div>
          <div className={`rounded-2xl border p-5 ${cardClass}`}>
            <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
              Total Deficit (L)
            </p>
            <p
              className={`mt-2 text-2xl font-semibold ${
                sim.totalDeficitLiters > 0 ? 'text-[#B83B3B] dark:text-[#DC5858]' : ''
              }`}
            >
              <AnimatedNumber value={sim.totalDeficitLiters} formatter={(n) => `${Math.round(n).toLocaleString()} L`} />
            </p>
            <p className={`mt-1 text-xs ${mutedText}`}>
              {sim.disruptedZones.filter((z) => z.status !== 'supplied').length} demand node(s) impacted
            </p>
          </div>
          <div className={`rounded-2xl border p-5 ${cardClass}`}>
            <p className={`font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
              Disrupted Pipelines
            </p>
            <p className="mt-2 text-2xl font-semibold">
              <AnimatedNumber value={failedIds.length} />
            </p>
            <p className={`mt-1 text-xs ${mutedText}`}>
              {sim.reachableNodeIds.length} / {nodes.length} nodes reachable
            </p>
          </div>
        </section>

        {/* Interactive SVG Directed Graph + Controls */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <section className={`rounded-2xl border p-5 xl:col-span-8 ${cardClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Network className="h-4 w-4 text-[#514AA6] dark:text-[#8984D8]" aria-hidden="true" />
                <h2 className="font-editorial text-lg font-medium">
                  Directed Flow Topology (Click Any Edge to Fail / Restore)
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-tech">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#514AA6] dark:bg-[#8984D8]" />
                  Flowing
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#B83B3B]" />
                  Failed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#228B5A]" />
                  Supplied
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D99B38]" />
                  Partial
                </span>
              </div>
            </div>

            <div
              className={`rounded-xl border overflow-x-auto ${
                isDark ? 'border-[#34363C] bg-[#111214]' : 'border-[#D9D9D5] bg-[#F4F3EF]'
              }`}
            >
              <svg
                viewBox="0 0 940 355"
                className="w-full min-w-[700px] h-auto select-none"
                role="group"
                aria-label="Interactive synthetic water network directed graph"
              >
                <defs>
                  <marker
                    id="arrow-active"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill={isDark ? '#8984D8' : '#514AA6'} />
                  </marker>
                  <marker
                    id="arrow-idle"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#7D808A" />
                  </marker>
                  <marker
                    id="arrow-failed"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#B83B3B" />
                  </marker>
                </defs>

                {/* Pipelines (Edges) */}
                {pipelines.map((pipe) => {
                  const from = nodeMap.get(pipe.fromNodeId);
                  const to = nodeMap.get(pipe.toNodeId);
                  if (!from || !to) return null;

                  const isFailed = failedSet.has(pipe.id) || pipe.status === 'failed';
                  const isConnected = !isFailed && reachableSet.has(from.id) && reachableSet.has(to.id);

                  // Trim segment slightly from node centers so arrowheads sit cleanly outside circles
                  const dx = to.x - from.x;
                  const dy = to.y - from.y;
                  const len = Math.hypot(dx, dy) || 1;
                  const padStart = 24;
                  const padEnd = 26;
                  const x1 = from.x + (dx / len) * padStart;
                  const y1 = from.y + (dy / len) * padStart;
                  const x2 = to.x - (dx / len) * padEnd;
                  const y2 = to.y - (dy / len) * padEnd;
                  const midX = (x1 + x2) / 2;
                  const midY = (y1 + y2) / 2;

                  const strokeColor = isFailed
                    ? '#B83B3B'
                    : isConnected
                      ? isDark
                        ? '#8984D8'
                        : '#514AA6'
                      : '#7D808A';

                  return (
                    <g
                      key={pipe.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${pipe.name}: ${isFailed ? 'Failed — click to restore' : 'Operational — click to simulate failure'}`}
                      onClick={() => togglePipeline(pipe.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          togglePipeline(pipe.id);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      {/* Wide invisible hit target */}
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="transparent"
                        strokeWidth={18}
                      />
                      {/* Base structural stroke */}
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={strokeColor}
                        strokeWidth={isFailed ? 3 : 2.5}
                        strokeOpacity={isFailed ? 0.9 : isConnected ? 0.35 : 0.45}
                        strokeDasharray={isFailed ? '5 4' : undefined}
                        markerEnd={
                          isFailed
                            ? 'url(#arrow-failed)'
                            : isConnected
                              ? 'url(#arrow-active)'
                              : 'url(#arrow-idle)'
                        }
                      />
                      {/* Flowing dashed overlay on operational connected edges */}
                      {isConnected && (
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={strokeColor}
                          strokeWidth={3}
                          strokeDasharray="8 8"
                          strokeLinecap="round"
                        >
                          {!reducedMotion && (
                            <animate
                              attributeName="stroke-dashoffset"
                              from="16"
                              to="0"
                              dur="1.1s"
                              repeatCount="indefinite"
                            />
                          )}
                        </line>
                      )}

                      {/* Edge capacity or broken badge */}
                      {isFailed ? (
                        <g transform={`translate(${midX}, ${midY})`}>
                          <circle r={10} fill="#B83B3B" />
                          <path
                            d="M -4 -4 L 4 4 M 4 -4 L -4 4"
                            stroke="#FFFFFF"
                            strokeWidth={2}
                            strokeLinecap="round"
                          />
                        </g>
                      ) : (
                        <g transform={`translate(${midX}, ${midY - 9})`}>
                          <rect
                            x={-26}
                            y={-8}
                            width={52}
                            height={15}
                            rx={4}
                            fill={isDark ? '#1B1C20' : '#FFFFFF'}
                            stroke={isDark ? '#34363C' : '#D9D9D5'}
                            strokeWidth={1}
                          />
                          <text
                            textAnchor="middle"
                            y={3}
                            fontSize={9}
                            fontFamily="Space Grotesk, monospace"
                            fill={isDark ? '#AEAFB5' : '#62646C'}
                          >
                            {Math.round(pipe.capacityLiters / 1000)}k L
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* Nodes */}
                {nodes.map((node) => {
                  const isReachable = reachableSet.has(node.id);
                  const dInfo = zoneStatusMap.get(node.id);

                  let fill = isDark ? '#1B1C20' : '#FFFFFF';
                  let stroke = isDark ? '#8984D8' : '#514AA6';
                  let badgeText = node.type.toUpperCase();
                  let badgeColor = stroke;

                  if (node.type === 'demand' && dInfo) {
                    if (dInfo.status === 'supplied') {
                      stroke = '#228B5A';
                      badgeColor = '#228B5A';
                      badgeText = 'SUPPLIED';
                    } else if (dInfo.status === 'partial') {
                      stroke = '#D99B38';
                      badgeColor = '#B7791F';
                      badgeText = 'PARTIAL';
                    } else {
                      stroke = '#B83B3B';
                      badgeColor = '#B83B3B';
                      badgeText = 'CUT OFF';
                    }
                  } else if (!isReachable) {
                    stroke = '#B83B3B';
                    badgeColor = '#B83B3B';
                    badgeText = 'ISOLATED';
                  }

                  return (
                    <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
                      <circle
                        r={21}
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={2.5}
                      />
                      <text
                        textAnchor="middle"
                        y={4}
                        fontSize={10}
                        fontWeight={600}
                        fontFamily="Space Grotesk, monospace"
                        fill={isDark ? '#F4F3EF' : '#17181B'}
                      >
                        {node.type === 'source'
                          ? 'SRC'
                          : node.type === 'treatment'
                            ? 'WTP'
                            : node.type === 'storage'
                              ? 'TNK'
                              : node.type === 'junction'
                                ? 'JNC'
                                : 'DEM'}
                      </text>
                      {/* Node label */}
                      <text
                        textAnchor={node.type === 'demand' ? 'start' : 'middle'}
                        x={node.type === 'demand' ? 28 : 0}
                        y={node.type === 'demand' ? -4 : 35}
                        fontSize={10.5}
                        fontWeight={600}
                        fontFamily="Inter, sans-serif"
                        fill={isDark ? '#F4F3EF' : '#17181B'}
                      >
                        {node.name}
                      </text>
                      {/* Node status / capacity subtitle */}
                      <text
                        textAnchor={node.type === 'demand' ? 'start' : 'middle'}
                        x={node.type === 'demand' ? 28 : 0}
                        y={node.type === 'demand' ? 11 : 48}
                        fontSize={9.5}
                        fontFamily="Space Grotesk, monospace"
                        fill={badgeColor}
                      >
                        {node.type === 'demand' && dInfo
                          ? `${badgeText} · ${Math.round(dInfo.deliveredLiters / 1000)}k/${Math.round(dInfo.demandLiters / 1000)}k L`
                          : `${badgeText} · ${Math.round(node.capacityLiters / 1000)}k L`}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <p className={`mt-3 text-xs leading-relaxed ${mutedText}`}>
              <strong>Simulation diagnostic:</strong> {sim.explanation}
            </p>
          </section>

          {/* Right Controls Column */}
          <section className={`rounded-2xl border p-5 xl:col-span-4 space-y-5 ${cardClass}`}>
            <div>
              <h2 className="font-editorial text-lg font-medium">Scenario Controls</h2>
              <p className={`text-xs ${mutedText}`}>
                Adjust demand stress, toggle pipeline failures, and archive scenarios locally.
              </p>
            </div>

            {/* Demand Multiplier Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="demand-multiplier-slider" className="font-medium">
                  Demand Multiplier
                </label>
                <span className="font-tech font-semibold tabular-nums text-[#514AA6] dark:text-[#8984D8]">
                  {demandMultiplier.toFixed(2)}×
                </span>
              </div>
              <input
                id="demand-multiplier-slider"
                type="range"
                min={0.7}
                max={1.5}
                step={0.05}
                value={demandMultiplier}
                onChange={(e) => setDemandMultiplier(Number(e.target.value))}
                className="w-full accent-[#514AA6]"
              />
              <div className={`flex justify-between font-tech text-[10px] ${mutedText}`}>
                <span>0.70× (Low)</span>
                <span>1.00× (Base)</span>
                <span>1.50× (Peak)</span>
              </div>
            </div>

            {/* Pipeline Toggle List */}
            <div className="space-y-2">
              <p className="text-xs font-medium">Synthetic Pipelines ({pipelines.length})</p>
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {pipelines.map((pipe) => {
                  const isFailed = failedSet.has(pipe.id);
                  return (
                    <button
                      key={pipe.id}
                      type="button"
                      onClick={() => togglePipeline(pipe.id)}
                      aria-pressed={isFailed}
                      className={`w-full flex items-center justify-between rounded-lg border px-3 py-2 text-xs ap-press ${
                        isFailed
                          ? 'border-[#B83B3B]/50 bg-[#B83B3B]/10 text-[#9E2F2F] dark:text-[#DC5858]'
                          : isDark
                            ? 'border-[#34363C] bg-[#28292E]/50 hover:bg-[#28292E]'
                            : 'border-[#D9D9D5] bg-[#F4F3EF]/70 hover:bg-[#E9E8E4]'
                      }`}
                    >
                      <span className="font-medium text-left">{pipe.name}</span>
                      <span className="font-tech text-[10px] uppercase">
                        {isFailed ? 'Failed (Click to Restore)' : `${Math.round(pipe.capacityLiters / 1000)}k L · OK`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Save & Reset Controls */}
            <div className="pt-3 border-t border-inherit space-y-3">
              <div>
                <label htmlFor="scenario-name-input" className="block text-xs font-medium mb-1">
                  Scenario Label
                </label>
                <input
                  id="scenario-name-input"
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  className={`w-full rounded-lg border px-3 py-1.5 text-xs ${
                    isDark
                      ? 'border-[#34363C] bg-[#28292E] text-[#F4F3EF]'
                      : 'border-[#D9D9D5] bg-[#F4F3EF] text-[#17181B]'
                  }`}
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ap-press ${
                    isDark
                      ? 'border-[#34363C] hover:bg-[#28292E]'
                      : 'border-[#D9D9D5] hover:bg-[#E9E8E4]'
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#514AA6] px-3 py-2 text-xs font-medium text-white hover:bg-[#433C91] disabled:opacity-40 dark:bg-[#8984D8] dark:text-[#111214] ap-press"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  {saving ? 'Saving...' : 'Save Scenario'}
                </button>
              </div>
              <Link
                to="/admin/scenarios"
                className="block text-center text-xs font-medium text-[#514AA6] dark:text-[#8984D8] hover:underline"
              >
                View Saved Scenarios Archive →
              </Link>
            </div>
          </section>
        </div>

        {/* Downstream Demand Impact Table */}
        <section className={`rounded-2xl border p-6 ${cardClass}`}>
          <h2 className="font-editorial text-lg font-medium pb-3 border-b border-inherit">
            Demand Node Delivery & Shortfall Table
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className={`border-b border-inherit font-tech text-[11px] uppercase tracking-wider ${mutedText}`}>
                  <th scope="col" className="py-2.5 pr-4">Demand Node</th>
                  <th scope="col" className="py-2.5 pr-4">Demand (L)</th>
                  <th scope="col" className="py-2.5 pr-4">Delivered (L)</th>
                  <th scope="col" className="py-2.5 pr-4">Deficit (L)</th>
                  <th scope="col" className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-inherit font-tech text-xs tabular-nums">
                {sim.disruptedZones.map((dz) => (
                  <tr key={dz.nodeId}>
                    <td className="py-3 pr-4 font-ui text-sm font-medium">{dz.name}</td>
                    <td className="py-3 pr-4">{dz.demandLiters.toLocaleString()} L</td>
                    <td className="py-3 pr-4">{dz.deliveredLiters.toLocaleString()} L</td>
                    <td
                      className={`py-3 pr-4 ${
                        dz.deficitLiters > 0 ? 'text-[#B83B3B] dark:text-[#DC5858] font-semibold' : ''
                      }`}
                    >
                      {dz.deficitLiters.toLocaleString()} L
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] uppercase ${
                          dz.status === 'supplied'
                            ? 'border-[#228B5A]/40 bg-[#228B5A]/10 text-[#1E724A] dark:border-[#34B37B]/40 dark:text-[#34B37B]'
                            : dz.status === 'partial'
                              ? 'border-[#B7791F]/40 bg-[#B7791F]/10 text-[#975A16] dark:border-[#D99B38]/40 dark:text-[#D99B38]'
                              : 'border-[#B83B3B]/40 bg-[#B83B3B]/10 text-[#9E2F2F] dark:border-[#DC5858]/40 dark:text-[#DC5858]'
                        }`}
                      >
                        {dz.status === 'cut_off'
                          ? 'Cut Off'
                          : dz.status === 'partial'
                            ? 'Partial'
                            : 'Supplied'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminAccessBoundary>
  );
};
