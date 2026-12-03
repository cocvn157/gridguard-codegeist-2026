import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';

import {
  tamperLedgerForDrill,
  verifyLedgerChain
} from '../../src/engine/dispatchLedger';
import { simulateGridOutagePlan } from '../../src/engine/outageSimulator';
import type {
  DispatchLedgerEntry,
  GateStatus,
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
import {
  executeMcpToolCall,
  fetchWorkspaceState,
  generateSwitchingPacket,
  runOutagePlanSimulation,
  submitDispatchClearance
} from './bridgeClient';

type TabKey = 'gates' | 'quorum' | 'radar';

interface AppState {
  workspace: WorkspaceState | null;
  activeTab: TabKey;
  selectedOrderId: string;
  simInput: WhatIfOutagePlanInput;
  simResult: OutageSimulationResult | null;
  radarFilter: 'ALL' | SwitchingVerdict;
  mcpTool: McpToolName;
  mcpResult: McpToolExecutionResult | null;
  approverId: string;
  signoffVerdict: SwitchingVerdict;
  signoffRationale: string;
  signoffPostJira: boolean;
  signoffFeedback: { ok: boolean; text: string } | null;
  tamperDrillActive: boolean;
  tamperedLedger: DispatchLedgerEntry[] | null;
  exportedFormat: 'markdown' | 'adf' | null;
  exportedText: string;
}

const state: AppState = {
  workspace: null,
  activeTab: 'gates',
  selectedOrderId: 'GRID-401',
  simInput: {},
  simResult: null,
  radarFilter: 'ALL',
  mcpTool: 'audit-switching-order',
  mcpResult: null,
  approverId: 'usr-prot-amara',
  signoffVerdict: 'CLEARED_TO_SWITCH',
  signoffRationale:
    'Verified CIP-007/010 relay baseline hash, N-1 feeder thermal margin below 92%, dual SCADA paths online, and zero active LOTO tags.',
  signoffPostJira: false,
  signoffFeedback: null,
  tamperDrillActive: false,
  tamperedLedger: null,
  exportedFormat: null,
  exportedText: ''
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function svgIcon(
  name:
    | 'bolt'
    | 'check'
    | 'alert'
    | 'x'
    | 'shield'
    | 'activity'
    | 'lock'
    | 'clock'
    | 'users'
    | 'terminal'
    | 'file'
    | 'gauge'
): string {
  const paths: Record<typeof name, string> = {
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert:
      '<path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/>',
    x: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    users:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    terminal: '<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/>',
    gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>'
  };
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

function statusPill(status: GateStatus): string {
  const icon = status === 'PASS' ? svgIcon('check') : status === 'WARN' ? svgIcon('alert') : svgIcon('x');
  return `<span class="verdict-pill status-${status}">${icon}<span>${status}</span></span>`;
}

function verdictLabel(verdict: SwitchingVerdict): string {
  if (verdict === 'CLEARED_TO_SWITCH') return 'Cleared to switch';
  if (verdict === 'HOLD_REVIEW') return 'Hold review';
  return 'Energize blocked';
}

function verdictPill(verdict: SwitchingVerdict): string {
  const icon =
    verdict === 'CLEARED_TO_SWITCH'
      ? svgIcon('check')
      : verdict === 'HOLD_REVIEW'
        ? svgIcon('alert')
        : svgIcon('x');
  return `<span class="verdict-pill verdict-${verdict}">${icon}<span>${verdictLabel(verdict)}</span></span>`;
}

function gateIcon(key: string): string {
  if (key === 'NERC_CIP_PATCH') return svgIcon('shield');
  if (key === 'N1_THERMAL_MARGIN') return svgIcon('gauge');
  if (key === 'SCADA_RTU_INTEGRITY') return svgIcon('activity');
  if (key === 'LOTO_CREW_ISOLATION') return svgIcon('lock');
  if (key === 'ISO_OUTAGE_WINDOW') return svgIcon('clock');
  return svgIcon('users');
}

function getActiveContext(): {
  order: SwitchingOrderRecord;
  evaluation: SwitchingEvaluation;
  topology: SubstationTopologyAnalysis;
  ledger: DispatchLedgerEntry[];
} | null {
  if (!state.workspace) return null;
  const order =
    state.workspace.orders.find((o) => o.orderId === state.selectedOrderId) ??
    state.workspace.orders[0];
  const evaluation = state.workspace.evaluations[order.orderId];
  const topology = state.workspace.topologies[order.orderId];
  const ledger = state.workspace.ledgers[order.orderId] ?? [];
  return { order, evaluation, topology, ledger };
}

function renderTopologySvg(topology: SubstationTopologyAnalysis): string {
  const nodeMap = new Map(topology.nodes.map((n) => [n.id, n]));
  const colorByStatus = {
    healthy: { stroke: '#047857', fill: '#ECFDF5', text: '#065F46' },
    warning: { stroke: '#B45309', fill: '#FFFBEB', text: '#92400E' },
    blocked: { stroke: '#B91C1C', fill: '#FEF2F2', text: '#991B1B' }
  };

  const edgeSvg = topology.edges
    .map((edge) => {
      const from = nodeMap.get(edge.from);
      const to = nodeMap.get(edge.to);
      if (!from || !to) return '';
      const x1 = from.x + 80;
      const y1 = from.y;
      const x2 = to.x - 80;
      const y2 = to.y;
      const mx = Math.round((x1 + x2) / 2);
      const my = Math.round((y1 + y2) / 2);
      const stroke = colorByStatus[edge.status].stroke;
      const labelW = Math.max(52, edge.label.length * 5.6 + 10);
      return `
        <path d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-dasharray="${edge.status === 'blocked' ? '4 3' : 'none'}" marker-end="url(#arrow-${edge.status})" />
        <rect x="${mx - labelW / 2}" y="${my - 15}" width="${labelW}" height="15" rx="4" fill="#F8FAFC" />
        <text x="${mx}" y="${my - 4}" text-anchor="middle" font-size="9.5" fill="#475569" font-family="IBM Plex Sans, sans-serif">${escapeHtml(edge.label)}</text>
      `;
    })
    .join('');

  const nodeSvg = topology.nodes
    .map((node) => {
      const c = colorByStatus[node.status];
      return `
        <g transform="translate(${node.x - 80}, ${node.y - 26})">
          <rect width="160" height="52" rx="10" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.4" />
          <text x="10" y="21" font-size="11.5" font-weight="600" fill="#0F172A" font-family="IBM Plex Sans, sans-serif">${escapeHtml(node.label)}</text>
          <text x="10" y="38" font-size="10" fill="${c.text}" font-family="IBM Plex Mono, monospace">${escapeHtml(node.meta)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 900 300" role="img" aria-label="Teamwork Graph substation bus, BES relay, LOTO crew and dispatch quorum topology">
      <defs>
        <marker id="arrow-healthy" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#047857" />
        </marker>
        <marker id="arrow-warning" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#B45309" />
        </marker>
        <marker id="arrow-blocked" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#B91C1C" />
        </marker>
      </defs>
      ${edgeSvg}
      ${nodeSvg}
    </svg>
  `;
}

function renderGatesTab(
  order: SwitchingOrderRecord,
  evaluation: SwitchingEvaluation,
  ledger: DispatchLedgerEntry[]
): string {
  const sim = state.simResult ?? simulateGridOutagePlan(order, state.simInput, ledger);

  const interlockBannerClass =
    evaluation.lotoHazardActive || evaluation.thermalOverloadRisk || evaluation.nercPatchOverdue
      ? 'clock-banner is-breach'
      : evaluation.verdict === 'CLEARED_TO_SWITCH'
        ? 'clock-banner is-safe'
        : 'clock-banner';

  const gatesHtml = evaluation.gates
    .map(
      (g) => `
      <div class="gate-card">
        <div class="gate-head">
          <div class="gate-title-wrap">
            <span class="gate-icon">${gateIcon(g.key)}</span>
            <span class="gate-name">${escapeHtml(g.label)}</span>
          </div>
          <div class="gate-score-group">
            <span class="gate-score tabular mono">${g.score}/${g.maxScore}</span>
            ${statusPill(g.status)}
          </div>
        </div>
        <p class="gate-summary">${escapeHtml(g.summary)}</p>
        <div class="gate-metrics-row">
          ${g.metrics.map((m) => `<span class="metric-chip tabular">${escapeHtml(m)}</span>`).join('')}
        </div>
        ${
          g.blockers.length > 0
            ? `<div class="blocker-note">${escapeHtml(g.blockers.join(' '))}</div>`
            : ''
        }
      </div>
    `
    )
    .join('');

  const lotoRows = order.loto.crewTags
    .map(
      (tag) => `
      <tr>
        <td><strong class="mono">${escapeHtml(tag.tagId)}</strong></td>
        <td>${escapeHtml(tag.holderName)}</td>
        <td>${escapeHtml(tag.equipment)}</td>
        <td>${tag.cleared ? statusPill('PASS') : statusPill('FAIL')}</td>
      </tr>
    `
    )
    .join('');

  const simThermalPct = Math.min(100, sim.simulatedOrder.contingency.pctRatedLoad);
  const simThermalColor =
    simThermalPct > sim.simulatedOrder.contingency.maxContinuousPct
      ? '#B91C1C'
      : simThermalPct >= 85
        ? '#B45309'
        : '#047857';

  return `
    <div class="workspace-grid">
      <div class="stack-col">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">6-Gate Substation Switching &amp; LOTO Sheet</h2>
              <p class="panel-subtitle">${escapeHtml(order.substationName)} (${escapeHtml(order.busName)}) — ${escapeHtml(order.summary)}</p>
            </div>
            ${verdictPill(evaluation.verdict)}
          </div>

          <div class="${interlockBannerClass}">
            <div>
              <strong>Physical &amp; Cyber Interlock Telemetry</strong>
              <div class="clock-metrics tabular">
                <span>CIP Window: <strong>${order.nercCip.daysRemainingIn35DayPatchWindow}d</strong></span>
                <span>N-1 Load: <strong>${order.contingency.pctRatedLoad.toFixed(1)}%</strong> / ${order.contingency.maxContinuousPct}%</span>
                <span>LOTO Tags: <strong>${order.loto.activeCrewLotoTags}</strong></span>
                <span>ISO Slack: <strong>${order.isoWindow.isoReserveSlackMw} MW</strong></span>
              </div>
            </div>
            <span class="mono">${escapeHtml(order.nercCip.baselinePageId)} · ${escapeHtml(order.loto.procedurePageId)}</span>
          </div>

          <div class="gate-list">${gatesHtml}</div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">LOTO Field Crew Tag &amp; Isolation Schedule</h2>
              <p class="panel-subtitle">Confluence Procedure ${escapeHtml(order.loto.procedurePageId)} — Lead: ${escapeHtml(order.loto.crewLeadName)}</p>
            </div>
            <span class="env-tag">${order.loto.groundSwitchesApplied ? 'Grounds Applied' : 'Grounds Missing'}</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tag ID</th>
                  <th>Crew Holder</th>
                  <th>Isolated Equipment</th>
                  <th>Clearance</th>
                </tr>
              </thead>
              <tbody>${lotoRows}</tbody>
            </table>
          </div>
        </section>
      </div>

      <div class="stack-col">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">What-If Switching &amp; Contingency Simulator</h2>
              <p class="panel-subtitle">Non-destructive grid modeling before releasing re-energization</p>
            </div>
          </div>

          <div class="sim-delta-card">
            <div class="sim-scores">
              <div>
                <div class="kpi-label">Simulated readiness score</div>
                <div class="sim-arrow tabular">
                  ${sim.baseline.overallScore}/100 &rarr; ${sim.simulated.overallScore}/100
                  <span class="mono">(${sim.scoreDelta >= 0 ? '+' : ''}${sim.scoreDelta})</span>
                </div>
              </div>
              ${verdictPill(sim.simulated.verdict)}
            </div>

            <div class="thermal-bar-wrap">
              <div class="thermal-bar-head tabular">
                <span>Simulated N-1 thermal load (${escapeHtml(sim.simulatedOrder.contingency.feederId)})</span>
                <span class="mono">${sim.simulatedOrder.contingency.pctRatedLoad.toFixed(1)}% / ${sim.simulatedOrder.contingency.maxContinuousPct}% max</span>
              </div>
              <div class="thermal-track">
                <div class="thermal-fill" style="width: ${simThermalPct}%; background-color: ${simThermalColor};"></div>
              </div>
            </div>

            <div class="kpi-meta" style="margin-top: 8px;">
              ${
                sim.newlyPassedGates.length > 0
                  ? `Newly cleared gates: ${escapeHtml(sim.newlyPassedGates.join(', '))}`
                  : 'Toggle engineering mitigations below to clear blocking substation gates.'
              }
            </div>
          </div>

          <div class="sim-controls">
            <label class="toggle-row">
              <span>
                <span class="toggle-label">Apply CIP-007/010 relay firmware baseline patch</span>
                <span class="toggle-hint">Aligns ${escapeHtml(order.nercCip.relayModel)} hash &amp; resets 35d window (+28d)</span>
              </span>
              <input type="checkbox" id="sim-patch" ${state.simInput.applyRelayBaselinePatch ? 'checked' : ''} />
            </label>

            <label class="toggle-row">
              <span>
                <span class="toggle-label">Transfer feeder load to spare tie-breaker</span>
                <span class="toggle-hint">Shifts ${escapeHtml(order.contingency.feederId)} onto ${escapeHtml(order.contingency.tieBreakerId)} (-15% N-1)</span>
              </span>
              <input type="checkbox" id="sim-tie" ${state.simInput.transferFeederToTieBreaker ? 'checked' : ''} />
            </label>

            <label class="toggle-row">
              <span>
                <span class="toggle-label">Restore dual SCADA paths &amp; clear breaker alarms</span>
                <span class="toggle-hint">Recovers DNP3 + IEC-61850 channels on ${escapeHtml(order.scada.rtuId)}</span>
              </span>
              <input type="checkbox" id="sim-scada" ${state.simInput.restoreScadaAndAckAlarms ? 'checked' : ''} />
            </label>

            <label class="toggle-row">
              <span>
                <span class="toggle-label">Reconcile LOTO crew tags &amp; verify ground switches</span>
                <span class="toggle-hint">Opens disconnects, applies protective grounds, clears active tags</span>
              </span>
              <input type="checkbox" id="sim-loto" ${state.simInput.clearLotoTagsAndGrounds ? 'checked' : ''} />
            </label>

            <label class="toggle-row">
              <span>
                <span class="toggle-label">Shift outage window off ISO peak load</span>
                <span class="toggle-hint">Adds +45 MW ${escapeHtml(order.isoWindow.isoRegion)} reserve slack &amp; clears bus overlap</span>
              </span>
              <input type="checkbox" id="sim-iso" ${state.simInput.shiftOutageOffPeakWindow ? 'checked' : ''} />
            </label>

            <label class="toggle-row">
              <span>
                <span class="toggle-label">Grant Protection + Operator + Safety quorum</span>
                <span class="toggle-hint">Independent 3-role control-room dispatch signoff</span>
              </span>
              <input type="checkbox" id="sim-quorum" ${state.simInput.grantDispatchQuorum ? 'checked' : ''} />
            </label>
          </div>

          <div class="btn-row">
            <button type="button" class="btn btn-primary" id="btn-sim-all">Apply full remediation</button>
            <button type="button" class="btn" id="btn-sim-reset">Reset simulation</button>
          </div>
        </section>
      </div>
    </div>
  `;
}

function renderQuorumTab(
  order: SwitchingOrderRecord,
  evaluation: SwitchingEvaluation,
  topology: SubstationTopologyAnalysis,
  ledger: DispatchLedgerEntry[]
): string {
  const activeLedger = state.tamperDrillActive ? (state.tamperedLedger ?? ledger) : ledger;
  const verification = verifyLedgerChain(activeLedger);

  const approverOptions = [
    {
      id: order.protectionEngineer.accountId,
      label: `${order.protectionEngineer.displayName} (${order.protectionEngineer.role})`
    },
    {
      id: order.systemOperator.accountId,
      label: `${order.systemOperator.displayName} (${order.systemOperator.role})`
    },
    {
      id: order.safetyOfficer.accountId,
      label: `${order.safetyOfficer.displayName} (${order.safetyOfficer.role})`
    },
    {
      id: order.originator.accountId,
      label: `${order.originator.displayName} (${order.originator.role} — Blocked Self-Approval)`
    }
  ];

  const ledgerRows =
    activeLedger.length === 0
      ? '<p class="panel-subtitle">No dispatch clearance entries recorded yet for this work order.</p>'
      : activeLedger
          .map(
            (entry) => `
          <div class="ledger-entry">
            <div class="ledger-head">
              <div>
                <strong>#${entry.seq} ${escapeHtml(entry.approverName)}</strong>
                <span class="env-tag">${escapeHtml(entry.approverRole)}</span>
              </div>
              ${verdictPill(entry.verdict)}
            </div>
            <p class="gate-summary">${escapeHtml(entry.rationale)}</p>
            <div class="hash-line mono">
              Score: ${entry.readinessScore}/100 | Prev: ${entry.prevHash.slice(0, 14)}... | Hash: ${entry.entryHash.slice(0, 20)}...
            </div>
          </div>
        `
          )
          .join('');

  return `
    <div class="stack-col" style="margin-top: 16px;">
      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Teamwork Graph Substation Bus, BES Asset &amp; Dispatch Quorum</h2>
            <p class="panel-subtitle">Cycle-free dependency graph (${topology.isAcyclic ? 'Acyclic DAG verified' : 'Cycle detected'}) linking Field Originator, BES Relay, LOTO Crew &amp; Control-Room Signoffs</p>
          </div>
          <span class="env-tag">${topology.quorumSatisfied ? '3/3 Dispatch Quorum Complete' : `Pending: ${topology.pendingQuorumRoles.join(', ') || 'None'}`}</span>
        </div>
        <div class="topology-wrap">${renderTopologySvg(topology)}</div>
      </section>

      <div class="workspace-grid" style="margin-top: 0;">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Record Control-Room Dispatch Clearance</h2>
              <p class="panel-subtitle">Enforces Anti-Originator Self-Approval Guard &amp; physical LOTO/N-1 interlocks</p>
            </div>
            <span class="mono">${escapeHtml(order.jiraIssueKey)}</span>
          </div>

          <div class="form-grid">
            <div class="field-group">
              <label class="field-label" for="signoff-approver">Approver identity</label>
              <select id="signoff-approver">
                ${approverOptions
                  .map(
                    (opt) =>
                      `<option value="${escapeHtml(opt.id)}" ${state.approverId === opt.id ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`
                  )
                  .join('')}
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="signoff-verdict">Clearance verdict</label>
              <select id="signoff-verdict">
                <option value="CLEARED_TO_SWITCH" ${state.signoffVerdict === 'CLEARED_TO_SWITCH' ? 'selected' : ''}>CLEARED_TO_SWITCH</option>
                <option value="HOLD_REVIEW" ${state.signoffVerdict === 'HOLD_REVIEW' ? 'selected' : ''}>HOLD_REVIEW</option>
                <option value="ENERGIZE_BLOCKED" ${state.signoffVerdict === 'ENERGIZE_BLOCKED' ? 'selected' : ''}>ENERGIZE_BLOCKED</option>
              </select>
            </div>

            <div class="field-group is-full">
              <label class="field-label" for="signoff-rationale">Verification rationale (CIP hash, N-1 MVA, LOTO tags)</label>
              <textarea id="signoff-rationale" rows="3">${escapeHtml(state.signoffRationale)}</textarea>
            </div>
          </div>

          <label class="toggle-row" style="margin-top: 12px;">
            <span>
              <span class="toggle-label">Post Jira ADF v1 switching packet comment</span>
              <span class="toggle-hint">Appends structured clearance summary to ${escapeHtml(order.jiraIssueKey)} when inside Jira</span>
            </span>
            <input type="checkbox" id="signoff-jira-comment" ${state.signoffPostJira ? 'checked' : ''} />
          </label>

          <div class="btn-row">
            <button type="button" class="btn btn-primary" id="btn-submit-signoff">Append SHA-256 clearance</button>
            <button type="button" class="btn" id="btn-export-md">Export Markdown packet</button>
            <button type="button" class="btn" id="btn-export-adf">Export Jira ADF v1 JSON</button>
          </div>

          ${
            state.signoffFeedback
              ? `<div class="feedback-banner ${state.signoffFeedback.ok ? 'is-ok' : 'is-error'}">${escapeHtml(state.signoffFeedback.text)}</div>`
              : ''
          }
          ${
            state.exportedFormat
              ? `<pre class="code-export">${escapeHtml(state.exportedText)}</pre>`
              : ''
          }
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">FIPS 180-4 SHA-256 Dispatch Ledger</h2>
              <p class="panel-subtitle">${escapeHtml(verification.message)}</p>
            </div>
            ${verification.valid ? statusPill('PASS') : statusPill('FAIL')}
          </div>

          <div class="btn-row" style="margin-top: 0;">
            ${
              state.tamperDrillActive
                ? '<button type="button" class="btn btn-primary" id="btn-restore-ledger">Restore verified ledger</button>'
                : '<button type="button" class="btn btn-danger" id="btn-tamper-drill">Run tamper detection drill</button>'
            }
          </div>

          <div class="ledger-list">${ledgerRows}</div>
          <div class="hash-line mono" style="margin-top: 12px;">
            Evaluation score: ${evaluation.overallScore}/100 | Chain head: ${verification.latestHash}
          </div>
        </section>
      </div>
    </div>
  `;
}

function renderRadarTab(order: SwitchingOrderRecord): string {
  if (!state.workspace) return '';
  const rows = state.workspace.orders
    .map((o) => {
      const ev = state.workspace!.evaluations[o.orderId];
      return { order: o, ev };
    })
    .filter((item) => (state.radarFilter === 'ALL' ? true : item.ev.verdict === state.radarFilter))
    .sort(
      (a, b) =>
        a.order.nercCip.daysRemainingIn35DayPatchWindow -
          b.order.nercCip.daysRemainingIn35DayPatchWindow ||
        b.order.contingency.pctRatedLoad - a.order.contingency.pctRatedLoad
    );

  const radarRowsHtml = rows
    .map(
      ({ order: o, ev }) => `
      <tr>
        <td>
          <strong class="mono">${escapeHtml(o.jiraIssueKey)}</strong>
          <div class="panel-subtitle">${escapeHtml(o.voltageClass)} · ${escapeHtml(o.isoWindow.isoRegion)}</div>
        </td>
        <td>
          <strong>${escapeHtml(o.substationName)}</strong>
          <div class="panel-subtitle">${escapeHtml(o.nercCip.relayModel)}</div>
        </td>
        <td class="tabular mono">${o.nercCip.daysRemainingIn35DayPatchWindow}d (${o.nercCip.openCriticalCveCount} CVE)</td>
        <td class="tabular mono">${o.contingency.pctRatedLoad.toFixed(1)}%</td>
        <td class="tabular mono">${o.loto.activeCrewLotoTags}</td>
        <td>${verdictPill(ev.verdict)}</td>
        <td>
          <button type="button" class="btn" data-open-order="${escapeHtml(o.orderId)}">Inspect</button>
        </td>
      </tr>
    `
    )
    .join('');

  const mcpHtml = state.mcpResult
    ? `
      <div class="feedback-banner ${state.mcpResult.ok ? 'is-ok' : 'is-error'}">
        <strong>${escapeHtml(state.mcpResult.tool)}</strong>: ${escapeHtml(state.mcpResult.summary)}
      </div>
      <ol class="trace-list">
        ${state.mcpResult.reasoningTrace.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}
      </ol>
      <div class="citations-row">
        ${state.mcpResult.citations.jiraKeys.map((k) => `<span class="metric-chip mono">Jira: ${escapeHtml(k)}</span>`).join('')}
        ${state.mcpResult.citations.confluenceIds.slice(0, 4).map((c) => `<span class="metric-chip mono">Confluence: ${escapeHtml(c)}</span>`).join('')}
        ${state.mcpResult.citations.teamworkGraphNodes.slice(0, 4).map((n) => `<span class="metric-chip mono">${escapeHtml(n)}</span>`).join('')}
      </div>
      <pre class="code-export">${escapeHtml(JSON.stringify(state.mcpResult.data, null, 2))}</pre>
    `
    : '<p class="panel-subtitle" style="margin-top: 10px;">Select a GridGuard MCP tool and click Run tool call to inspect live Rovo reasoning traces and Atlassian citations.</p>';

  return `
    <div class="stack-col" style="margin-top: 16px;">
      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Substation NERC CIP-007 &amp; N-1 Contingency Radar</h2>
            <p class="panel-subtitle">Prioritized by 35-day BES relay patch window urgency and N-1 thermal load percentage</p>
          </div>
          <div class="select-group">
            <label class="select-label" for="radar-filter">Verdict</label>
            <select id="radar-filter">
              <option value="ALL" ${state.radarFilter === 'ALL' ? 'selected' : ''}>All orders</option>
              <option value="ENERGIZE_BLOCKED" ${state.radarFilter === 'ENERGIZE_BLOCKED' ? 'selected' : ''}>Energize blocked</option>
              <option value="HOLD_REVIEW" ${state.radarFilter === 'HOLD_REVIEW' ? 'selected' : ''}>Hold review</option>
              <option value="CLEARED_TO_SWITCH" ${state.radarFilter === 'CLEARED_TO_SWITCH' ? 'selected' : ''}>Cleared to switch</option>
            </select>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Substation &amp; BES Relay</th>
                <th>CIP 35d Window</th>
                <th>N-1 Load</th>
                <th>LOTO Tags</th>
                <th>Verdict</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>${radarRowsHtml}</tbody>
          </table>
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">GridGuard Rovo &amp; MCP Server Workbench</h2>
            <p class="panel-subtitle">Invoke Forge rovo:mcp actions directly against active order ${escapeHtml(order.jiraIssueKey)}</p>
          </div>
          <span class="env-tag">rovo:mcp · 4 actions</span>
        </div>

        <div class="topbar-controls">
          <div class="select-group">
            <label class="select-label" for="mcp-tool-select">MCP Tool</label>
            <select id="mcp-tool-select">
              <option value="audit-switching-order" ${state.mcpTool === 'audit-switching-order' ? 'selected' : ''}>audit-switching-order</option>
              <option value="simulate-grid-outage-plan" ${state.mcpTool === 'simulate-grid-outage-plan' ? 'selected' : ''}>simulate-grid-outage-plan</option>
              <option value="inspect-nerc-cip-radar" ${state.mcpTool === 'inspect-nerc-cip-radar' ? 'selected' : ''}>inspect-nerc-cip-radar</option>
              <option value="record-dispatch-clearance" ${state.mcpTool === 'record-dispatch-clearance' ? 'selected' : ''}>record-dispatch-clearance</option>
            </select>
          </div>
          <button type="button" class="btn btn-primary" id="btn-run-mcp">Run tool call</button>
        </div>

        ${mcpHtml}
      </section>
    </div>
  `;
}

function render(): void {
  const root = document.getElementById('app');
  if (!root) return;

  const ctx = getActiveContext();
  if (!ctx || !state.workspace) {
    root.innerHTML = '<div class="app-shell"><div class="panel">Loading GridGuard substation control desk...</div></div>';
    return;
  }

  const { order, evaluation, topology, ledger } = ctx;

  const scoreClass =
    evaluation.verdict === 'CLEARED_TO_SWITCH'
      ? 'is-pass'
      : evaluation.verdict === 'HOLD_REVIEW'
        ? 'is-warn'
        : 'is-danger';

  const thermalClass =
    order.contingency.pctRatedLoad > order.contingency.maxContinuousPct
      ? 'is-danger'
      : order.contingency.pctRatedLoad >= 85
        ? 'is-warn'
        : 'is-pass';

  const lotoClass = order.loto.activeCrewLotoTags > 0 ? 'is-danger' : 'is-pass';

  root.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <div class="brand-group">
          <div class="brand-mark">${svgIcon('bolt')}</div>
          <div>
            <h1 class="brand-title">GridGuard Energy — Substation NERC CIP &amp; Switching Control Desk</h1>
            <p class="brand-subtitle">NERC CIP-007/010 relay patching, N-1 thermal contingency, LOTO crew isolation &amp; Teamwork Graph quorum</p>
          </div>
        </div>

        <div class="topbar-controls">
          <div class="select-group">
            <label class="select-label" for="order-selector">Work order</label>
            <select id="order-selector">
              ${state.workspace.orders
                .map(
                  (o) =>
                    `<option value="${escapeHtml(o.orderId)}" ${o.orderId === order.orderId ? 'selected' : ''}>${escapeHtml(o.jiraIssueKey)} · ${escapeHtml(o.substationName)} (${escapeHtml(o.voltageClass)})</option>`
                )
                .join('')}
            </select>
          </div>
          <span class="env-tag">${state.workspace.mode === 'forge-live' ? 'Forge Live' : 'Standalone Preview'}</span>
          ${verdictPill(evaluation.verdict)}
        </div>
      </header>

      <section class="kpi-strip" aria-label="Substation readiness metrics">
        <div class="kpi-card">
          <span class="kpi-label">Switching readiness score</span>
          <span class="kpi-value tabular ${scoreClass}">${evaluation.overallScore}/100</span>
          <span class="kpi-meta">${evaluation.blockerCount} blocker(s) · ${evaluation.warningCount} warning(s)</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">N-1 feeder thermal load</span>
          <span class="kpi-value tabular ${thermalClass}">${order.contingency.pctRatedLoad.toFixed(1)}%</span>
          <span class="kpi-meta">${escapeHtml(order.contingency.feederId)} (${order.contingency.mvaFlow}/${order.contingency.mvaLimit} MVA)</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Active LOTO crew tags</span>
          <span class="kpi-value tabular ${lotoClass}">${order.loto.activeCrewLotoTags}</span>
          <span class="kpi-meta">Grounds ${order.loto.groundSwitchesApplied ? 'applied' : 'missing'} · Lead ${escapeHtml(order.loto.crewLeadName)}</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">CIP-007 patch &amp; ISO reserve</span>
          <span class="kpi-value tabular">${order.nercCip.daysRemainingIn35DayPatchWindow}d · ${order.isoWindow.isoReserveSlackMw} MW</span>
          <span class="kpi-meta">${escapeHtml(order.nercCip.besImpactLevel)} BES · ${escapeHtml(order.isoWindow.isoRegion)}</span>
        </div>
      </section>

      <nav class="tab-bar" aria-label="Workspace sections">
        <button type="button" class="tab-btn ${state.activeTab === 'gates' ? 'is-active' : ''}" data-tab="gates">
          ${svgIcon('shield')}
          <span>Switching &amp; Simulator</span>
        </button>
        <button type="button" class="tab-btn ${state.activeTab === 'quorum' ? 'is-active' : ''}" data-tab="quorum">
          ${svgIcon('users')}
          <span>Topology &amp; Dispatch Ledger</span>
        </button>
        <button type="button" class="tab-btn ${state.activeTab === 'radar' ? 'is-active' : ''}" data-tab="radar">
          ${svgIcon('terminal')}
          <span>NERC CIP Radar &amp; MCP</span>
        </button>
      </nav>

      <main>
        ${
          state.activeTab === 'gates'
            ? renderGatesTab(order, evaluation, ledger)
            : state.activeTab === 'quorum'
              ? renderQuorumTab(order, evaluation, topology, ledger)
              : renderRadarTab(order)
        }
      </main>
    </div>
  `;

  bindEvents(order);
}

async function refreshSimulation(orderId: string): Promise<void> {
  state.simResult = await runOutagePlanSimulation(orderId, state.simInput);
  render();
}

function bindEvents(order: SwitchingOrderRecord): void {
  document.getElementById('order-selector')?.addEventListener('change', async (e) => {
    const target = e.target as HTMLSelectElement;
    state.selectedOrderId = target.value;
    state.simInput = {};
    state.simResult = null;
    state.signoffFeedback = null;
    state.tamperDrillActive = false;
    state.tamperedLedger = null;
    state.exportedFormat = null;
    state.exportedText = '';
    const nextOrder = state.workspace?.orders.find((o) => o.orderId === state.selectedOrderId);
    if (nextOrder) {
      state.approverId = nextOrder.protectionEngineer.accountId;
    }
    state.workspace = await fetchWorkspaceState(state.selectedOrderId);
    render();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = (btn.dataset.tab as TabKey) ?? 'gates';
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-open-order]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const orderId = btn.dataset.openOrder;
      if (!orderId) return;
      state.selectedOrderId = orderId;
      state.activeTab = 'gates';
      state.simInput = {};
      state.simResult = null;
      state.workspace = await fetchWorkspaceState(orderId);
      render();
    });
  });

  // Simulator controls
  document.getElementById('sim-patch')?.addEventListener('change', (e) => {
    state.simInput.applyRelayBaselinePatch = (e.target as HTMLInputElement).checked;
    void refreshSimulation(order.orderId);
  });
  document.getElementById('sim-tie')?.addEventListener('change', (e) => {
    state.simInput.transferFeederToTieBreaker = (e.target as HTMLInputElement).checked;
    void refreshSimulation(order.orderId);
  });
  document.getElementById('sim-scada')?.addEventListener('change', (e) => {
    state.simInput.restoreScadaAndAckAlarms = (e.target as HTMLInputElement).checked;
    void refreshSimulation(order.orderId);
  });
  document.getElementById('sim-loto')?.addEventListener('change', (e) => {
    state.simInput.clearLotoTagsAndGrounds = (e.target as HTMLInputElement).checked;
    void refreshSimulation(order.orderId);
  });
  document.getElementById('sim-iso')?.addEventListener('change', (e) => {
    state.simInput.shiftOutageOffPeakWindow = (e.target as HTMLInputElement).checked;
    void refreshSimulation(order.orderId);
  });
  document.getElementById('sim-quorum')?.addEventListener('change', (e) => {
    state.simInput.grantDispatchQuorum = (e.target as HTMLInputElement).checked;
    void refreshSimulation(order.orderId);
  });

  document.getElementById('btn-sim-all')?.addEventListener('click', () => {
    state.simInput = {
      applyRelayBaselinePatch: true,
      transferFeederToTieBreaker: true,
      restoreScadaAndAckAlarms: true,
      clearLotoTagsAndGrounds: true,
      shiftOutageOffPeakWindow: true,
      grantDispatchQuorum: true
    };
    void refreshSimulation(order.orderId);
  });

  document.getElementById('btn-sim-reset')?.addEventListener('click', () => {
    state.simInput = {};
    state.simResult = null;
    render();
  });

  // Dispatch Quorum & Ledger controls
  document.getElementById('signoff-approver')?.addEventListener('change', (e) => {
    state.approverId = (e.target as HTMLSelectElement).value;
  });
  document.getElementById('signoff-verdict')?.addEventListener('change', (e) => {
    state.signoffVerdict = (e.target as HTMLSelectElement).value as SwitchingVerdict;
  });
  document.getElementById('signoff-rationale')?.addEventListener('input', (e) => {
    state.signoffRationale = (e.target as HTMLTextAreaElement).value;
  });
  document.getElementById('signoff-jira-comment')?.addEventListener('change', (e) => {
    state.signoffPostJira = (e.target as HTMLInputElement).checked;
  });

  document.getElementById('btn-submit-signoff')?.addEventListener('click', async () => {
    const candidates = [
      order.protectionEngineer,
      order.systemOperator,
      order.safetyOfficer,
      order.originator
    ];
    const picked = candidates.find((c) => c.accountId === state.approverId) ?? order.protectionEngineer;
    const res = await submitDispatchClearance({
      orderOrIssueKey: order.orderId,
      verdict: state.signoffVerdict,
      approverId: picked.accountId,
      approverName: picked.displayName,
      approverRole: picked.role,
      rationale: state.signoffRationale,
      postJiraComment: state.signoffPostJira
    });
    if (res.ok) {
      state.signoffFeedback = {
        ok: true,
        text: `Recorded SHA-256 dispatch clearance #${res.ledger.length} (${res.verification.latestHash.slice(0, 16)}...).`
      };
      state.tamperDrillActive = false;
      state.tamperedLedger = null;
      state.workspace = await fetchWorkspaceState(order.orderId);
    } else {
      state.signoffFeedback = {
        ok: false,
        text: res.error ?? 'Dispatch clearance rejected.'
      };
    }
    render();
  });

  document.getElementById('btn-tamper-drill')?.addEventListener('click', () => {
    const currentLedger = state.workspace?.ledgers[order.orderId] ?? [];
    state.tamperedLedger = tamperLedgerForDrill(currentLedger);
    state.tamperDrillActive = true;
    render();
  });

  document.getElementById('btn-restore-ledger')?.addEventListener('click', () => {
    state.tamperDrillActive = false;
    state.tamperedLedger = null;
    render();
  });

  document.getElementById('btn-export-md')?.addEventListener('click', async () => {
    const pkt = await generateSwitchingPacket(order.orderId);
    state.exportedFormat = 'markdown';
    state.exportedText = pkt.markdown;
    render();
  });

  document.getElementById('btn-export-adf')?.addEventListener('click', async () => {
    const pkt = await generateSwitchingPacket(order.orderId);
    state.exportedFormat = 'adf';
    state.exportedText = JSON.stringify(pkt.adf, null, 2);
    render();
  });

  // Radar & MCP Workbench
  document.getElementById('radar-filter')?.addEventListener('change', (e) => {
    state.radarFilter = (e.target as HTMLSelectElement).value as 'ALL' | SwitchingVerdict;
    render();
  });

  document.getElementById('mcp-tool-select')?.addEventListener('change', (e) => {
    state.mcpTool = (e.target as HTMLSelectElement).value as McpToolName;
  });

  document.getElementById('btn-run-mcp')?.addEventListener('click', async () => {
    let args: Record<string, unknown> = { orderOrIssueKey: order.orderId };
    if (state.mcpTool === 'simulate-grid-outage-plan') {
      args = {
        orderOrIssueKey: order.orderId,
        applyRelayBaselinePatch: true,
        transferFeederToTieBreaker: true,
        restoreScadaAndAckAlarms: true,
        clearLotoTagsAndGrounds: true,
        shiftOutageOffPeakWindow: true,
        grantDispatchQuorum: true
      };
    } else if (state.mcpTool === 'inspect-nerc-cip-radar') {
      args = { projectOrRegionKey: 'GRID', maxRecords: 10 };
    } else if (state.mcpTool === 'record-dispatch-clearance') {
      args = {
        orderOrIssueKey: order.orderId,
        verdict: 'HOLD_REVIEW',
        approverId: order.protectionEngineer.accountId,
        approverName: order.protectionEngineer.displayName,
        approverRole: order.protectionEngineer.role,
        rationale: 'Protection Engineer verified relay coordination settings pending LOTO tag clearance.'
      };
    }
    state.mcpResult = await executeMcpToolCall(state.mcpTool, args);
    state.workspace = await fetchWorkspaceState(order.orderId);
    render();
  });
}

async function bootstrap(): Promise<void> {
  state.workspace = await fetchWorkspaceState(state.selectedOrderId);
  const active = getActiveContext();
  if (active) {
    state.selectedOrderId = active.order.orderId;
    state.approverId = active.order.protectionEngineer.accountId;
  }
  render();
}

void bootstrap();
