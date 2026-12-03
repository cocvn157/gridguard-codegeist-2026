import { dispatchMcpTool } from '../engine/mcpWorkbench';
import { loadOrdersAndLedgers, persistDispatchClearance } from '../services/forgeDataService';
import type { SwitchingVerdict } from '../types';

function extractPayload(event: unknown): Record<string, unknown> {
  if (!event || typeof event !== 'object') return {};
  const obj = event as Record<string, unknown>;
  if (obj.payload && typeof obj.payload === 'object') {
    return obj.payload as Record<string, unknown>;
  }
  return obj;
}

export async function auditSwitchingOrderAction(event: unknown) {
  const args = extractPayload(event);
  const { orders, ledgers } = await loadOrdersAndLedgers();
  return dispatchMcpTool('audit-switching-order', args, { orders, ledgers });
}

export async function simulateGridOutagePlanAction(event: unknown) {
  const args = extractPayload(event);
  const { orders, ledgers } = await loadOrdersAndLedgers();
  return dispatchMcpTool('simulate-grid-outage-plan', args, { orders, ledgers });
}

export async function inspectNercCipRadarAction(event: unknown) {
  const args = extractPayload(event);
  const { orders, ledgers } = await loadOrdersAndLedgers();
  return dispatchMcpTool('inspect-nerc-cip-radar', args, { orders, ledgers });
}

export async function recordDispatchClearanceAction(event: unknown) {
  const args = extractPayload(event);
  const { orders, ledgers } = await loadOrdersAndLedgers();
  const persisted = await persistDispatchClearance({
    orderOrIssueKey: String(args.orderOrIssueKey ?? 'GRID-401'),
    verdict: String(args.verdict ?? 'HOLD_REVIEW').toUpperCase() as SwitchingVerdict,
    approverId: String(args.approverId ?? ''),
    approverName: String(args.approverName ?? ''),
    approverRole: typeof args.approverRole === 'string' ? args.approverRole : 'Protection Engineer',
    rationale: String(args.rationale ?? ''),
    postJiraComment: Boolean(args.postJiraComment)
  });

  if (!persisted.ok) {
    return dispatchMcpTool('record-dispatch-clearance', args, { orders, ledgers });
  }

  ledgers[persisted.order.orderId] = persisted.ledger;
  return dispatchMcpTool(
    'audit-switching-order',
    { orderOrIssueKey: persisted.order.orderId },
    { orders, ledgers }
  );
}
