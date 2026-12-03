import {
  buildInitialLedgers,
  cloneOrders,
  findOrderByKeyOrId
} from '../../src/data/fixtures';
import {
  exportSwitchingPacketAdf,
  exportSwitchingPacketMarkdown,
  verifyLedgerChain
} from '../../src/engine/dispatchLedger';
import { dispatchMcpTool } from '../../src/engine/mcpWorkbench';
import { simulateGridOutagePlan } from '../../src/engine/outageSimulator';
import { analyzeSubstationTopology } from '../../src/engine/substationTopology';
import { evaluateSwitchingOrder } from '../../src/engine/switchingEngine';
import type {
  DispatchLedgerEntry,
  LedgerVerificationResult,
  McpToolExecutionResult,
  McpToolName,
  OutageSimulationResult,
  SubstationTopologyAnalysis,
  SwitchingEvaluation,
  SwitchingOrderRecord,
  SwitchingVerdict,
  WhatIfOutagePlanInput,
  WorkspaceState
} from '../../src/types';

class StandaloneGridGuardStore {
  orders: SwitchingOrderRecord[] = cloneOrders();
  ledgers: Record<string, DispatchLedgerEntry[]> = buildInitialLedgers(this.orders);

  getWorkspaceState(orderOrIssueKey?: string): WorkspaceState {
    const active = findOrderByKeyOrId(this.orders, orderOrIssueKey ?? 'GRID-401');
    const evaluations: Record<string, SwitchingEvaluation> = {};
    const topologies: Record<string, SubstationTopologyAnalysis> = {};
    const ledgerVerifications: Record<string, LedgerVerificationResult> = {};

    for (const order of this.orders) {
      const ledger = this.ledgers[order.orderId] ?? [];
      const ev = evaluateSwitchingOrder(order, ledger);
      evaluations[order.orderId] = ev;
      topologies[order.orderId] = analyzeSubstationTopology(order, ev);
      ledgerVerifications[order.orderId] = verifyLedgerChain(ledger);
    }

    return {
      mode: 'standalone-demo',
      activeOrderId: active.orderId,
      activeIssueKey: null,
      activeProjectKey: null,
      orders: this.orders,
      evaluations,
      topologies,
      ledgers: this.ledgers,
      ledgerVerifications
    };
  }
}

type BridgeModule = typeof import('@forge/bridge');
let bridgeModulePromise: Promise<BridgeModule> | null = null;

function hasForgeBridge(): boolean {
  const g = globalThis as { __bridge?: { callBridge?: unknown } };
  return Boolean(g.__bridge && g.__bridge.callBridge);
}

async function getBridge(): Promise<BridgeModule> {
  if (!bridgeModulePromise) {
    bridgeModulePromise = import('@forge/bridge');
  }
  return bridgeModulePromise;
}

const standaloneStore = new StandaloneGridGuardStore();
let isForgeHost: boolean | null = null;

async function detectForgeHost(): Promise<boolean> {
  if (isForgeHost !== null) return isForgeHost;
  try {
    if (!hasForgeBridge()) {
      isForgeHost = false;
      return false;
    }
    const bridge = await getBridge();
    const ctx = await Promise.race([
      bridge.view.getContext(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 650))
    ]);
    isForgeHost = Boolean(ctx && typeof ctx === 'object');
  } catch {
    isForgeHost = false;
  }
  return isForgeHost;
}

async function invokeForge<T>(fnKey: string, payload?: Record<string, unknown>): Promise<T> {
  const bridge = await getBridge();
  const res = await bridge.invoke<T>(fnKey, payload);
  if (res && typeof res === 'object' && 'body' in res) {
    return (res as unknown as { body: T }).body;
  }
  return res as T;
}

export async function fetchWorkspaceState(orderOrIssueKey?: string): Promise<WorkspaceState> {
  const forge = await detectForgeHost();
  if (forge) {
    try {
      return await invokeForge<WorkspaceState>('getWorkspaceState', { orderOrIssueKey });
    } catch {
      // Fall back cleanly if Forge resolver is unavailable
    }
  }
  return standaloneStore.getWorkspaceState(orderOrIssueKey);
}

export async function runOutagePlanSimulation(
  orderOrIssueKey: string,
  simulation: WhatIfOutagePlanInput
): Promise<OutageSimulationResult> {
  const forge = await detectForgeHost();
  if (forge) {
    try {
      return await invokeForge<OutageSimulationResult>('simulateOutagePlan', {
        orderOrIssueKey,
        simulation
      });
    } catch {
      // Fall back locally
    }
  }
  const order = findOrderByKeyOrId(standaloneStore.orders, orderOrIssueKey);
  const ledger = standaloneStore.ledgers[order.orderId] ?? [];
  return simulateGridOutagePlan(order, simulation, ledger);
}

export async function executeMcpToolCall(
  tool: McpToolName,
  args: Record<string, unknown>
): Promise<McpToolExecutionResult> {
  const forge = await detectForgeHost();
  if (forge) {
    try {
      return await invokeForge<McpToolExecutionResult>('runMcpTool', { tool, args });
    } catch {
      // Fall back locally
    }
  }
  return dispatchMcpTool(tool, args, {
    orders: standaloneStore.orders,
    ledgers: standaloneStore.ledgers,
    nowIso: new Date().toISOString()
  });
}

export async function submitDispatchClearance(payload: {
  orderOrIssueKey: string;
  verdict: SwitchingVerdict;
  approverId: string;
  approverName: string;
  approverRole?: string;
  rationale: string;
  postJiraComment: boolean;
}): Promise<{
  ok: boolean;
  error?: string;
  ledger: DispatchLedgerEntry[];
  verification: LedgerVerificationResult;
}> {
  const forge = await detectForgeHost();
  if (forge) {
    try {
      return await invokeForge<{
        ok: boolean;
        error?: string;
        ledger: DispatchLedgerEntry[];
        verification: LedgerVerificationResult;
      }>('recordClearance', payload);
    } catch {
      // Fall back locally
    }
  }
  const order = findOrderByKeyOrId(standaloneStore.orders, payload.orderOrIssueKey);
  const res = dispatchMcpTool(
    'record-dispatch-clearance',
    {
      orderOrIssueKey: order.orderId,
      verdict: payload.verdict,
      approverId: payload.approverId,
      approverName: payload.approverName,
      approverRole: payload.approverRole ?? 'Protection Engineer',
      rationale: payload.rationale
    },
    {
      orders: standaloneStore.orders,
      ledgers: standaloneStore.ledgers,
      nowIso: new Date().toISOString()
    }
  );
  const ledger = standaloneStore.ledgers[order.orderId] ?? [];
  return {
    ok: res.ok,
    error: res.error,
    ledger,
    verification: verifyLedgerChain(ledger)
  };
}

export async function generateSwitchingPacket(orderOrIssueKey: string): Promise<{
  orderId: string;
  markdown: string;
  adf: ReturnType<typeof exportSwitchingPacketAdf>;
}> {
  const forge = await detectForgeHost();
  if (forge) {
    try {
      return await invokeForge<{
        orderId: string;
        markdown: string;
        adf: ReturnType<typeof exportSwitchingPacketAdf>;
      }>('exportSwitchingPacket', { orderOrIssueKey });
    } catch {
      // Fall back locally
    }
  }
  const order = findOrderByKeyOrId(standaloneStore.orders, orderOrIssueKey);
  const ledger = standaloneStore.ledgers[order.orderId] ?? [];
  const evaluation = evaluateSwitchingOrder(order, ledger);
  const topology = analyzeSubstationTopology(order, evaluation);
  return {
    orderId: order.orderId,
    markdown: exportSwitchingPacketMarkdown(order, evaluation, topology, ledger),
    adf: exportSwitchingPacketAdf(order, evaluation, topology, ledger)
  };
}
