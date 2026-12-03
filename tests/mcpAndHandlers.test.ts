import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildInitialLedgers, cloneOrders } from '../src/data/fixtures';
import { dispatchMcpTool } from '../src/engine/mcpWorkbench';
import {
  auditSwitchingOrderAction,
  inspectNercCipRadarAction,
  recordDispatchClearanceAction,
  simulateGridOutagePlanAction
} from '../src/handlers/rovoActions';

describe('GridGuard Rovo Actions & MCP Server Workbench', () => {
  it('dispatches audit-switching-order with 5-step reasoning trace and Atlassian citations', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const res = dispatchMcpTool('audit-switching-order', { orderOrIssueKey: 'GRID-401' }, { orders, ledgers });

    assert.equal(res.ok, true);
    assert.equal(res.tool, 'audit-switching-order');
    assert.equal(res.reasoningTrace.length, 5);
    assert.deepEqual(res.citations.jiraKeys, ['GRID-401']);
    assert.ok(res.citations.confluenceIds.includes('CONF-CIP-401'));
    assert.ok(res.citations.confluenceIds.includes('CONF-LOTO-401'));
    assert.ok(res.citations.teamworkGraphNodes.includes('tg:substation:alpha-7-230kv'));
  });

  it('dispatches simulate-grid-outage-plan and unblocks GRID-401 to 100/100 CLEARED_TO_SWITCH', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const res = dispatchMcpTool(
      'simulate-grid-outage-plan',
      {
        orderOrIssueKey: 'GRID-401',
        applyRelayBaselinePatch: true,
        transferFeederToTieBreaker: true,
        restoreScadaAndAckAlarms: true,
        clearLotoTagsAndGrounds: true,
        shiftOutageOffPeakWindow: true,
        grantDispatchQuorum: true
      },
      { orders, ledgers }
    );

    assert.equal(res.ok, true);
    const payload = res.data as {
      simulated: { verdict: string; overallScore: number };
      scoreDelta: number;
    };
    assert.equal(payload.simulated.verdict, 'CLEARED_TO_SWITCH');
    assert.equal(payload.simulated.overallScore, 100);
    assert.ok(payload.scoreDelta > 70);
  });

  it('dispatches inspect-nerc-cip-radar sorted by tightest NERC CIP 35-day patch deadline', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const res = dispatchMcpTool('inspect-nerc-cip-radar', { projectOrRegionKey: 'GRID' }, { orders, ledgers });

    assert.equal(res.ok, true);
    const data = res.data as {
      blockedCount: number;
      orders: Array<{ orderId: string; daysRemainingIn35DayPatchWindow: number }>;
    };
    assert.equal(data.orders.length, 4);
    assert.equal(data.orders[0].orderId, 'GRID-401');
    assert.equal(data.orders[1].orderId, 'GRID-412');
    assert.equal(data.blockedCount, 2);
  });

  it('filters inspect-nerc-cip-radar by verdictFilter', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const res = dispatchMcpTool(
      'inspect-nerc-cip-radar',
      { projectOrRegionKey: 'GRID', verdictFilter: 'CLEARED_TO_SWITCH' },
      { orders, ledgers }
    );

    const data = res.data as { orders: Array<{ orderId: string }> };
    assert.equal(data.orders.length, 1);
    assert.equal(data.orders[0].orderId, 'GRID-419');
  });

  it('matches inspect-nerc-cip-radar by voltage class and respects maxRecords', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const res = dispatchMcpTool(
      'inspect-nerc-cip-radar',
      { projectOrRegionKey: '500kV', maxRecords: 1 },
      { orders, ledgers }
    );

    const data = res.data as { orders: Array<{ orderId: string }> };
    assert.equal(data.orders.length, 1);
    assert.equal(data.orders[0].orderId, 'GRID-412');
  });

  it('rejects record-dispatch-clearance when Field Originator attempts self-approval', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const res = dispatchMcpTool(
      'record-dispatch-clearance',
      {
        orderOrIssueKey: 'GRID-419',
        verdict: 'CLEARED_TO_SWITCH',
        approverId: 'usr-field-hanna',
        approverName: 'Hanna Kowalski',
        approverRole: 'Field Switching Originator',
        rationale: 'Originator attempting unauthorized re-energization.'
      },
      { orders, ledgers }
    );

    assert.equal(res.ok, false);
    assert.ok(res.error?.includes('Anti-Originator Self-Approval Guard'));
  });

  it('persists record-dispatch-clearance in memory context when independent Safety Officer signs valid order', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const res = dispatchMcpTool(
      'record-dispatch-clearance',
      {
        orderOrIssueKey: 'GRID-419',
        verdict: 'CLEARED_TO_SWITCH',
        approverId: 'usr-safe-rachel',
        approverName: 'Rachel Lindqvist',
        approverRole: 'Safety Officer',
        rationale: 'Confirmed Cap-115-2 ground clearance and zero LOTO tags.'
      },
      { orders, ledgers, nowIso: '2026-12-03T06:00:00Z' }
    );

    assert.equal(res.ok, true);
    assert.equal(ledgers['GRID-419'].length, 2);
  });

  it('executes all 4 Rovo action handlers cleanly with Forge event envelopes', async () => {
    const auditRes = await auditSwitchingOrderAction({ payload: { orderOrIssueKey: 'GRID-401' } });
    assert.equal(auditRes.ok, true);
    assert.equal(auditRes.tool, 'audit-switching-order');

    const simRes = await simulateGridOutagePlanAction({
      payload: { orderOrIssueKey: 'GRID-408', grantDispatchQuorum: true }
    });
    assert.equal(simRes.ok, true);
    assert.equal(simRes.tool, 'simulate-grid-outage-plan');

    const radarRes = await inspectNercCipRadarAction({
      payload: { projectOrRegionKey: 'GRID', maxRecords: 2 }
    });
    assert.equal(radarRes.ok, true);
    const radarData = radarRes.data as { orders: unknown[] };
    assert.equal(radarData.orders.length, 2);

    const blockedClearance = await recordDispatchClearanceAction({
      payload: {
        orderOrIssueKey: 'GRID-401',
        verdict: 'CLEARED_TO_SWITCH',
        approverId: 'usr-field-marcus',
        approverName: 'Marcus Chen',
        approverRole: 'Field Switching Originator',
        rationale: 'Self-approval attempt from Rovo action handler.'
      }
    });
    assert.equal(blockedClearance.ok, false);
  });

  it('returns populated WorkspaceState from buildForgeWorkspaceState fallback', async () => {
    const { buildForgeWorkspaceState } = await import('../src/services/forgeDataService');
    const ws = await buildForgeWorkspaceState({ orderOrIssueKey: 'GRID-408' });
    assert.equal(ws.activeOrderId, 'GRID-408');
    assert.equal(ws.orders.length, 4);
    assert.ok(ws.evaluations['GRID-408']);
    assert.ok(ws.topologies['GRID-408']);
  });

  it('persists dispatch clearance via persistDispatchClearance on valid order', async () => {
    const { persistDispatchClearance } = await import('../src/services/forgeDataService');
    const res = await persistDispatchClearance({
      orderOrIssueKey: 'GRID-419',
      verdict: 'CLEARED_TO_SWITCH',
      approverId: 'usr-disp-kieran',
      approverName: 'Kieran Patel',
      approverRole: 'System Operator',
      rationale: 'Verified off-peak WECC-NORTH reserve slack and breaker status.',
      postJiraComment: false
    });
    assert.equal(res.ok, true);
    assert.equal(res.verification.valid, true);
  });
});
