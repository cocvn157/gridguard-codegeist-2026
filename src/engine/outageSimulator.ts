import { evaluateSwitchingOrder } from './switchingEngine';
import type {
  DispatchLedgerEntry,
  OutageSimulationResult,
  SwitchingOrderRecord,
  WhatIfOutagePlanInput
} from '../types';

export function simulateGridOutagePlan(
  order: SwitchingOrderRecord,
  input: WhatIfOutagePlanInput,
  ledger: DispatchLedgerEntry[] = []
): OutageSimulationResult {
  const baseline = evaluateSwitchingOrder(order, ledger);
  const simulatedOrder: SwitchingOrderRecord = JSON.parse(
    JSON.stringify(order)
  ) as SwitchingOrderRecord;
  const appliedActions: string[] = [];

  if (input.applyRelayBaselinePatch) {
    simulatedOrder.nercCip.firmwareBaselineHash = simulatedOrder.nercCip.approvedBaselineHash;
    simulatedOrder.nercCip.nercCip010BaselineVerified = true;
    simulatedOrder.nercCip.daysRemainingIn35DayPatchWindow = Math.max(
      28,
      simulatedOrder.nercCip.daysRemainingIn35DayPatchWindow
    );
    simulatedOrder.nercCip.openCriticalCveCount = 0;
    appliedActions.push('Applied NERC CIP-007/010 relay firmware baseline patch (+28d window)');
  }

  if (input.transferFeederToTieBreaker) {
    const reducedPct = Math.max(58, Number((simulatedOrder.contingency.pctRatedLoad - 15.0).toFixed(1)));
    const ratio = reducedPct / Math.max(1, simulatedOrder.contingency.pctRatedLoad);
    simulatedOrder.contingency.pctRatedLoad = reducedPct;
    simulatedOrder.contingency.mvaFlow = Number((simulatedOrder.contingency.mvaFlow * ratio).toFixed(1));
    simulatedOrder.contingency.contingencyOverloadLines = 0;
    appliedActions.push(
      `Transferred feeder load to spare tie-breaker ${simulatedOrder.contingency.tieBreakerId} (${reducedPct}% N-1)`
    );
  }

  if (input.restoreScadaAndAckAlarms) {
    simulatedOrder.scada.primaryDnp3Online = true;
    simulatedOrder.scada.secondaryIec61850Online = true;
    simulatedOrder.scada.rtuHeartbeatLatencyMs = Math.min(
      110,
      simulatedOrder.scada.rtuHeartbeatLatencyMs
    );
    simulatedOrder.scada.unacknowledgedBreakerAlarms = 0;
    simulatedOrder.scada.alarmSummary = 'Dual DNP3/IEC-61850 telemetry verified and breaker alarms cleared';
    appliedActions.push('Restored redundant DNP3/IEC-61850 SCADA paths and acknowledged alarms');
  }

  if (input.clearLotoTagsAndGrounds) {
    simulatedOrder.loto.upstreamDisconnectOpen = true;
    simulatedOrder.loto.downstreamDisconnectOpen = true;
    simulatedOrder.loto.groundSwitchesApplied = true;
    simulatedOrder.loto.activeCrewLotoTags = 0;
    simulatedOrder.loto.crewTags = simulatedOrder.loto.crewTags.map((tag) => ({
      ...tag,
      cleared: true
    }));
    appliedActions.push('Verified disconnect blades, applied protective grounds, and cleared LOTO tags');
  }

  if (input.shiftOutageOffPeakWindow) {
    simulatedOrder.isoWindow.isPeakLoadWindow = false;
    simulatedOrder.isoWindow.isoReserveSlackMw = Math.max(
      48,
      simulatedOrder.isoWindow.isoReserveSlackMw + 45
    );
    simulatedOrder.isoWindow.conflictingSwitchingOrders = [];
    simulatedOrder.isoWindow.windowLabel = '01:30-04:30 Off-Peak Coordinated Window';
    appliedActions.push('Shifted outage to off-peak ISO window (+45 MW reserve slack, 0 bus conflicts)');
  }

  if (input.grantDispatchQuorum) {
    simulatedOrder.protectionEngineer.signedOff = true;
    simulatedOrder.systemOperator.signedOff = true;
    simulatedOrder.safetyOfficer.signedOff = true;
    appliedActions.push(
      'Granted independent Protection Engineer, System Operator, and Safety Officer quorum'
    );
  }

  const simulated = evaluateSwitchingOrder(simulatedOrder, ledger);
  const newlyPassedGates = simulated.gates
    .filter((simGate) => {
      const baseGate = baseline.gates.find((g) => g.key === simGate.key);
      return simGate.status === 'PASS' && baseGate && baseGate.status !== 'PASS';
    })
    .map((g) => g.label);

  return {
    orderId: order.orderId,
    baseline,
    simulated,
    scoreDelta: simulated.overallScore - baseline.overallScore,
    newlyPassedGates,
    appliedActions,
    simulatedOrder
  };
}
