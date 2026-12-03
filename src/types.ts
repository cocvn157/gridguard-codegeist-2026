export type SwitchingVerdict = 'CLEARED_TO_SWITCH' | 'HOLD_REVIEW' | 'ENERGIZE_BLOCKED';
export type GateStatus = 'PASS' | 'WARN' | 'FAIL';

export type GateKey =
  | 'NERC_CIP_PATCH'
  | 'N1_THERMAL_MARGIN'
  | 'SCADA_RTU_INTEGRITY'
  | 'LOTO_CREW_ISOLATION'
  | 'ISO_OUTAGE_WINDOW'
  | 'DISPATCH_QUORUM';

export interface StakeholderRef {
  accountId: string;
  displayName: string;
  role: string;
  teamName: string;
  graphNodeId: string;
  signedOff: boolean;
}

export interface NercCipBaseline {
  besImpactLevel: 'HIGH' | 'MEDIUM';
  relayModel: string;
  firmwareVersion: string;
  firmwareBaselineHash: string;
  approvedBaselineHash: string;
  nercCip010BaselineVerified: boolean;
  daysRemainingIn35DayPatchWindow: number;
  openCriticalCveCount: number;
  baselinePageId: string;
}

export interface FeederContingency {
  feederId: string;
  contingencyLine: string;
  pctRatedLoad: number;
  maxContinuousPct: number;
  mvaFlow: number;
  mvaLimit: number;
  contingencyOverloadLines: number;
  tieBreakerAvailable: boolean;
  tieBreakerId: string;
}

export interface ScadaTelemetry {
  rtuId: string;
  primaryDnp3Online: boolean;
  secondaryIec61850Online: boolean;
  rtuHeartbeatLatencyMs: number;
  unacknowledgedBreakerAlarms: number;
  alarmSummary: string;
}

export interface LotoIsolationState {
  procedurePageId: string;
  upstreamDisconnectOpen: boolean;
  downstreamDisconnectOpen: boolean;
  groundSwitchesApplied: boolean;
  activeCrewLotoTags: number;
  crewLeadName: string;
  crewTags: Array<{
    tagId: string;
    holderName: string;
    equipment: string;
    cleared: boolean;
  }>;
}

export interface IsoOutageWindow {
  isoRegion: string;
  windowLabel: string;
  isPeakLoadWindow: boolean;
  isoReserveSlackMw: number;
  conflictingSwitchingOrders: Array<{
    orderId: string;
    busName: string;
    overlapMinutes: number;
  }>;
}

export interface SwitchingOrderRecord {
  orderId: string;
  jiraIssueKey: string;
  projectKey: string;
  substationName: string;
  substationGraphNodeId: string;
  voltageClass: string;
  busName: string;
  summary: string;
  originator: StakeholderRef;
  protectionEngineer: StakeholderRef;
  systemOperator: StakeholderRef;
  safetyOfficer: StakeholderRef;
  nercCip: NercCipBaseline;
  contingency: FeederContingency;
  scada: ScadaTelemetry;
  loto: LotoIsolationState;
  isoWindow: IsoOutageWindow;
}

export interface GateResult {
  key: GateKey;
  label: string;
  status: GateStatus;
  score: number;
  maxScore: number;
  summary: string;
  metrics: string[];
  blockers: string[];
}

export interface DispatchLedgerEntry {
  seq: number;
  timestampIso: string;
  orderId: string;
  jiraIssueKey: string;
  verdict: SwitchingVerdict;
  approverId: string;
  approverName: string;
  approverRole: string;
  rationale: string;
  readinessScore: number;
  prevHash: string;
  entryHash: string;
}

export interface LedgerVerificationResult {
  valid: boolean;
  entryCount: number;
  brokenAtSeq: number | null;
  latestHash: string;
  message: string;
}

export interface SwitchingEvaluation {
  orderId: string;
  jiraIssueKey: string;
  overallScore: number;
  verdict: SwitchingVerdict;
  blockerCount: number;
  warningCount: number;
  nercPatchOverdue: boolean;
  thermalOverloadRisk: boolean;
  lotoHazardActive: boolean;
  quorumSatisfied: boolean;
  originatorSoloApprovalBlocked: boolean;
  gates: GateResult[];
  ledgerVerification: LedgerVerificationResult;
}

export interface WhatIfOutagePlanInput {
  applyRelayBaselinePatch?: boolean;
  transferFeederToTieBreaker?: boolean;
  restoreScadaAndAckAlarms?: boolean;
  clearLotoTagsAndGrounds?: boolean;
  shiftOutageOffPeakWindow?: boolean;
  grantDispatchQuorum?: boolean;
}

export interface OutageSimulationResult {
  orderId: string;
  baseline: SwitchingEvaluation;
  simulated: SwitchingEvaluation;
  scoreDelta: number;
  newlyPassedGates: string[];
  appliedActions: string[];
  simulatedOrder: SwitchingOrderRecord;
}

export interface TopologyNode {
  id: string;
  label: string;
  kind: 'originator' | 'order' | 'asset' | 'loto' | 'approver';
  status: 'healthy' | 'warning' | 'blocked';
  meta: string;
  x: number;
  y: number;
}

export interface TopologyEdge {
  from: string;
  to: string;
  label: string;
  status: 'healthy' | 'warning' | 'blocked';
}

export interface SubstationTopologyAnalysis {
  orderId: string;
  isAcyclic: boolean;
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  pendingQuorumRoles: string[];
  activeLotoTags: number;
  quorumSatisfied: boolean;
}

export type McpToolName =
  | 'audit-switching-order'
  | 'simulate-grid-outage-plan'
  | 'inspect-nerc-cip-radar'
  | 'record-dispatch-clearance';

export interface McpToolExecutionResult {
  ok: boolean;
  tool: McpToolName;
  summary: string;
  reasoningTrace: string[];
  citations: {
    jiraKeys: string[];
    confluenceIds: string[];
    teamworkGraphNodes: string[];
  };
  data: unknown;
  error?: string;
}

export interface WorkspaceState {
  mode: 'forge-live' | 'standalone-demo';
  activeOrderId: string;
  activeIssueKey: string | null;
  activeProjectKey: string | null;
  orders: SwitchingOrderRecord[];
  evaluations: Record<string, SwitchingEvaluation>;
  topologies: Record<string, SubstationTopologyAnalysis>;
  ledgers: Record<string, DispatchLedgerEntry[]>;
  ledgerVerifications: Record<string, LedgerVerificationResult>;
}
