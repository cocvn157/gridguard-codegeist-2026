import type {
  SubstationTopologyAnalysis,
  SwitchingEvaluation,
  SwitchingOrderRecord,
  TopologyEdge,
  TopologyNode
} from '../types';

function detectCycles(nodes: TopologyNode[], edges: TopologyEdge[]): boolean {
  const adjacency = new Map<string, string[]>();
  for (const n of nodes) adjacency.set(n.id, []);
  for (const e of edges) {
    const list = adjacency.get(e.from);
    if (list) list.push(e.to);
  }

  const state = new Map<string, 0 | 1 | 2>();
  function dfs(id: string): boolean {
    const s = state.get(id) ?? 0;
    if (s === 1) return true;
    if (s === 2) return false;
    state.set(id, 1);
    for (const next of adjacency.get(id) ?? []) {
      if (dfs(next)) return true;
    }
    state.set(id, 2);
    return false;
  }

  for (const n of nodes) {
    if ((state.get(n.id) ?? 0) === 0 && dfs(n.id)) return true;
  }
  return false;
}

export function analyzeSubstationTopology(
  order: SwitchingOrderRecord,
  evaluation: SwitchingEvaluation
): SubstationTopologyAnalysis {
  const pendingQuorumRoles: string[] = [];
  if (!order.protectionEngineer.signedOff) pendingQuorumRoles.push('Protection Engineer');
  if (!order.systemOperator.signedOff) pendingQuorumRoles.push('System Operator');
  if (!order.safetyOfficer.signedOff) pendingQuorumRoles.push('Safety Officer');

  const orderStatus: TopologyNode['status'] =
    evaluation.verdict === 'CLEARED_TO_SWITCH'
      ? 'healthy'
      : evaluation.verdict === 'HOLD_REVIEW'
        ? 'warning'
        : 'blocked';

  const assetStatus: TopologyNode['status'] = evaluation.nercPatchOverdue
    ? 'blocked'
    : order.nercCip.daysRemainingIn35DayPatchWindow <= 7
      ? 'warning'
      : 'healthy';

  const lotoStatus: TopologyNode['status'] = evaluation.lotoHazardActive
    ? 'blocked'
    : evaluation.thermalOverloadRisk
      ? 'warning'
      : 'healthy';

  const nodes: TopologyNode[] = [
    {
      id: order.originator.graphNodeId,
      label: order.originator.displayName,
      kind: 'originator',
      status: evaluation.originatorSoloApprovalBlocked ? 'warning' : 'healthy',
      meta: `Field Originator (${order.voltageClass})`,
      x: 84,
      y: 150
    },
    {
      id: order.substationGraphNodeId,
      label: `${order.jiraIssueKey} · ${order.voltageClass}`,
      kind: 'order',
      status: orderStatus,
      meta: order.substationName.slice(0, 24),
      x: 322,
      y: 150
    },
    {
      id: order.nercCip.baselinePageId,
      label: order.nercCip.relayModel.split(' ')[0] + ' BES Relay',
      kind: 'asset',
      status: assetStatus,
      meta: `CIP-010 ${order.nercCip.daysRemainingIn35DayPatchWindow}d / ${order.nercCip.openCriticalCveCount} CVE`,
      x: 554,
      y: 84
    },
    {
      id: order.loto.procedurePageId,
      label: `LOTO & ${order.contingency.feederId}`,
      kind: 'loto',
      status: lotoStatus,
      meta: `${order.loto.activeCrewLotoTags} tag(s) · ${order.contingency.pctRatedLoad.toFixed(1)}% N-1`,
      x: 554,
      y: 216
    },
    {
      id: order.protectionEngineer.graphNodeId,
      label: order.protectionEngineer.displayName,
      kind: 'approver',
      status: order.protectionEngineer.signedOff ? 'healthy' : 'blocked',
      meta: `Protection · ${order.protectionEngineer.signedOff ? 'Signed' : 'Pending'}`,
      x: 804,
      y: 54
    },
    {
      id: order.systemOperator.graphNodeId,
      label: order.systemOperator.displayName,
      kind: 'approver',
      status: order.systemOperator.signedOff ? 'healthy' : 'warning',
      meta: `Sys Operator · ${order.systemOperator.signedOff ? 'Signed' : 'Pending'}`,
      x: 804,
      y: 150
    },
    {
      id: order.safetyOfficer.graphNodeId,
      label: order.safetyOfficer.displayName,
      kind: 'approver',
      status: order.safetyOfficer.signedOff ? 'healthy' : 'blocked',
      meta: `Safety Officer · ${order.safetyOfficer.signedOff ? 'Signed' : 'Pending'}`,
      x: 804,
      y: 246
    }
  ];

  const edges: TopologyEdge[] = [
    {
      from: order.originator.graphNodeId,
      to: order.substationGraphNodeId,
      label: evaluation.originatorSoloApprovalBlocked ? 'Solo Guard' : 'Initiates',
      status: evaluation.originatorSoloApprovalBlocked ? 'warning' : 'healthy'
    },
    {
      from: order.substationGraphNodeId,
      to: order.nercCip.baselinePageId,
      label: order.nercCip.nercCip010BaselineVerified ? 'CIP-010 Verified' : 'Patch Due',
      status: assetStatus
    },
    {
      from: order.substationGraphNodeId,
      to: order.loto.procedurePageId,
      label: order.loto.activeCrewLotoTags > 0 ? 'LOTO Hold' : 'Isolated',
      status: lotoStatus
    },
    {
      from: order.nercCip.baselinePageId,
      to: order.protectionEngineer.graphNodeId,
      label: 'Relay Gate',
      status: order.protectionEngineer.signedOff ? 'healthy' : 'blocked'
    },
    {
      from: order.nercCip.baselinePageId,
      to: order.systemOperator.graphNodeId,
      label: 'N-1 / ISO',
      status: order.systemOperator.signedOff ? 'healthy' : 'warning'
    },
    {
      from: order.loto.procedurePageId,
      to: order.systemOperator.graphNodeId,
      label: 'SCADA RTU',
      status: order.scada.unacknowledgedBreakerAlarms === 0 ? 'healthy' : 'warning'
    },
    {
      from: order.loto.procedurePageId,
      to: order.safetyOfficer.graphNodeId,
      label: 'LOTO Signoff',
      status: order.safetyOfficer.signedOff ? 'healthy' : 'blocked'
    }
  ];

  return {
    orderId: order.orderId,
    isAcyclic: !detectCycles(nodes, edges),
    nodes,
    edges,
    pendingQuorumRoles,
    activeLotoTags: order.loto.activeCrewLotoTags,
    quorumSatisfied: evaluation.quorumSatisfied
  };
}
