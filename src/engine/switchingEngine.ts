import { verifyLedgerChain } from './dispatchLedger';
import type {
  DispatchLedgerEntry,
  GateResult,
  GateStatus,
  SwitchingEvaluation,
  SwitchingOrderRecord,
  SwitchingVerdict
} from '../types';

export function evaluateSwitchingOrder(
  order: SwitchingOrderRecord,
  ledger: DispatchLedgerEntry[] = []
): SwitchingEvaluation {
  const ledgerVerification = verifyLedgerChain(ledger);

  // Gate 1: NERC CIP-007 / CIP-010 Asset Patch & Firmware Baseline (max 18)
  const hashMatches = order.nercCip.firmwareBaselineHash === order.nercCip.approvedBaselineHash;
  const nercPatchOverdue =
    order.nercCip.daysRemainingIn35DayPatchWindow <= 0 ||
    !hashMatches ||
    !order.nercCip.nercCip010BaselineVerified ||
    order.nercCip.openCriticalCveCount > 0;

  let cipScore = 18;
  let cipStatus: GateStatus = 'PASS';
  const cipBlockers: string[] = [];

  if (!hashMatches || !order.nercCip.nercCip010BaselineVerified) {
    cipScore -= 8;
    cipStatus = 'FAIL';
    cipBlockers.push(
      `CIP-010 firmware baseline hash mismatch (${order.nercCip.firmwareBaselineHash} vs approved ${order.nercCip.approvedBaselineHash}).`
    );
  }
  if (order.nercCip.daysRemainingIn35DayPatchWindow <= 0) {
    cipScore -= 6;
    cipStatus = 'FAIL';
    cipBlockers.push(
      `NERC CIP-007 35-day security patch window expired (${order.nercCip.daysRemainingIn35DayPatchWindow}d remaining).`
    );
  } else if (order.nercCip.daysRemainingIn35DayPatchWindow <= 7) {
    cipScore -= 3;
    if (cipStatus === 'PASS') cipStatus = 'WARN';
  }
  if (order.nercCip.openCriticalCveCount > 0) {
    cipScore -= 4;
    cipStatus = 'FAIL';
    cipBlockers.push(
      `${order.nercCip.openCriticalCveCount} unmitigated critical BES relay CVE(s) remain open.`
    );
  }
  cipScore = Math.max(0, cipScore);

  const gateCip: GateResult = {
    key: 'NERC_CIP_PATCH',
    label: 'NERC CIP-007/010 Patch Baseline',
    status: cipStatus,
    score: cipScore,
    maxScore: 18,
    summary:
      cipStatus === 'PASS'
        ? `${order.nercCip.relayModel} (${order.nercCip.firmwareVersion}) matches approved CIP-010 hash with ${order.nercCip.daysRemainingIn35DayPatchWindow}d patch runway.`
        : `${order.nercCip.relayModel} failed CIP-007/010 baseline verification (${order.nercCip.daysRemainingIn35DayPatchWindow}d window, ${order.nercCip.openCriticalCveCount} CVE).`,
    metrics: [
      `BES: ${order.nercCip.besImpactLevel}`,
      `Hash: ${hashMatches ? 'MATCH' : 'MISMATCH'}`,
      `35d Window: ${order.nercCip.daysRemainingIn35DayPatchWindow}d`,
      `CVEs: ${order.nercCip.openCriticalCveCount}`
    ],
    blockers: cipBlockers
  };

  // Gate 2: Feeder Contingency & N-1 Thermal Margin (max 18)
  const thermalOverloadRisk =
    order.contingency.pctRatedLoad > order.contingency.maxContinuousPct ||
    order.contingency.contingencyOverloadLines > 0;

  let thermalScore = 18;
  let thermalStatus: GateStatus = 'PASS';
  const thermalBlockers: string[] = [];

  if (order.contingency.pctRatedLoad > order.contingency.maxContinuousPct) {
    thermalScore = Math.max(
      0,
      Math.round(18 - (order.contingency.pctRatedLoad - order.contingency.maxContinuousPct) * 2.5)
    );
    thermalStatus = 'FAIL';
    thermalBlockers.push(
      `N-1 contingency loads ${order.contingency.feederId} to ${order.contingency.pctRatedLoad.toFixed(1)}% (exceeds ${order.contingency.maxContinuousPct.toFixed(0)}% continuous limit).`
    );
  } else if (order.contingency.pctRatedLoad >= 85) {
    thermalScore = 13;
    thermalStatus = 'WARN';
  }
  if (order.contingency.contingencyOverloadLines > 0) {
    thermalScore = Math.min(thermalScore, 4);
    thermalStatus = 'FAIL';
    thermalBlockers.push(
      `${order.contingency.contingencyOverloadLines} adjacent transmission line(s) breach thermal rating under N-1.`
    );
  }

  const gateThermal: GateResult = {
    key: 'N1_THERMAL_MARGIN',
    label: 'N-1 Feeder Thermal Contingency',
    status: thermalStatus,
    score: thermalScore,
    maxScore: 18,
    summary:
      thermalStatus === 'PASS'
        ? `${order.contingency.feederId} holds ${order.contingency.pctRatedLoad.toFixed(1)}% N-1 loading (${order.contingency.mvaFlow}/${order.contingency.mvaLimit} MVA), safely below ${order.contingency.maxContinuousPct}% cap.`
        : `${order.contingency.feederId} N-1 contingency at ${order.contingency.pctRatedLoad.toFixed(1)}% rated load (${order.contingency.contingencyOverloadLines} overloaded line(s)).`,
    metrics: [
      `N-1 Load: ${order.contingency.pctRatedLoad.toFixed(1)}%`,
      `Max: ${order.contingency.maxContinuousPct.toFixed(0)}%`,
      `Flow: ${order.contingency.mvaFlow}/${order.contingency.mvaLimit} MVA`,
      `Overloads: ${order.contingency.contingencyOverloadLines}`
    ],
    blockers: thermalBlockers
  };

  // Gate 3: SCADA Telemetry & RTU Heartbeat Integrity (max 16)
  let scadaScore = 16;
  let scadaStatus: GateStatus = 'PASS';
  const scadaBlockers: string[] = [];

  if (!order.scada.primaryDnp3Online || !order.scada.secondaryIec61850Online) {
    scadaScore -= 8;
    scadaStatus = 'FAIL';
    scadaBlockers.push(
      `Redundant SCADA path degraded (DNP3: ${order.scada.primaryDnp3Online ? 'UP' : 'DOWN'}, IEC-61850: ${order.scada.secondaryIec61850Online ? 'UP' : 'DOWN'}).`
    );
  }
  if (order.scada.unacknowledgedBreakerAlarms > 0) {
    scadaScore -= 5;
    scadaStatus = 'FAIL';
    scadaBlockers.push(
      `${order.scada.unacknowledgedBreakerAlarms} unacknowledged breaker alarm(s): ${order.scada.alarmSummary}.`
    );
  }
  if (order.scada.rtuHeartbeatLatencyMs > 250) {
    scadaScore -= 3;
    if (scadaStatus === 'PASS') scadaStatus = 'WARN';
  }
  scadaScore = Math.max(0, scadaScore);

  const gateScada: GateResult = {
    key: 'SCADA_RTU_INTEGRITY',
    label: 'SCADA RTU & Breaker Telemetry',
    status: scadaStatus,
    score: scadaScore,
    maxScore: 16,
    summary:
      scadaStatus === 'PASS'
        ? `${order.scada.rtuId} dual DNP3/IEC-61850 paths online at ${order.scada.rtuHeartbeatLatencyMs}ms with 0 unacked alarms.`
        : `${order.scada.rtuId} telemetry degraded (${order.scada.unacknowledgedBreakerAlarms} unacked alarm(s), ${order.scada.rtuHeartbeatLatencyMs}ms latency).`,
    metrics: [
      `DNP3: ${order.scada.primaryDnp3Online ? 'ONLINE' : 'DOWN'}`,
      `IEC-61850: ${order.scada.secondaryIec61850Online ? 'ONLINE' : 'DOWN'}`,
      `Heartbeat: ${order.scada.rtuHeartbeatLatencyMs}ms`,
      `Alarms: ${order.scada.unacknowledgedBreakerAlarms}`
    ],
    blockers: scadaBlockers
  };

  // Gate 4: Lockout-Tagout (LOTO) Field Crew Isolation (max 18)
  const lotoHazardActive =
    !order.loto.upstreamDisconnectOpen ||
    !order.loto.downstreamDisconnectOpen ||
    !order.loto.groundSwitchesApplied ||
    order.loto.activeCrewLotoTags > 0;

  let lotoScore = 18;
  let lotoStatus: GateStatus = 'PASS';
  const lotoBlockers: string[] = [];

  if (!order.loto.upstreamDisconnectOpen || !order.loto.downstreamDisconnectOpen) {
    lotoScore -= 7;
    lotoStatus = 'FAIL';
    lotoBlockers.push('Upstream or downstream isolation disconnect blade is not verified open.');
  }
  if (!order.loto.groundSwitchesApplied) {
    lotoScore -= 5;
    lotoStatus = 'FAIL';
    lotoBlockers.push('Protective substation ground switches are not verified applied.');
  }
  if (order.loto.activeCrewLotoTags > 0) {
    lotoScore -= 6;
    lotoStatus = 'FAIL';
    lotoBlockers.push(
      `${order.loto.activeCrewLotoTags} active field crew LOTO tag(s) remain locked — re-energization strictly prohibited.`
    );
  }
  lotoScore = Math.max(0, lotoScore);

  const gateLoto: GateResult = {
    key: 'LOTO_CREW_ISOLATION',
    label: 'LOTO Field Crew Isolation',
    status: lotoStatus,
    score: lotoScore,
    maxScore: 18,
    summary:
      lotoStatus === 'PASS'
        ? `Disconnects open, grounds applied, and 0 active LOTO crew tags on ${order.loto.procedurePageId}.`
        : `${order.loto.activeCrewLotoTags} active LOTO tag(s) / ground verification incomplete on ${order.loto.procedurePageId}.`,
    metrics: [
      `Active Tags: ${order.loto.activeCrewLotoTags}`,
      `Grounds: ${order.loto.groundSwitchesApplied ? 'APPLIED' : 'OPEN'}`,
      `Blades: ${order.loto.upstreamDisconnectOpen && order.loto.downstreamDisconnectOpen ? 'OPEN' : 'CLOSED'}`,
      `Crew Lead: ${order.loto.crewLeadName}`
    ],
    blockers: lotoBlockers
  };

  // Gate 5: Regional ISO Outage Window & Reserve Slack (max 15)
  let isoScore = 15;
  let isoStatus: GateStatus = 'PASS';
  const isoBlockers: string[] = [];

  if (order.isoWindow.conflictingSwitchingOrders.length > 0) {
    isoScore -= 6;
    isoStatus = 'FAIL';
    const ids = order.isoWindow.conflictingSwitchingOrders.map((c) => c.orderId).join(', ');
    isoBlockers.push(`Overlaps shared bus switching order(s): ${ids}.`);
  }
  if (order.isoWindow.isPeakLoadWindow || order.isoWindow.isoReserveSlackMw < 0) {
    isoScore -= 6;
    isoStatus = 'FAIL';
    isoBlockers.push(
      `Scheduled inside ${order.isoWindow.isoRegion} peak-load window (${order.isoWindow.isoReserveSlackMw} MW reserve slack).`
    );
  } else if (order.isoWindow.isoReserveSlackMw < 35) {
    isoScore -= 4;
    if (isoStatus === 'PASS') isoStatus = 'WARN';
  }
  isoScore = Math.max(0, isoScore);

  const gateIso: GateResult = {
    key: 'ISO_OUTAGE_WINDOW',
    label: 'Regional ISO Outage Window',
    status: isoStatus,
    score: isoScore,
    maxScore: 15,
    summary:
      isoStatus === 'PASS'
        ? `${order.isoWindow.isoRegion} off-peak window (${order.isoWindow.windowLabel}) holds +${order.isoWindow.isoReserveSlackMw} MW reserve slack.`
        : `${order.isoWindow.isoRegion} window conflicts or lacks reserve (${order.isoWindow.isoReserveSlackMw} MW slack, ${order.isoWindow.conflictingSwitchingOrders.length} bus overlap).`,
    metrics: [
      `Region: ${order.isoWindow.isoRegion}`,
      `Slack: ${order.isoWindow.isoReserveSlackMw} MW`,
      `Peak: ${order.isoWindow.isPeakLoadWindow ? 'YES' : 'NO'}`,
      `Conflicts: ${order.isoWindow.conflictingSwitchingOrders.length}`
    ],
    blockers: isoBlockers
  };

  // Gate 6: Dual Control-Room Dispatch Quorum & Anti-Originator Guard (max 15)
  const signedRolesCount = [
    order.protectionEngineer.signedOff,
    order.systemOperator.signedOff,
    order.safetyOfficer.signedOff
  ].filter(Boolean).length;
  const quorumSatisfied = signedRolesCount === 3 && ledgerVerification.valid;
  const originatorSoloApprovalBlocked =
    order.originator.signedOff && signedRolesCount === 0;

  let quorumScore = signedRolesCount * 5;
  let quorumStatus: GateStatus = quorumSatisfied ? 'PASS' : signedRolesCount >= 1 ? 'WARN' : 'FAIL';
  const quorumBlockers: string[] = [];

  if (!ledgerVerification.valid) {
    quorumScore = 0;
    quorumStatus = 'FAIL';
    quorumBlockers.push(`SHA-256 dispatch ledger integrity failure: ${ledgerVerification.message}`);
  }
  if (!quorumSatisfied) {
    const missing: string[] = [];
    if (!order.protectionEngineer.signedOff) missing.push('Protection Engineer');
    if (!order.systemOperator.signedOff) missing.push('System Operator');
    if (!order.safetyOfficer.signedOff) missing.push('Safety Officer');
    if (missing.length > 0) {
      quorumBlockers.push(
        `Anti-Originator Guard active: requires independent signoff from ${missing.join(', ')}.`
      );
    }
  }

  const gateQuorum: GateResult = {
    key: 'DISPATCH_QUORUM',
    label: 'Dual Control-Room Quorum',
    status: quorumStatus,
    score: quorumScore,
    maxScore: 15,
    summary: quorumSatisfied
      ? `Independent Protection Engineer, System Operator, and Safety Officer quorum verified (${ledger.length} SHA-256 entry/entries).`
      : `${signedRolesCount}/3 independent control-room roles signed off; Field Originator solo-clearance blocked.`,
    metrics: [
      `Protection: ${order.protectionEngineer.signedOff ? 'SIGNED' : 'PENDING'}`,
      `Operator: ${order.systemOperator.signedOff ? 'SIGNED' : 'PENDING'}`,
      `Safety: ${order.safetyOfficer.signedOff ? 'SIGNED' : 'PENDING'}`,
      `Ledger: ${ledgerVerification.valid ? 'VALID' : 'TAMPERED'}`
    ],
    blockers: quorumBlockers
  };

  const gates = [gateCip, gateThermal, gateScada, gateLoto, gateIso, gateQuorum];
  const overallScore = gates.reduce((sum, g) => sum + g.score, 0);
  const blockerCount = gates.filter((g) => g.status === 'FAIL').length;
  const warningCount = gates.filter((g) => g.status === 'WARN').length;

  let verdict: SwitchingVerdict;
  if (
    lotoHazardActive ||
    nercPatchOverdue ||
    thermalOverloadRisk ||
    !ledgerVerification.valid ||
    blockerCount >= 2
  ) {
    verdict = 'ENERGIZE_BLOCKED';
  } else if (blockerCount === 0 && warningCount === 0 && overallScore >= 85 && quorumSatisfied) {
    verdict = 'CLEARED_TO_SWITCH';
  } else {
    verdict = 'HOLD_REVIEW';
  }

  return {
    orderId: order.orderId,
    jiraIssueKey: order.jiraIssueKey,
    overallScore,
    verdict,
    blockerCount,
    warningCount,
    nercPatchOverdue,
    thermalOverloadRisk,
    lotoHazardActive,
    quorumSatisfied,
    originatorSoloApprovalBlocked,
    gates,
    ledgerVerification
  };
}
