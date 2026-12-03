import { findOrderByKeyOrId } from '../data/fixtures';
import type {
  DispatchLedgerEntry,
  McpToolExecutionResult,
  McpToolName,
  SwitchingOrderRecord,
  SwitchingVerdict,
  WhatIfOutagePlanInput
} from '../types';
import { appendDispatchClearance } from './dispatchLedger';
import { simulateGridOutagePlan } from './outageSimulator';
import { analyzeSubstationTopology } from './substationTopology';
import { evaluateSwitchingOrder } from './switchingEngine';

export interface McpRuntimeContext {
  orders: SwitchingOrderRecord[];
  ledgers: Record<string, DispatchLedgerEntry[]>;
  nowIso?: string;
}

export function dispatchMcpTool(
  tool: McpToolName,
  args: Record<string, unknown>,
  ctx: McpRuntimeContext
): McpToolExecutionResult {
  if (tool === 'audit-switching-order') {
    const order = findOrderByKeyOrId(
      ctx.orders,
      typeof args.orderOrIssueKey === 'string' ? args.orderOrIssueKey : undefined
    );
    const ledger = ctx.ledgers[order.orderId] ?? [];
    const evaluation = evaluateSwitchingOrder(order, ledger);
    const topology = analyzeSubstationTopology(order, evaluation);

    return {
      ok: true,
      tool,
      summary: `${order.jiraIssueKey} (${order.substationName}) scored ${evaluation.overallScore}/100 -> ${evaluation.verdict} (${evaluation.blockerCount} blocker(s), ${order.loto.activeCrewLotoTags} active LOTO tag(s), N-1 ${order.contingency.pctRatedLoad.toFixed(1)}%).`,
      reasoningTrace: [
        `1. Loaded substation switching order ${order.orderId} (${order.jiraIssueKey}) for ${order.substationName} (${order.voltageClass}).`,
        `2. Audited NERC CIP-007/010 relay baseline (${order.nercCip.relayModel}, ${order.nercCip.daysRemainingIn35DayPatchWindow}d patch window) on ${order.nercCip.baselinePageId}.`,
        `3. Simulated N-1 feeder contingency on ${order.contingency.feederId}: ${order.contingency.pctRatedLoad.toFixed(1)}% rated load vs ${order.contingency.maxContinuousPct}% cap.`,
        `4. Verified SCADA RTU ${order.scada.rtuId} (${order.scada.unacknowledgedBreakerAlarms} alarm(s)) and LOTO isolation (${order.loto.activeCrewLotoTags} active tag(s)) on ${order.loto.procedurePageId}.`,
        `5. Checked Teamwork Graph dispatch quorum across Protection, System Operator, and Safety Officer plus ${ledger.length} SHA-256 ledger entries.`
      ],
      citations: {
        jiraKeys: [order.jiraIssueKey],
        confluenceIds: [order.nercCip.baselinePageId, order.loto.procedurePageId],
        teamworkGraphNodes: [
          order.substationGraphNodeId,
          order.originator.graphNodeId,
          order.protectionEngineer.graphNodeId,
          order.systemOperator.graphNodeId,
          order.safetyOfficer.graphNodeId
        ]
      },
      data: {
        order,
        evaluation,
        topology
      }
    };
  }

  if (tool === 'simulate-grid-outage-plan') {
    const order = findOrderByKeyOrId(
      ctx.orders,
      typeof args.orderOrIssueKey === 'string' ? args.orderOrIssueKey : undefined
    );
    const ledger = ctx.ledgers[order.orderId] ?? [];
    const simInput: WhatIfOutagePlanInput = {
      applyRelayBaselinePatch: Boolean(args.applyRelayBaselinePatch),
      transferFeederToTieBreaker: Boolean(args.transferFeederToTieBreaker),
      restoreScadaAndAckAlarms: Boolean(args.restoreScadaAndAckAlarms),
      clearLotoTagsAndGrounds: Boolean(args.clearLotoTagsAndGrounds),
      shiftOutageOffPeakWindow: Boolean(args.shiftOutageOffPeakWindow),
      grantDispatchQuorum: Boolean(args.grantDispatchQuorum)
    };

    const simulation = simulateGridOutagePlan(order, simInput, ledger);
    return {
      ok: true,
      tool,
      summary: `What-If outage plan for ${order.jiraIssueKey}: ${simulation.baseline.overallScore}/100 (${simulation.baseline.verdict}) -> ${simulation.simulated.overallScore}/100 (${simulation.simulated.verdict}), delta ${simulation.scoreDelta >= 0 ? '+' : ''}${simulation.scoreDelta}.`,
      reasoningTrace: [
        `1. Cloned switching order ${order.orderId} (${order.substationName}) non-destructively without mutating Forge KVS.`,
        `2. Applied ${simulation.appliedActions.length} engineering mitigation(s): ${simulation.appliedActions.join('; ') || 'Baseline inspection only'}.`,
        `3. Re-computed NERC CIP-007/010, N-1 thermal contingency (${simulation.simulatedOrder.contingency.pctRatedLoad.toFixed(1)}%), and LOTO tags (${simulation.simulatedOrder.loto.activeCrewLotoTags}).`,
        `4. Newly cleared gates: ${simulation.newlyPassedGates.join(', ') || 'None'}.`,
        `5. Projected dispatch verdict: ${simulation.simulated.verdict} (${simulation.simulated.overallScore}/100).`
      ],
      citations: {
        jiraKeys: [order.jiraIssueKey],
        confluenceIds: [order.nercCip.baselinePageId, order.loto.procedurePageId],
        teamworkGraphNodes: [
          order.substationGraphNodeId,
          order.protectionEngineer.graphNodeId,
          order.systemOperator.graphNodeId,
          order.safetyOfficer.graphNodeId
        ]
      },
      data: simulation
    };
  }

  if (tool === 'inspect-nerc-cip-radar') {
    const query =
      typeof args.projectOrRegionKey === 'string' ? args.projectOrRegionKey.trim().toUpperCase() : 'GRID';
    const verdictFilter =
      typeof args.verdictFilter === 'string'
        ? (args.verdictFilter.trim().toUpperCase() as SwitchingVerdict)
        : undefined;
    const maxRecords = Math.min(
      25,
      Math.max(1, typeof args.maxRecords === 'number' ? Math.round(args.maxRecords) : 10)
    );

    const ranked = ctx.orders
      .filter((order) => {
        if (!query || query === 'GRID' || query === 'ALL') return true;
        return (
          order.projectKey.toUpperCase() === query ||
          order.voltageClass.toUpperCase().includes(query) ||
          order.isoWindow.isoRegion.toUpperCase().includes(query) ||
          order.substationName.toUpperCase().includes(query)
        );
      })
      .map((order) => {
        const ledger = ctx.ledgers[order.orderId] ?? [];
        const evaluation = evaluateSwitchingOrder(order, ledger);
        return {
          orderId: order.orderId,
          jiraIssueKey: order.jiraIssueKey,
          substationName: order.substationName,
          voltageClass: order.voltageClass,
          isoRegion: order.isoWindow.isoRegion,
          verdict: evaluation.verdict,
          overallScore: evaluation.overallScore,
          daysRemainingIn35DayPatchWindow: order.nercCip.daysRemainingIn35DayPatchWindow,
          pctRatedLoad: order.contingency.pctRatedLoad,
          activeCrewLotoTags: order.loto.activeCrewLotoTags,
          isoReserveSlackMw: order.isoWindow.isoReserveSlackMw,
          blockerCount: evaluation.blockerCount
        };
      })
      .filter((item) => (!verdictFilter ? true : item.verdict === verdictFilter))
      .sort(
        (a, b) =>
          a.daysRemainingIn35DayPatchWindow - b.daysRemainingIn35DayPatchWindow ||
          b.pctRatedLoad - a.pctRatedLoad
      )
      .slice(0, maxRecords);

    const blockedCount = ranked.filter((r) => r.verdict === 'ENERGIZE_BLOCKED').length;

    return {
      ok: true,
      tool,
      summary: `NERC CIP & Thermal Radar returned ${ranked.length} switching order(s) for ${query} (${blockedCount} ENERGIZE_BLOCKED).`,
      reasoningTrace: [
        `1. Queried GridGuard switching orders matching scope "${query}".`,
        `2. Evaluated NERC CIP-007 35-day patch windows, N-1 contingency thermal load, and active LOTO crew tags.`,
        `3. Filtered by verdict: ${verdictFilter ?? 'ALL'}.`,
        `4. Sorted by NERC CIP patch deadline urgency and highest N-1 thermal loading.`,
        `5. Identified ${blockedCount} order(s) currently ENERGIZE_BLOCKED requiring engineering mitigation.`
      ],
      citations: {
        jiraKeys: ranked.map((r) => r.jiraIssueKey),
        confluenceIds: ctx.orders.map((o) => o.nercCip.baselinePageId),
        teamworkGraphNodes: ctx.orders.map((o) => o.substationGraphNodeId)
      },
      data: {
        scope: query,
        blockedCount,
        orders: ranked
      }
    };
  }

  // record-dispatch-clearance
  const order = findOrderByKeyOrId(
    ctx.orders,
    typeof args.orderOrIssueKey === 'string' ? args.orderOrIssueKey : undefined
  );
  const existingLedger = ctx.ledgers[order.orderId] ?? [];
  const evaluation = evaluateSwitchingOrder(order, existingLedger);
  const verdict = (
    typeof args.verdict === 'string' ? args.verdict.trim().toUpperCase() : 'HOLD_REVIEW'
  ) as SwitchingVerdict;

  const result = appendDispatchClearance(order, evaluation, existingLedger, {
    verdict,
    approverId: String(args.approverId ?? ''),
    approverName: String(args.approverName ?? ''),
    approverRole: typeof args.approverRole === 'string' ? args.approverRole : 'Protection Engineer',
    rationale: String(args.rationale ?? ''),
    timestampIso: ctx.nowIso
  });

  if (!result.ok) {
    return {
      ok: false,
      tool,
      error: result.error,
      summary: `Dispatch clearance rejected for ${order.jiraIssueKey}: ${result.error}`,
      reasoningTrace: [
        `1. Loaded switching order ${order.orderId} (${order.jiraIssueKey}).`,
        `2. Verified existing SHA-256 ledger (${existingLedger.length} entries).`,
        `3. Enforced Anti-Originator Self-Approval Guard and LOTO/N-1 physical interlocks.`,
        `4. Rejected dispatch clearance request: ${result.error}`,
        '5. Preserved ledger state unchanged.'
      ],
      citations: {
        jiraKeys: [order.jiraIssueKey],
        confluenceIds: [order.nercCip.baselinePageId, order.loto.procedurePageId],
        teamworkGraphNodes: [order.substationGraphNodeId, order.originator.graphNodeId]
      },
      data: {
        verification: result.verification
      }
    };
  }

  ctx.ledgers[order.orderId] = result.ledger;
  const latest = result.ledger[result.ledger.length - 1];
  return {
    ok: true,
    tool,
    summary: `Recorded SHA-256 dispatch clearance #${latest.seq} (${latest.verdict}) on ${order.jiraIssueKey} by ${latest.approverName}.`,
    reasoningTrace: [
      `1. Loaded switching order ${order.orderId} (${order.jiraIssueKey}).`,
      `2. Confirmed approver ${latest.approverName} (${latest.approverRole}) is independent from Field Originator ${order.originator.displayName}.`,
      `3. Validated LOTO isolation, N-1 thermal margin, and control-room quorum preconditions.`,
      `4. Computed FIPS 180-4 SHA-256 digest ${latest.entryHash.slice(0, 16)}... chained to ${latest.prevHash.slice(0, 16)}...`,
      '5. Appended dispatch clearance entry to ledger.'
    ],
    citations: {
      jiraKeys: [order.jiraIssueKey],
      confluenceIds: [order.nercCip.baselinePageId, order.loto.procedurePageId],
      teamworkGraphNodes: [
        order.substationGraphNodeId,
        order.protectionEngineer.graphNodeId,
        order.systemOperator.graphNodeId,
        order.safetyOfficer.graphNodeId
      ]
    },
    data: {
      entry: latest,
      verification: result.verification
    }
  };
}
