import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildInitialLedgers, cloneOrders, findOrderByKeyOrId } from '../src/data/fixtures';
import { evaluateSwitchingOrder } from '../src/engine/switchingEngine';

describe('Switching Engine (6-Gate Substation Readiness)', () => {
  it('blocks GRID-401 (Substation Alpha-7) as ENERGIZE_BLOCKED with all 6 gates failing', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const ev = evaluateSwitchingOrder(order, ledgers[order.orderId]);

    assert.equal(ev.verdict, 'ENERGIZE_BLOCKED');
    assert.equal(ev.blockerCount, 6);
    assert.equal(ev.nercPatchOverdue, true);
    assert.equal(ev.thermalOverloadRisk, true);
    assert.equal(ev.lotoHazardActive, true);
    assert.equal(ev.quorumSatisfied, false);
    assert.equal(ev.originatorSoloApprovalBlocked, true);
  });

  it('evaluates GRID-408 (Valley Creek 138kV) as HOLD_REVIEW when thermal & ISO slack warn and Safety Officer is pending', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-408');
    const ev = evaluateSwitchingOrder(order, ledgers[order.orderId]);

    assert.equal(ev.verdict, 'HOLD_REVIEW');
    assert.equal(ev.blockerCount, 0);
    assert.ok(ev.warningCount >= 2);
    assert.equal(ev.quorumSatisfied, false);
  });

  it('evaluates GRID-412 (Harbor 500kV GIS) as ENERGIZE_BLOCKED due to CIP-010 mismatch, N-1 overload, and LOTO tag', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-412');
    const ev = evaluateSwitchingOrder(order, ledgers[order.orderId]);

    assert.equal(ev.verdict, 'ENERGIZE_BLOCKED');
    assert.equal(ev.nercPatchOverdue, true);
    assert.equal(ev.thermalOverloadRisk, true);
    assert.equal(ev.lotoHazardActive, true);
  });

  it('evaluates GRID-419 (Northridge 115kV) as CLEARED_TO_SWITCH at 100/100', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-419');
    const ev = evaluateSwitchingOrder(order, ledgers[order.orderId]);

    assert.equal(ev.verdict, 'CLEARED_TO_SWITCH');
    assert.equal(ev.overallScore, 100);
    assert.equal(ev.blockerCount, 0);
    assert.equal(ev.warningCount, 0);
    assert.equal(ev.quorumSatisfied, true);
  });

  it('fails NERC_CIP_PATCH gate if openCriticalCveCount > 0 even when hash matches', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-419');
    order.nercCip.openCriticalCveCount = 1;
    const ev = evaluateSwitchingOrder(order, []);

    const gate = ev.gates.find((g) => g.key === 'NERC_CIP_PATCH');
    assert.equal(gate?.status, 'FAIL');
    assert.equal(ev.verdict, 'ENERGIZE_BLOCKED');
  });

  it('warns on NERC_CIP_PATCH when 35-day patch window has 5 days left and zero CVEs', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-419');
    order.nercCip.daysRemainingIn35DayPatchWindow = 5;
    const ev = evaluateSwitchingOrder(order, []);

    const gate = ev.gates.find((g) => g.key === 'NERC_CIP_PATCH');
    assert.equal(gate?.status, 'WARN');
    assert.equal(ev.verdict, 'HOLD_REVIEW');
  });

  it('blocks energization if N-1 feeder contingency exceeds 92% continuous thermal rating', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-419');
    order.contingency.pctRatedLoad = 92.5;
    const ev = evaluateSwitchingOrder(order, []);

    const gate = ev.gates.find((g) => g.key === 'N1_THERMAL_MARGIN');
    assert.equal(gate?.status, 'FAIL');
    assert.equal(ev.thermalOverloadRisk, true);
    assert.equal(ev.verdict, 'ENERGIZE_BLOCKED');
  });

  it('flags SCADA_RTU_INTEGRITY as FAIL when secondary IEC-61850 path goes down', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-419');
    order.scada.secondaryIec61850Online = false;
    const ev = evaluateSwitchingOrder(order, []);

    const gate = ev.gates.find((g) => g.key === 'SCADA_RTU_INTEGRITY');
    assert.equal(gate?.status, 'FAIL');
  });

  it('flags LOTO_CREW_ISOLATION as FAIL when groundSwitchesApplied is false', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-419');
    order.loto.groundSwitchesApplied = false;
    const ev = evaluateSwitchingOrder(order, []);

    assert.equal(ev.lotoHazardActive, true);
    assert.equal(ev.verdict, 'ENERGIZE_BLOCKED');
  });

  it('flags ISO_OUTAGE_WINDOW as FAIL when bus switching conflict exists', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-419');
    order.isoWindow.conflictingSwitchingOrders.push({
      orderId: 'GRID-422',
      busName: order.busName,
      overlapMinutes: 30
    });
    const ev = evaluateSwitchingOrder(order, []);

    const gate = ev.gates.find((g) => g.key === 'ISO_OUTAGE_WINDOW');
    assert.equal(gate?.status, 'FAIL');
  });

  it('blocks CLEARED_TO_SWITCH when ledger chain is tampered', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-419');
    const tampered = [{ ...ledgers[order.orderId][0], rationale: 'Tampered rationale override' }];
    const ev = evaluateSwitchingOrder(order, tampered);

    assert.equal(ev.ledgerVerification.valid, false);
    assert.equal(ev.verdict, 'ENERGIZE_BLOCKED');
  });

  it('findOrderByKeyOrId matches by substation substring and falls back cleanly', () => {
    const orders = cloneOrders();
    assert.equal(findOrderByKeyOrId(orders, 'Harbor').orderId, 'GRID-412');
    assert.equal(findOrderByKeyOrId(orders, 'UNKNOWN-999').orderId, 'GRID-401');
  });
});
