import Resolver from '@forge/resolver';
import { findOrderByKeyOrId } from '../data/fixtures';
import {
  exportSwitchingPacketAdf,
  exportSwitchingPacketMarkdown
} from '../engine/dispatchLedger';
import { dispatchMcpTool } from '../engine/mcpWorkbench';
import { simulateGridOutagePlan } from '../engine/outageSimulator';
import { analyzeSubstationTopology } from '../engine/substationTopology';
import { evaluateSwitchingOrder } from '../engine/switchingEngine';
import {
  buildForgeWorkspaceState,
  loadOrdersAndLedgers,
  persistDispatchClearance
} from '../services/forgeDataService';
import type {
  McpToolName,
  SwitchingVerdict,
  WhatIfOutagePlanInput
} from '../types';

const resolver = new Resolver();

resolver.define('getWorkspaceState', async (req) => {
  const payload = (req.payload ?? {}) as { orderOrIssueKey?: string };
  const ctx = (req.context ?? {}) as {
    extension?: {
      issue?: { key?: string };
      project?: { key?: string };
    };
  };
  const issueKey = ctx.extension?.issue?.key ?? null;
  const projectKey = ctx.extension?.project?.key ?? null;

  return buildForgeWorkspaceState({
    orderOrIssueKey: payload.orderOrIssueKey,
    issueKey,
    projectKey
  });
});

resolver.define('simulateOutagePlan', async (req) => {
  const payload = (req.payload ?? {}) as {
    orderOrIssueKey?: string;
    simulation?: WhatIfOutagePlanInput;
  };
  const { orders, ledgers } = await loadOrdersAndLedgers();
  const order = findOrderByKeyOrId(orders, payload.orderOrIssueKey);
  const ledger = ledgers[order.orderId] ?? [];
  return simulateGridOutagePlan(order, payload.simulation ?? {}, ledger);
});

resolver.define('runMcpTool', async (req) => {
  const payload = (req.payload ?? {}) as {
    tool?: McpToolName;
    args?: Record<string, unknown>;
  };
  const { orders, ledgers } = await loadOrdersAndLedgers();
  const tool = payload.tool ?? 'audit-switching-order';
  if (tool === 'record-dispatch-clearance') {
    const args = payload.args ?? {};
    const persisted = await persistDispatchClearance({
      orderOrIssueKey: String(args.orderOrIssueKey ?? 'GRID-401'),
      verdict: String(args.verdict ?? 'HOLD_REVIEW').toUpperCase() as SwitchingVerdict,
      approverId: String(args.approverId ?? ''),
      approverName: String(args.approverName ?? ''),
      approverRole: typeof args.approverRole === 'string' ? args.approverRole : undefined,
      rationale: String(args.rationale ?? ''),
      postJiraComment: Boolean(args.postJiraComment)
    });
    if (!persisted.ok) {
      return dispatchMcpTool('record-dispatch-clearance', args, { orders, ledgers });
    }
    ledgers[persisted.order.orderId] = persisted.ledger;
    return {
      ok: true,
      tool,
      summary: `Persisted SHA-256 dispatch clearance #${persisted.ledger[persisted.ledger.length - 1]?.seq ?? 1} on ${persisted.order.jiraIssueKey}.`,
      reasoningTrace: [
        `1. Loaded substation switching order ${persisted.order.orderId} (${persisted.order.jiraIssueKey}).`,
        `2. Enforced anti-originator self-approval guard against ${persisted.order.originator.graphNodeId}.`,
        `3. Recorded clearance into @forge/kvs ledger (${persisted.verification.entryCount} entries).`,
        `4. Verified FIPS 180-4 SHA-256 chain integrity: ${persisted.verification.latestHash.slice(0, 16)}...`,
        '5. Returned persisted Protection/Operator/Safety dispatch clearance status.'
      ],
      citations: {
        jiraKeys: [persisted.order.jiraIssueKey],
        confluenceIds: [persisted.order.nercCip.baselinePageId, persisted.order.loto.procedurePageId],
        teamworkGraphNodes: [
          persisted.order.substationGraphNodeId,
          persisted.order.protectionEngineer.graphNodeId,
          persisted.order.systemOperator.graphNodeId,
          persisted.order.safetyOfficer.graphNodeId
        ]
      },
      data: {
        verification: persisted.verification,
        ledger: persisted.ledger
      }
    };
  }
  return dispatchMcpTool(tool, payload.args ?? {}, { orders, ledgers });
});

resolver.define('recordClearance', async (req) => {
  const payload = (req.payload ?? {}) as {
    orderOrIssueKey: string;
    verdict: SwitchingVerdict;
    approverId: string;
    approverName: string;
    approverRole?: string;
    rationale: string;
    postJiraComment?: boolean;
  };
  const persisted = await persistDispatchClearance(payload);
  return {
    ok: persisted.ok,
    error: persisted.error,
    ledger: persisted.ledger,
    verification: persisted.verification
  };
});

resolver.define('exportSwitchingPacket', async (req) => {
  const payload = (req.payload ?? {}) as { orderOrIssueKey?: string };
  const { orders, ledgers } = await loadOrdersAndLedgers();
  const order = findOrderByKeyOrId(orders, payload.orderOrIssueKey);
  const ledger = ledgers[order.orderId] ?? [];
  const evaluation = evaluateSwitchingOrder(order, ledger);
  const topology = analyzeSubstationTopology(order, evaluation);

  return {
    orderId: order.orderId,
    markdown: exportSwitchingPacketMarkdown(order, evaluation, topology, ledger),
    adf: exportSwitchingPacketAdf(order, evaluation, topology, ledger)
  };
});

export const handler = resolver.getDefinitions();
