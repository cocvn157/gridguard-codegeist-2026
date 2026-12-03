# GridGuard Energy

**Utility Substation NERC CIP-007/010 Patching, N-1 Thermal Contingency, Lockout-Tagout (LOTO) Crew Isolation & Dual Control-Room Dispatch Gate for Atlassian Jira & Rovo**

Built for **Atlassian Codegeist 2026 — Track 3: Apps for Specialized Industries (Energy & Utilities)** (`$120,000` cash pool) + Best Rovo Agent / Skill, Best Rovo MCP Server, and Best Teamwork Graph bonus categories.

- **Live Standalone Preview (GitHub Pages):** https://cocvn157.github.io/gridguard-codegeist-2026/
- **HD Demo Video (Direct CDN):** https://cdn.jsdelivr.net/gh/cocvn157/gridguard-codegeist-2026@media/gridguard-demo.mp4
- **License:** MIT (`2026 Luu Quoc Trung (@cocvn157)`)

## Key Capabilities

1. **6-Gate Substation Switching & LOTO Readiness Engine (`src/engine/switchingEngine.ts`)**:
   - **NERC CIP-007/010 Patch Baseline:** Verifies relay firmware baseline hash against the approved BES cyber-asset inventory, tracks `daysRemainingIn35DayPatchWindow`, and blocks open critical CVEs.
   - **N-1 Feeder Thermal Contingency (`pctRatedLoad`):** Simulates N-1 line contingency loading against the `92%` continuous rating and flags cascading thermal overload lines.
   - **SCADA Telemetry & RTU Integrity:** Verifies dual redundant DNP3 and IEC-61850 paths, RTU heartbeat latency (`<= 250ms`), and zero unacknowledged breaker alarms.
   - **LOTO Field Crew Isolation:** Enforces open upstream/downstream disconnect blades, applied protective ground switches, and zero active field crew LOTO tags before re-energization.
   - **Regional ISO Outage Window:** Detects conflicting switching orders on shared substation buses and models MW reserve slack during peak-load windows.
   - **Dual Control-Room Dispatch Quorum & SHA-256 Ledger (`@forge/kvs`):** Enforces independent Protection Engineer + System Operator + Safety Officer signoff with an **Anti-Originator Self-Approval Guard**, live SHA-256 tamper-detection drill, and Markdown / Jira ADF v1 packet export.

2. **Interactive What-If Switching & Contingency Simulator (`src/engine/outageSimulator.ts`)**:
   - Non-destructively models deploying a CIP-007/010 relay firmware baseline patch, transferring feeder load onto a spare tie-breaker (`-15%` N-1 thermal load), restoring dual SCADA paths, reconciling LOTO crew tags and grounds, shifting the outage off peak load (`+45 MW` reserve slack), and granting full dispatch quorum.

3. **Atlassian Forge Modules (`manifest.yml`)**:
   - `jira:issuePanel` (`GridGuard Switching & LOTO Gate`)
   - `jira:projectPage` (`Substation NERC CIP & Grid Switching Control Desk`)
   - `rovo:agent` (`GridGuard Reliability Co-Pilot`)
   - `rovo:skill` (`skills/gridguard-substation-skill/SKILL.md`)
   - `rovo:mcp` (`GridGuard MCP Server`) with 4 `action` definitions: `audit-switching-order`, `simulate-grid-outage-plan`, `inspect-nerc-cip-radar`, and `record-dispatch-clearance`.

## Local Development & Verification

```powershell
npm.cmd install --prefer-offline
npm.cmd run build
npm.cmd run test
npm.cmd run typecheck
npm.cmd run validate:manifest
```

## Deploy to Shared 90-Day Atlassian Forge Site (PowerShell)

```powershell
forge login
npm.cmd run build
npm.cmd run validate:manifest
forge register --name "GridGuard Energy"
forge deploy -e development
forge install --site <your-90day-site>.atlassian.net --product jira --environment development
```
