import type { NetworkNode, NetworkPipeline } from '@/domain/entities';

export interface SimulationResult {
  reachableNodeIds: string[];
  affectedNodeIds: string[];
  disruptedZones: Array<{
    nodeId: string;
    name: string;
    zoneId?: string;
    demandLiters: number;
    deliveredLiters: number;
    deficitLiters: number;
    status: 'supplied' | 'partial' | 'cut_off';
  }>;
  totalDemandLiters: number;
  reachableSupplyLiters: number;
  totalDeliveredLiters: number;
  totalDeficitLiters: number;
  explanation: string;
}

/**
 * Evaluates directed graph reachability and capacity-constrained water delivery
 * on the synthetic water network when selected pipelines fail.
 */
export function runNetworkSimulation(
  nodes: NetworkNode[],
  pipelines: NetworkPipeline[],
  failedPipelineIds: string[],
  demandMultiplier = 1
): SimulationResult {
  const failedSet = new Set(failedPipelineIds);
  const activeEdges = pipelines.filter((p) => !failedSet.has(p.id) && p.status !== 'failed');

  const nodeMap = new Map<string, NetworkNode>(nodes.map((n) => [n.id, n]));
  const adj = new Map<string, NetworkPipeline[]>();
  for (const edge of activeEdges) {
    const list = adj.get(edge.fromNodeId) ?? [];
    list.push(edge);
    adj.set(edge.fromNodeId, list);
  }

  // BFS from all source nodes to determine reachable nodes and downstream path capacity
  const sources = nodes.filter((n) => n.type === 'source');
  const reachable = new Set<string>();
  const nodeAvailableFlow = new Map<string, number>();

  const queue: string[] = [];
  for (const src of sources) {
    reachable.add(src.id);
    nodeAvailableFlow.set(src.id, src.capacityLiters);
    queue.push(src.id);
  }

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const currentFlow = nodeAvailableFlow.get(currentId) ?? 0;
    const outgoing = adj.get(currentId) ?? [];
    if (outgoing.length === 0) continue;

    // Split available flow proportionally across active outgoing edges by edge capacity
    const totalOutCap = outgoing.reduce((sum, e) => sum + e.capacityLiters, 0);

    for (const edge of outgoing) {
      const targetNode = nodeMap.get(edge.toNodeId);
      if (!targetNode) continue;

      const share = totalOutCap > 0 ? currentFlow * (edge.capacityLiters / totalOutCap) : 0;
      const edgeDelivered = Math.min(edge.capacityLiters, share, targetNode.capacityLiters);
      const prevFlow = nodeAvailableFlow.get(edge.toNodeId) ?? 0;
      const nextFlow = Math.min(targetNode.capacityLiters, prevFlow + edgeDelivered);
      nodeAvailableFlow.set(edge.toNodeId, nextFlow);

      if (!reachable.has(edge.toNodeId)) {
        reachable.add(edge.toNodeId);
        queue.push(edge.toNodeId);
      }
    }
  }

  const demandNodes = nodes.filter((n) => n.type === 'demand');
  const disruptedZones: SimulationResult['disruptedZones'] = [];
  const affectedNodeIds: string[] = [];

  let totalDemandLiters = 0;
  let totalDeliveredLiters = 0;

  for (const dNode of demandNodes) {
    const demand = Math.round((dNode.demandLiters ?? 0) * demandMultiplier);
    totalDemandLiters += demand;

    const isReachable = reachable.has(dNode.id);
    const available = isReachable ? Math.round(nodeAvailableFlow.get(dNode.id) ?? 0) : 0;
    const delivered = Math.min(demand, available);
    const deficit = Math.max(0, demand - delivered);
    totalDeliveredLiters += delivered;

    let status: 'supplied' | 'partial' | 'cut_off' = 'supplied';
    if (!isReachable || delivered === 0) {
      status = 'cut_off';
      affectedNodeIds.push(dNode.id);
    } else if (deficit > 0) {
      status = 'partial';
      affectedNodeIds.push(dNode.id);
    }

    disruptedZones.push({
      nodeId: dNode.id,
      name: dNode.name,
      zoneId: dNode.zoneId,
      demandLiters: demand,
      deliveredLiters: delivered,
      deficitLiters: deficit,
      status,
    });
  }

  for (const n of nodes) {
    if (n.type !== 'demand' && !reachable.has(n.id)) {
      affectedNodeIds.push(n.id);
    }
  }

  const reachableSupplyLiters = sources.reduce((sum, s) => sum + s.capacityLiters, 0);
  const totalDeficitLiters = Math.max(0, totalDemandLiters - totalDeliveredLiters);

  const explanation =
    failedPipelineIds.length === 0
      ? 'All synthetic pipelines are operational. Downstream delivery is bounded only by node capacity and demand multiplier.'
      : `${failedPipelineIds.length} synthetic pipeline(s) disrupted. ${disruptedZones.filter((z) => z.status !== 'supplied').length} demand node(s) experience shortfall (${totalDeficitLiters.toLocaleString()} L total deficit).`;

  return {
    reachableNodeIds: Array.from(reachable),
    affectedNodeIds,
    disruptedZones,
    totalDemandLiters,
    reachableSupplyLiters,
    totalDeliveredLiters,
    totalDeficitLiters,
    explanation,
  };
}
