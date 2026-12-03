import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildInitialLedgers, cloneOrders, findOrderByKeyOrId } from '../src/data/fixtures';
import { simulateGridOutagePlan } from '../src/engine/outageSimulator';

describe('What-If Grid Outage & Contingency Simulator', () => {
  it('remediates GRID-401 from ENERGIZE_BLOCKED to 100/100 CLEARED_TO_SWITCH when all 6 mitigations apply', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-401');

    const sim = simulateGridOutagePlan(
      order,
      {
        applyRelayBaselinePatch: true,
        transferFeederToTieBreaker: true,
        restoreScadaAndAckAlarms: true,
        clearLotoTagsAndGrounds: true,
        shiftOutageOffPeakWindow: true,
        grantDispatchQuorum: true
      },
      ledgers[order.orderId]
    );

    assert.equal(sim.baseline.verdict, 'ENERGIZE_BLOCKED');
    assert.equal(sim.simulated.verdict, 'CLEARED_TO_SWITCH');
    assert.equal(sim.simulated.overallScore, 100);
    assert.ok(sim.scoreDelta > 70);
    assert.equal(sim.newlyPassedGates.length, 6);
  });

  it('does not mutate the original SwitchingOrderRecord in memory', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const origLoad = order.contingency.pctRatedLoad;
    const origTags = order.loto.activeCrewLotoTags;

    simulateGridOutagePlan(order, {
      transferFeederToTieBreaker: true,
      clearLotoTagsAndGrounds: true
    });

    assert.equal(order.contingency.pctRatedLoad, origLoad);
    assert.equal(order.loto.activeCrewLotoTags, origTags);
  });

  it('reduces N-1 feeder thermal load by 15% and clears overload lines on tie-breaker transfer', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const sim = simulateGridOutagePlan(order, { transferFeederToTieBreaker: true });

    assert.equal(sim.simulatedOrder.contingency.pctRatedLoad, 82.4);
    assert.equal(sim.simulatedOrder.contingency.contingencyOverloadLines, 0);
    assert.ok(sim.newlyPassedGates.includes('N-1 Feeder Thermal Contingency'));
  });

  it('applies CIP-007/010 baseline hash and clears critical CVEs when patching relay', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-412');
    const sim = simulateGridOutagePlan(order, { applyRelayBaselinePatch: true });

    assert.equal(
      sim.simulatedOrder.nercCip.firmwareBaselineHash,
      sim.simulatedOrder.nercCip.approvedBaselineHash
    );
    assert.equal(sim.simulatedOrder.nercCip.openCriticalCveCount, 0);
    assert.ok(sim.simulatedOrder.nercCip.daysRemainingIn35DayPatchWindow >= 28);
  });

  it('restores dual DNP3/IEC-61850 paths and clears unacked alarms cleanly', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const sim = simulateGridOutagePlan(order, { restoreScadaAndAckAlarms: true });

    assert.equal(sim.simulatedOrder.scada.primaryDnp3Online, true);
    assert.equal(sim.simulatedOrder.scada.secondaryIec61850Online, true);
    assert.equal(sim.simulatedOrder.scada.unacknowledgedBreakerAlarms, 0);
    assert.ok(sim.newlyPassedGates.includes('SCADA RTU & Breaker Telemetry'));
  });

  it('clears all LOTO crew tags and applies ground switches', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const sim = simulateGridOutagePlan(order, { clearLotoTagsAndGrounds: true });

    assert.equal(sim.simulatedOrder.loto.activeCrewLotoTags, 0);
    assert.equal(sim.simulatedOrder.loto.groundSwitchesApplied, true);
    assert.ok(sim.simulatedOrder.loto.crewTags.every((t) => t.cleared));
  });

  it('shifts outage off peak load, clears bus conflicts, and raises ISO reserve slack', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const sim = simulateGridOutagePlan(order, { shiftOutageOffPeakWindow: true });

    assert.equal(sim.simulatedOrder.isoWindow.isPeakLoadWindow, false);
    assert.equal(sim.simulatedOrder.isoWindow.conflictingSwitchingOrders.length, 0);
    assert.ok(sim.simulatedOrder.isoWindow.isoReserveSlackMw >= 35);
  });

  it('unblocks GRID-408 from HOLD_REVIEW to CLEARED_TO_SWITCH with tie-breaker, off-peak shift, and quorum', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-408');
    const sim = simulateGridOutagePlan(
      order,
      {
        transferFeederToTieBreaker: true,
        shiftOutageOffPeakWindow: true,
        grantDispatchQuorum: true
      },
      ledgers[order.orderId]
    );

    assert.equal(sim.baseline.verdict, 'HOLD_REVIEW');
    assert.equal(sim.simulated.verdict, 'CLEARED_TO_SWITCH');
    assert.equal(sim.simulated.overallScore, 100);
  });

  it('returns zero scoreDelta and empty appliedActions when simulation input is empty', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const sim = simulateGridOutagePlan(order, {});

    assert.equal(sim.scoreDelta, 0);
    assert.equal(sim.appliedActions.length, 0);
    assert.equal(sim.newlyPassedGates.length, 0);
  });

  it('keeps verdict ENERGIZE_BLOCKED if LOTO tags remain active even with dispatch quorum granted', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const sim = simulateGridOutagePlan(order, {
      applyRelayBaselinePatch: true,
      transferFeederToTieBreaker: true,
      restoreScadaAndAckAlarms: true,
      shiftOutageOffPeakWindow: true,
      grantDispatchQuorum: true
    });

    assert.equal(sim.simulated.lotoHazardActive, true);
    assert.equal(sim.simulated.verdict, 'ENERGIZE_BLOCKED');
  });
});
