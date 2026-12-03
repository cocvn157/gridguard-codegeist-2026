import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { buildInitialLedgers, cloneOrders, findOrderByKeyOrId } from '../data/fixtures';
import {
  appendDispatchClearance,
  exportSwitchingPacketAdf,
  verifyLedgerChain
} from '../engine/dispatchLedger';
import { analyzeSubstationTopology } from '../engine/substationTopology';
import { evaluateSwitchingOrder } from '../engine/switchingEngine';
import type {
  DispatchLedgerEntry,
  LedgerVerificationResult,
  SubstationTopologyAnalysis,
  SwitchingEvaluation,
  SwitchingOrderRecord,
  SwitchingVerdict,
  WorkspaceState
} from '../types';

const KVS_ORDERS_KEY = 'gridguard:orders:v1';
const ledgerStorageKey = (orderId: string): string => `gridguard:ledger:${orderId}:v1`;

export async function loadOrdersAndLedgers(): Promise<{
  orders: SwitchingOrderRecord[];
  ledgers: Record<string, DispatchLedgerEntry[]>;
}> {
  let orders: SwitchingOrderRecord[] = cloneOrders();
  try {
    const stored = await kvs.get<SwitchingOrderRecord[]>(KVS_ORDERS_KEY);
    if (Array.isArray(stored) && stored.length > 0) {
      orders = stored;
    } else {
      await kvs.set(KVS_ORDERS_KEY, orders);
    }
  } catch {
    // Graceful fallback outside Forge KVS runtime
  }

  const defaults = buildInitialLedgers(orders);
  const ledgers: Record<string, DispatchLedgerEntry[]> = {};

  for (const order of orders) {
    try {
      const storedLedger = await kvs.get<DispatchLedgerEntry[]>(ledgerStorageKey(order.orderId));
      if (Array.isArray(storedLedger) && storedLedger.length > 0) {
        ledgers[order.orderId] = storedLedger;
      } else {
        ledgers[order.orderId] = defaults[order.orderId] ?? [];
        await kvs.set(ledgerStorageKey(order.orderId), ledgers[order.orderId]);
      }
    } catch {
      ledgers[order.orderId] = defaults[order.orderId] ?? [];
    }
  }

  return { orders, ledgers };
}

export async function enrichOrderFromJiraContext(
  order: SwitchingOrderRecord,
  issueKey?: string | null
): Promise<SwitchingOrderRecord> {
  if (!issueKey) return order;
  try {
    const response = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}`, {
      headers: { Accept: 'application/json' }
    });
    if (!response.ok) {
      return order;
    }
    const issueJson = (await response.json()) as {
      key?: string;
      fields?: { summary?: string; project?: { key?: string } };
    };
    const summary = issueJson.fields?.summary;
    const projectKey = issueJson.fields?.project?.key;
    return {
      ...order,
      jiraIssueKey: issueJson.key ?? order.jiraIssueKey,
      projectKey: projectKey ?? order.projectKey,
      summary: summary ? `${summary} — ${order.summary}` : order.summary
    };
  } catch {
    return order;
  }
}

export async function buildForgeWorkspaceState(options: {
  orderOrIssueKey?: string;
  issueKey?: string | null;
  projectKey?: string | null;
}): Promise<WorkspaceState> {
  const { orders, ledgers } = await loadOrdersAndLedgers();
  const targetKey = options.orderOrIssueKey ?? options.issueKey ?? 'GRID-401';
  const baseActive = findOrderByKeyOrId(orders, targetKey);
  const enrichedActive = await enrichOrderFromJiraContext(baseActive, options.issueKey);

  const resolvedOrders = orders.map((o) =>
    o.orderId === enrichedActive.orderId ? enrichedActive : o
  );

  const evaluations: Record<string, SwitchingEvaluation> = {};
  const topologies: Record<string, SubstationTopologyAnalysis> = {};
  const ledgerVerifications: Record<string, LedgerVerificationResult> = {};

  for (const order of resolvedOrders) {
    const ledger = ledgers[order.orderId] ?? [];
    const ev = evaluateSwitchingOrder(order, ledger);
    evaluations[order.orderId] = ev;
    topologies[order.orderId] = analyzeSubstationTopology(order, ev);
    ledgerVerifications[order.orderId] = verifyLedgerChain(ledger);
  }

  return {
    mode: 'forge-live',
    activeOrderId: enrichedActive.orderId,
    activeIssueKey: options.issueKey ?? null,
    activeProjectKey: options.projectKey ?? null,
    orders: resolvedOrders,
    evaluations,
    topologies,
    ledgers,
    ledgerVerifications
  };
}

export async function persistDispatchClearance(params: {
  orderOrIssueKey: string;
  verdict: SwitchingVerdict;
  approverId: string;
  approverName: string;
  approverRole?: string;
  rationale: string;
  postJiraComment?: boolean;
}): Promise<{
  ok: boolean;
  error?: string;
  order: SwitchingOrderRecord;
  ledger: DispatchLedgerEntry[];
  verification: LedgerVerificationResult;
}> {
  const { orders, ledgers } = await loadOrdersAndLedgers();
  const order = findOrderByKeyOrId(orders, params.orderOrIssueKey);
  const existingLedger = ledgers[order.orderId] ?? [];
  const evaluation = evaluateSwitchingOrder(order, existingLedger);

  const result = appendDispatchClearance(order, evaluation, existingLedger, {
    verdict: params.verdict,
    approverId: params.approverId,
    approverName: params.approverName,
    approverRole: params.approverRole,
    rationale: params.rationale
  });

  if (!result.ok) {
    return {
      ok: false,
      error: result.error,
      order,
      ledger: existingLedger,
      verification: result.verification
    };
  }

  try {
    await kvs.set(ledgerStorageKey(order.orderId), result.ledger);
  } catch {
    // Non-fatal in standalone test contexts
  }

  if (params.postJiraComment) {
    try {
      const updatedEval = evaluateSwitchingOrder(order, result.ledger);
      const updatedTopology = analyzeSubstationTopology(order, updatedEval);
      const adfBody = exportSwitchingPacketAdf(order, updatedEval, updatedTopology, result.ledger);
      await api.asApp().requestJira(route`/rest/api/3/issue/${order.jiraIssueKey}/comment`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ body: adfBody })
      });
    } catch {
      // Best-effort Jira comment posting when running without live Jira issue
    }
  }

  return {
    ok: true,
    order,
    ledger: result.ledger,
    verification: result.verification
  };
}
