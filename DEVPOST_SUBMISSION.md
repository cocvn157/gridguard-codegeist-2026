# Atlassian Codegeist 2026 Submission — GridGuard Energy

- **App Name:** GridGuard Energy
- **Primary Track:** Track 3 — Apps for Specialized Industries (Energy & Utilities) (`$120,000` prize pool)
- **Bonus Categories Targeted (`$1,500` each):**
  - Best Rovo Agent & Skill (`rovo:agent` + `rovo:skill`)
  - Best Rovo MCP Server Integration (`rovo:mcp` + 4 Forge `action` modules)
  - Best Teamwork Graph Integration (`read:graph:user:atlassian`, `read:graph:team:atlassian`, `read:graph:issue:jira`, `read:graph:page:confluence`)
- **Submission Deadline:** December 23, 2026 (`03:00 VN`)

## Problem Statement

Transmission protection engineers, substation field crews, and control-room system operators managing BES switching orders in Jira face catastrophic physical and regulatory hazards if a breaker is re-energized with an overdue NERC CIP-007 35-day security patch or mismatched CIP-010 firmware hash, an unmodeled N-1 line contingency above 92% continuous thermal rating, degraded DNP3/IEC-61850 SCADA telemetry, active field crew Lockout-Tagout (LOTO) tags still locked on disconnects, or conflicting bus outages during ISO peak load. Worse, field switching originators must never solo-clear energized BES equipment without independent Protection, System Operator, and Safety Officer signoffs.

## What GridGuard Energy Delivers

1. **Jira Issue Panel & Project Page (`GridGuard Switching & LOTO Gate` / `Substation NERC CIP & Grid Switching Control Desk`):**
   - Evaluates every substation switching order across 6 deterministic engineering & safety gates (`0–100`) and assigns `CLEARED_TO_SWITCH`, `HOLD_REVIEW`, or `ENERGIZE_BLOCKED`.
   - Tracks NERC CIP-007 35-day patch windows, CIP-010 firmware hashes, N-1 contingency MVA/thermal loading, SCADA RTU alarm status, LOTO crew tags, and ISO MW reserve slack.
2. **Non-Destructive What-If Switching & Contingency Simulator:**
   - Models deploying a relay baseline firmware patch, transferring feeder load to a spare tie-breaker (`-15%` N-1 thermal load), restoring redundant DNP3/IEC-61850 SCADA paths, reconciling LOTO crew tags & grounds, shifting outages off peak load (`+45 MW` reserve slack), and verifying control-room quorum without mutating Forge storage.
3. **Teamwork Graph Substation Bus, BES Asset & Dispatch Quorum Topology:**
   - Renders a cycle-free `900×300` SVG dependency DAG (`Field Originator -> Substation Work Order -> BES Relay / LOTO Crew -> Protection Engineer / System Operator / Safety Officer`) and enforces an **Anti-Originator Self-Approval Guard**.
4. **Rovo Agent (`GridGuard Reliability Co-Pilot`), Rovo Skill & MCP Server:**
   - Exposes 4 Forge actions (`audit-switching-order`, `simulate-grid-outage-plan`, `inspect-nerc-cip-radar`, `record-dispatch-clearance`) with grounded 5-step reasoning traces citing Jira keys, Confluence IDs, and Teamwork Graph URNs.
5. **FIPS 180-4 SHA-256 Dispatch Clearance Ledger & ADF v1 Export:**
   - Persists hash-chained dispatch clearances in `@forge/kvs`, includes a live Tamper Detection Drill, and exports substation switching packets to Markdown or Atlassian Jira ADF v1 JSON.

## Forge Deployment Steps (Shared 90-Day Developer Site — PowerShell)

GridGuard Energy uses a synthetic placeholder app ID in `manifest.yml` (`ari:cloud:ecosystem::app/00000000-0000-4000-8000-000000000000`) and deploys cleanly alongside existing entries on your shared 90-day Atlassian developer site:

```powershell
# 1. Authenticate Forge CLI
forge login

# 2. Build Custom UI bundle & run 52 tests + Forge AST lint
npm.cmd run build
npm.cmd run test
npm.cmd run validate:manifest

# 3. Register a new Forge App ID into manifest.yml, deploy, and install into Jira
forge register --name "GridGuard Energy"
forge deploy -e development
forge install --site <your-90day-site>.atlassian.net --product jira --environment development
```

## Links

- **GitHub Repository:** https://github.com/cocvn157/gridguard-codegeist-2026
- **Live Standalone App (GitHub Pages):** https://cocvn157.github.io/gridguard-codegeist-2026/
- **HD Demo Video (Direct CDN):** https://cdn.jsdelivr.net/gh/cocvn157/gridguard-codegeist-2026@media/gridguard-demo.mp4
