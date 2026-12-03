import { computeSignoffHash, GENESIS_HASH } from '../engine/dispatchLedger';
import type { DispatchLedgerEntry, SwitchingOrderRecord } from '../types';

const INITIAL_ORDERS: SwitchingOrderRecord[] = [
  {
    orderId: 'GRID-401',
    jiraIssueKey: 'GRID-401',
    projectKey: 'GRID',
    substationName: 'Substation Alpha-7',
    substationGraphNodeId: 'tg:substation:alpha-7-230kv',
    voltageClass: '230kV',
    busName: '230kV Main Bus B',
    summary: 'SEL-421 protection relay security patch & Breaker 230-B2 re-energization',
    originator: {
      accountId: 'usr-field-marcus',
      displayName: 'Marcus Chen',
      role: 'Field Switching Originator',
      teamName: 'Substation Field Ops',
      graphNodeId: 'tg:user:marcus-chen',
      signedOff: true
    },
    protectionEngineer: {
      accountId: 'usr-prot-amara',
      displayName: 'Amara Okafor',
      role: 'Protection Engineer',
      teamName: 'Grid Protection Engineering',
      graphNodeId: 'tg:user:amara-okafor',
      signedOff: false
    },
    systemOperator: {
      accountId: 'usr-disp-kieran',
      displayName: 'Kieran Patel',
      role: 'System Operator',
      teamName: 'Transmission Control Desk',
      graphNodeId: 'tg:user:kieran-patel',
      signedOff: false
    },
    safetyOfficer: {
      accountId: 'usr-safe-rachel',
      displayName: 'Rachel Lindqvist',
      role: 'Safety Officer',
      teamName: 'High-Voltage LOTO Safety',
      graphNodeId: 'tg:user:rachel-lindqvist',
      signedOff: false
    },
    nercCip: {
      besImpactLevel: 'HIGH',
      relayModel: 'SEL-421-5 Distance Relay',
      firmwareVersion: 'R118-V1',
      firmwareBaselineHash: '9f8e7d6c5b4a3210',
      approvedBaselineHash: '4a7f2c9e1b8d3044',
      nercCip010BaselineVerified: false,
      daysRemainingIn35DayPatchWindow: -6,
      openCriticalCveCount: 2,
      baselinePageId: 'CONF-CIP-401'
    },
    contingency: {
      feederId: 'FDR-230-07B',
      contingencyLine: 'Alpha-7 to Oakridge 230kV Tie',
      pctRatedLoad: 97.4,
      maxContinuousPct: 92.0,
      mvaFlow: 389.6,
      mvaLimit: 400.0,
      contingencyOverloadLines: 2,
      tieBreakerAvailable: true,
      tieBreakerId: 'BK-230-TIE-2'
    },
    scada: {
      rtuId: 'RTU-ALPHA7-02',
      primaryDnp3Online: true,
      secondaryIec61850Online: false,
      rtuHeartbeatLatencyMs: 390,
      unacknowledgedBreakerAlarms: 3,
      alarmSummary: 'SF6 gas low-pressure pre-alarm & IEC-61850 GOOSE link down on Bay 2'
    },
    loto: {
      procedurePageId: 'CONF-LOTO-401',
      upstreamDisconnectOpen: true,
      downstreamDisconnectOpen: true,
      groundSwitchesApplied: false,
      activeCrewLotoTags: 2,
      crewLeadName: 'Devon Morales',
      crewTags: [
        {
          tagId: 'LOTO-A7-104',
          holderName: 'Devon Morales',
          equipment: 'Disconnect 230-D2A',
          cleared: false
        },
        {
          tagId: 'LOTO-A7-109',
          holderName: 'Tariq Hassan',
          equipment: 'Breaker 230-B2 Cabinet',
          cleared: false
        }
      ]
    },
    isoWindow: {
      isoRegion: 'WECC-NORTH',
      windowLabel: '16:00-19:00 Evening Ramp',
      isPeakLoadWindow: true,
      isoReserveSlackMw: -18,
      conflictingSwitchingOrders: [
        {
          orderId: 'GRID-399',
          busName: '230kV Main Bus B',
          overlapMinutes: 45
        }
      ]
    }
  },
  {
    orderId: 'GRID-408',
    jiraIssueKey: 'GRID-408',
    projectKey: 'GRID',
    substationName: 'Valley Creek Substation',
    substationGraphNodeId: 'tg:substation:valley-creek-138kv',
    voltageClass: '138kV',
    busName: '138kV Ring Bus Section 3',
    summary: 'ABB REL670 CIP-007 firmware roll-forward & Transformer T-4 LTC test',
    originator: {
      accountId: 'usr-field-hanna',
      displayName: 'Hanna Kowalski',
      role: 'Field Switching Originator',
      teamName: 'Substation Field Ops',
      graphNodeId: 'tg:user:hanna-kowalski',
      signedOff: true
    },
    protectionEngineer: {
      accountId: 'usr-prot-amara',
      displayName: 'Amara Okafor',
      role: 'Protection Engineer',
      teamName: 'Grid Protection Engineering',
      graphNodeId: 'tg:user:amara-okafor',
      signedOff: true
    },
    systemOperator: {
      accountId: 'usr-disp-kieran',
      displayName: 'Kieran Patel',
      role: 'System Operator',
      teamName: 'Transmission Control Desk',
      graphNodeId: 'tg:user:kieran-patel',
      signedOff: true
    },
    safetyOfficer: {
      accountId: 'usr-safe-rachel',
      displayName: 'Rachel Lindqvist',
      role: 'Safety Officer',
      teamName: 'High-Voltage LOTO Safety',
      graphNodeId: 'tg:user:rachel-lindqvist',
      signedOff: false
    },
    nercCip: {
      besImpactLevel: 'MEDIUM',
      relayModel: 'ABB REL670 Line Differential',
      firmwareVersion: '2.2.5.4',
      firmwareBaselineHash: '7c2e91b40d5a6f82',
      approvedBaselineHash: '7c2e91b40d5a6f82',
      nercCip010BaselineVerified: true,
      daysRemainingIn35DayPatchWindow: 11,
      openCriticalCveCount: 0,
      baselinePageId: 'CONF-CIP-408'
    },
    contingency: {
      feederId: 'FDR-138-04N',
      contingencyLine: 'Valley Creek to Eastgate 138kV',
      pctRatedLoad: 89.5,
      maxContinuousPct: 92.0,
      mvaFlow: 214.8,
      mvaLimit: 240.0,
      contingencyOverloadLines: 0,
      tieBreakerAvailable: true,
      tieBreakerId: 'BK-138-TIE-1'
    },
    scada: {
      rtuId: 'RTU-VCREEK-01',
      primaryDnp3Online: true,
      secondaryIec61850Online: true,
      rtuHeartbeatLatencyMs: 112,
      unacknowledgedBreakerAlarms: 0,
      alarmSummary: 'All DNP3 and IEC-61850 telemetry channels nominal'
    },
    loto: {
      procedurePageId: 'CONF-LOTO-408',
      upstreamDisconnectOpen: true,
      downstreamDisconnectOpen: true,
      groundSwitchesApplied: true,
      activeCrewLotoTags: 0,
      crewLeadName: 'Mateo Silva',
      crewTags: [
        {
          tagId: 'LOTO-VC-201',
          holderName: 'Mateo Silva',
          equipment: 'Transformer T-4 Primary',
          cleared: true
        }
      ]
    },
    isoWindow: {
      isoRegion: 'PJM-WEST',
      windowLabel: '09:30-12:00 Midday Shoulder',
      isPeakLoadWindow: false,
      isoReserveSlackMw: 24,
      conflictingSwitchingOrders: []
    }
  },
  {
    orderId: 'GRID-412',
    jiraIssueKey: 'GRID-412',
    projectKey: 'GRID',
    substationName: 'Harbor 500kV GIS',
    substationGraphNodeId: 'tg:substation:harbor-500kv-gis',
    voltageClass: '500kV',
    busName: '500kV GIS Bay 3',
    summary: 'NERC CIP-010 transient cyber-asset verification & SF6 Breaker 500-B3 calibration',
    originator: {
      accountId: 'usr-field-marcus',
      displayName: 'Marcus Chen',
      role: 'Field Switching Originator',
      teamName: 'Substation Field Ops',
      graphNodeId: 'tg:user:marcus-chen',
      signedOff: true
    },
    protectionEngineer: {
      accountId: 'usr-prot-amara',
      displayName: 'Amara Okafor',
      role: 'Protection Engineer',
      teamName: 'Grid Protection Engineering',
      graphNodeId: 'tg:user:amara-okafor',
      signedOff: false
    },
    systemOperator: {
      accountId: 'usr-disp-kieran',
      displayName: 'Kieran Patel',
      role: 'System Operator',
      teamName: 'Transmission Control Desk',
      graphNodeId: 'tg:user:kieran-patel',
      signedOff: true
    },
    safetyOfficer: {
      accountId: 'usr-safe-rachel',
      displayName: 'Rachel Lindqvist',
      role: 'Safety Officer',
      teamName: 'High-Voltage LOTO Safety',
      graphNodeId: 'tg:user:rachel-lindqvist',
      signedOff: false
    },
    nercCip: {
      besImpactLevel: 'HIGH',
      relayModel: 'GE UR D60 Line Distance',
      firmwareVersion: '8.20',
      firmwareBaselineHash: '11a4f88c203e9d12',
      approvedBaselineHash: '55d0b31a77c218fe',
      nercCip010BaselineVerified: false,
      daysRemainingIn35DayPatchWindow: 3,
      openCriticalCveCount: 1,
      baselinePageId: 'CONF-CIP-412'
    },
    contingency: {
      feederId: 'FDR-500-03W',
      contingencyLine: 'Harbor GIS to Coastal Intertie 500kV',
      pctRatedLoad: 93.8,
      maxContinuousPct: 92.0,
      mvaFlow: 1125.6,
      mvaLimit: 1200.0,
      contingencyOverloadLines: 1,
      tieBreakerAvailable: true,
      tieBreakerId: 'BK-500-TIE-3'
    },
    scada: {
      rtuId: 'RTU-HARBOR-03',
      primaryDnp3Online: false,
      secondaryIec61850Online: true,
      rtuHeartbeatLatencyMs: 310,
      unacknowledgedBreakerAlarms: 1,
      alarmSummary: 'Primary DNP3 serial poll timeout on Bay 3 gateway'
    },
    loto: {
      procedurePageId: 'CONF-LOTO-412',
      upstreamDisconnectOpen: true,
      downstreamDisconnectOpen: true,
      groundSwitchesApplied: true,
      activeCrewLotoTags: 1,
      crewLeadName: 'Devon Morales',
      crewTags: [
        {
          tagId: 'LOTO-HB-308',
          holderName: 'Devon Morales',
          equipment: 'Disconnect 500-D3',
          cleared: false
        }
      ]
    },
    isoWindow: {
      isoRegion: 'CAISO-BAY',
      windowLabel: '02:00-05:00 Night Maintenance',
      isPeakLoadWindow: false,
      isoReserveSlackMw: 62,
      conflictingSwitchingOrders: []
    }
  },
  {
    orderId: 'GRID-419',
    jiraIssueKey: 'GRID-419',
    projectKey: 'GRID',
    substationName: 'Northridge 115kV Yard',
    substationGraphNodeId: 'tg:substation:northridge-115kv',
    voltageClass: '115kV',
    busName: '115kV Capacitor Bank Bus',
    summary: 'Shunt capacitor bank Cap-115-2 relay baseline verification & off-peak restoration',
    originator: {
      accountId: 'usr-field-hanna',
      displayName: 'Hanna Kowalski',
      role: 'Field Switching Originator',
      teamName: 'Substation Field Ops',
      graphNodeId: 'tg:user:hanna-kowalski',
      signedOff: true
    },
    protectionEngineer: {
      accountId: 'usr-prot-amara',
      displayName: 'Amara Okafor',
      role: 'Protection Engineer',
      teamName: 'Grid Protection Engineering',
      graphNodeId: 'tg:user:amara-okafor',
      signedOff: true
    },
    systemOperator: {
      accountId: 'usr-disp-kieran',
      displayName: 'Kieran Patel',
      role: 'System Operator',
      teamName: 'Transmission Control Desk',
      graphNodeId: 'tg:user:kieran-patel',
      signedOff: true
    },
    safetyOfficer: {
      accountId: 'usr-safe-rachel',
      displayName: 'Rachel Lindqvist',
      role: 'Safety Officer',
      teamName: 'High-Voltage LOTO Safety',
      graphNodeId: 'tg:user:rachel-lindqvist',
      signedOff: true
    },
    nercCip: {
      besImpactLevel: 'MEDIUM',
      relayModel: 'SEL-487V Capacitor Protection',
      firmwareVersion: 'R109-V2',
      firmwareBaselineHash: 'e4b2081c9f6a3d55',
      approvedBaselineHash: 'e4b2081c9f6a3d55',
      nercCip010BaselineVerified: true,
      daysRemainingIn35DayPatchWindow: 29,
      openCriticalCveCount: 0,
      baselinePageId: 'CONF-CIP-419'
    },
    contingency: {
      feederId: 'FDR-115-09C',
      contingencyLine: 'Northridge to Cedar 115kV',
      pctRatedLoad: 64.2,
      maxContinuousPct: 92.0,
      mvaFlow: 96.3,
      mvaLimit: 150.0,
      contingencyOverloadLines: 0,
      tieBreakerAvailable: true,
      tieBreakerId: 'BK-115-TIE-1'
    },
    scada: {
      rtuId: 'RTU-NORTH-01',
      primaryDnp3Online: true,
      secondaryIec61850Online: true,
      rtuHeartbeatLatencyMs: 68,
      unacknowledgedBreakerAlarms: 0,
      alarmSummary: 'Dual SCADA channels verified at 68ms polling cycle'
    },
    loto: {
      procedurePageId: 'CONF-LOTO-419',
      upstreamDisconnectOpen: true,
      downstreamDisconnectOpen: true,
      groundSwitchesApplied: true,
      activeCrewLotoTags: 0,
      crewLeadName: 'Mateo Silva',
      crewTags: [
        {
          tagId: 'LOTO-NR-411',
          holderName: 'Mateo Silva',
          equipment: 'Cap Bank 115-2 Ground',
          cleared: true
        }
      ]
    },
    isoWindow: {
      isoRegion: 'WECC-NORTH',
      windowLabel: '01:00-04:00 Off-Peak Window',
      isPeakLoadWindow: false,
      isoReserveSlackMw: 94,
      conflictingSwitchingOrders: []
    }
  }
];

export function cloneOrders(): SwitchingOrderRecord[] {
  return JSON.parse(JSON.stringify(INITIAL_ORDERS)) as SwitchingOrderRecord[];
}

export function findOrderByKeyOrId(
  orders: SwitchingOrderRecord[],
  keyOrId?: string | null
): SwitchingOrderRecord {
  if (!keyOrId) return orders[0];
  const normalized = keyOrId.trim().toUpperCase();
  return (
    orders.find(
      (o) =>
        o.orderId.toUpperCase() === normalized ||
        o.jiraIssueKey.toUpperCase() === normalized ||
        o.substationName.toUpperCase().includes(normalized)
    ) ?? orders[0]
  );
}

export function buildInitialLedgers(
  orders: SwitchingOrderRecord[]
): Record<string, DispatchLedgerEntry[]> {
  const ledgers: Record<string, DispatchLedgerEntry[]> = {};
  for (const order of orders) {
    if (order.orderId === 'GRID-419') {
      const unsigned: Omit<DispatchLedgerEntry, 'entryHash'> = {
        seq: 1,
        timestampIso: '2026-12-02T22:15:00Z',
        orderId: order.orderId,
        jiraIssueKey: order.jiraIssueKey,
        verdict: 'CLEARED_TO_SWITCH',
        approverId: order.protectionEngineer.accountId,
        approverName: order.protectionEngineer.displayName,
        approverRole: order.protectionEngineer.role,
        rationale:
          'Verified SEL-487V firmware hash e4b2081c9f6a3d55, 64.2% N-1 thermal load, zero active LOTO tags, and full 3-role control-room quorum.',
        readinessScore: 100,
        prevHash: GENESIS_HASH
      };
      ledgers[order.orderId] = [
        {
          ...unsigned,
          entryHash: computeSignoffHash(unsigned)
        }
      ];
    } else if (order.orderId === 'GRID-408') {
      const unsigned: Omit<DispatchLedgerEntry, 'entryHash'> = {
        seq: 1,
        timestampIso: '2026-12-03T01:40:00Z',
        orderId: order.orderId,
        jiraIssueKey: order.jiraIssueKey,
        verdict: 'HOLD_REVIEW',
        approverId: order.systemOperator.accountId,
        approverName: order.systemOperator.displayName,
        approverRole: order.systemOperator.role,
        rationale:
          'N-1 thermal contingency sits at 89.5% rated load with 24 MW ISO reserve slack; holding final energize until Safety Officer co-signs.',
        readinessScore: 81,
        prevHash: GENESIS_HASH
      };
      ledgers[order.orderId] = [
        {
          ...unsigned,
          entryHash: computeSignoffHash(unsigned)
        }
      ];
    } else {
      ledgers[order.orderId] = [];
    }
  }
  return ledgers;
}
