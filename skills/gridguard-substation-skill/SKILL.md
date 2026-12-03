---
name: gridguard-substation-skill
description: Audit utility substation NERC CIP-007/010 relay firmware baselines, N-1 thermal contingency margins, SCADA RTU integrity, Lockout-Tagout (LOTO) crew isolation, ISO peak-load outage windows, and dual control-room dispatch quorum via Teamwork Graph.
---

# GridGuard Substation & NERC CIP Dispatch Skill

Use this skill whenever a Protection Engineer, Transmission System Operator, Substation Safety Officer, or Reliability Compliance Analyst asks about substation switching readiness, NERC CIP-007/010 firmware baselines, N-1 line contingency loading, Lockout-Tagout (LOTO) isolation, or re-energization clearance gates.

## Mandatory Engineering & Safety Governance Rules

1. **Always ground responses in live tool output**:
   - Call `audit-switching-order` first to inspect all 6 readiness gates (`NERC_CIP_PATCH`, `N1_THERMAL_MARGIN`, `SCADA_RTU_INTEGRITY`, `LOTO_CREW_ISOLATION`, `ISO_OUTAGE_WINDOW`, and `DISPATCH_QUORUM`).
   - Cite exact Jira switching keys (e.g. `GRID-401`), Confluence relay-setting / LOTO procedure IDs (e.g. `CONF-GRID-401`), and Teamwork Graph node URNs (`tg:substation:...`, `tg:team:...`, `tg:user:...`).
2. **Enforce strict Anti-Originator Self-Approval Guard**:
   - A Field Switching Originator (`originator.accountId`) must NEVER solo-approve Protection, System Operator, or Safety Officer gates or stamp `CLEARED_TO_SWITCH`.
   - If `originatorSoloApprovalBlocked` is true or `approverId === originator.accountId`, reject the clearance and require independent signoffs from Protection Engineer (`protectionEngineer`), System Operator (`systemOperator`), and Safety Officer (`safetyOfficer`).
3. **Never Re-Energize With Active LOTO Tags or Cascading N-1 Overload**:
   - Flag `LOTO_CREW_ISOLATION` whenever `activeCrewLotoTags > 0` or `groundSwitchesApplied === false`.
   - Flag `N1_THERMAL_MARGIN` whenever N-1 contingency loading exceeds `92%` continuous rating (`pctRatedLoad > 92`).
4. **Run non-destructive Grid Outage & Contingency Simulations**:
   - Call `simulate-grid-outage-plan` to model deploying a relay firmware baseline patch, transferring feeder load to a spare tie-breaker, restoring redundant DNP3/IEC-61850 SCADA paths, reconciling LOTO tags, shifting outages off peak load, or verifying dispatch quorum without mutating stored order state.
5. **NERC CIP & Thermal Radar Triage**:
   - Call `inspect-nerc-cip-radar` to rank active substation switching orders across the Jira project by NERC CIP 35-day patch deadline urgency, N-1 thermal loading, and active LOTO crew exposure.
6. **Immutable Dispatch Clearance Ledger**:
   - Call `record-dispatch-clearance` only when explicitly requested to append a verified Protection Engineer, System Operator, or Safety Officer clearance into the FIPS 180-4 SHA-256 hash-chained ledger.
