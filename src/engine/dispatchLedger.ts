import type {
  DispatchLedgerEntry,
  LedgerVerificationResult,
  SubstationTopologyAnalysis,
  SwitchingEvaluation,
  SwitchingOrderRecord,
  SwitchingVerdict
} from '../types';

export const GENESIS_HASH = '0'.repeat(64);

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

/**
 * Pure-TypeScript FIPS 180-4 SHA-256 implementation for deterministic hashing
 * across Node.js Forge runtime and browser Custom UI without external dependencies.
 */
export function sha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

export function computeSignoffHash(entry: Omit<DispatchLedgerEntry, 'entryHash'>): string {
  const canonicalPayload = [
    entry.seq,
    entry.timestampIso,
    entry.orderId,
    entry.jiraIssueKey,
    entry.verdict,
    entry.approverId,
    entry.approverName,
    entry.approverRole,
    entry.rationale,
    entry.readinessScore,
    entry.prevHash
  ].join('|');
  return sha256Hex(canonicalPayload);
}

export function verifyLedgerChain(entries: DispatchLedgerEntry[]): LedgerVerificationResult {
  if (entries.length === 0) {
    return {
      valid: true,
      entryCount: 0,
      brokenAtSeq: null,
      latestHash: GENESIS_HASH,
      message: 'Genesis dispatch clearance ledger ready (0 entries recorded).'
    };
  }

  let expectedPrevHash = GENESIS_HASH;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const expectedSeq = i + 1;
    if (entry.seq !== expectedSeq || entry.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        entryCount: entries.length,
        brokenAtSeq: entry.seq,
        latestHash: entries[entries.length - 1].entryHash,
        message: `Hash-chain link mismatch detected at entry #${entry.seq}.`
      };
    }
    const recomputed = computeSignoffHash({
      seq: entry.seq,
      timestampIso: entry.timestampIso,
      orderId: entry.orderId,
      jiraIssueKey: entry.jiraIssueKey,
      verdict: entry.verdict,
      approverId: entry.approverId,
      approverName: entry.approverName,
      approverRole: entry.approverRole,
      rationale: entry.rationale,
      readinessScore: entry.readinessScore,
      prevHash: entry.prevHash
    });
    if (recomputed !== entry.entryHash) {
      return {
        valid: false,
        entryCount: entries.length,
        brokenAtSeq: entry.seq,
        latestHash: entries[entries.length - 1].entryHash,
        message: `SHA-256 digest tampering detected at entry #${entry.seq}.`
      };
    }
    expectedPrevHash = entry.entryHash;
  }

  return {
    valid: true,
    entryCount: entries.length,
    brokenAtSeq: null,
    latestHash: expectedPrevHash,
    message: `Verified ${entries.length} SHA-256 hash-chained dispatch clearance(s).`
  };
}

export function appendDispatchClearance(
  order: SwitchingOrderRecord,
  evaluation: SwitchingEvaluation,
  existingEntries: DispatchLedgerEntry[],
  input: {
    verdict: SwitchingVerdict;
    approverId: string;
    approverName: string;
    approverRole?: string;
    rationale: string;
    timestampIso?: string;
  }
): {
  ok: boolean;
  error?: string;
  ledger: DispatchLedgerEntry[];
  verification: LedgerVerificationResult;
} {
  const preVerify = verifyLedgerChain(existingEntries);
  if (!preVerify.valid) {
    return {
      ok: false,
      error: `Cannot append to tampered dispatch ledger: ${preVerify.message}`,
      ledger: existingEntries,
      verification: preVerify
    };
  }

  const approverId = input.approverId.trim();
  const approverName = input.approverName.trim();
  const approverRole = (input.approverRole ?? 'Protection Engineer').trim();
  const rationale = input.rationale.trim();

  if (!approverId || !approverName) {
    return {
      ok: false,
      error: 'Approver account ID and display name are required.',
      ledger: existingEntries,
      verification: preVerify
    };
  }

  if (rationale.length < 12) {
    return {
      ok: false,
      error: 'Dispatch clearance rationale must be at least 12 characters for NERC audit traceability.',
      ledger: existingEntries,
      verification: preVerify
    };
  }

  // Strict Anti-Originator Self-Approval Guard
  const isOriginatorSelfApproving =
    approverId === order.originator.accountId ||
    approverRole.toLowerCase().includes('originator') ||
    approverRole.toLowerCase().includes('requester');

  if (isOriginatorSelfApproving) {
    return {
      ok: false,
      error: `Anti-Originator Self-Approval Guard: Field Switching Originator ${order.originator.displayName} (${order.originator.accountId}) cannot solo-clear Protection, System Operator, or Safety Officer switching gates.`,
      ledger: existingEntries,
      verification: preVerify
    };
  }

  if (input.verdict === 'CLEARED_TO_SWITCH') {
    if (evaluation.lotoHazardActive) {
      return {
        ok: false,
        error: `Re-energization blocked: ${order.substationName} still has ${order.loto.activeCrewLotoTags} active field crew LOTO tag(s) or incomplete grounding.`,
        ledger: existingEntries,
        verification: preVerify
      };
    }
    if (evaluation.thermalOverloadRisk) {
      return {
        ok: false,
        error: `Re-energization blocked: ${order.contingency.feederId} N-1 thermal load (${order.contingency.pctRatedLoad.toFixed(1)}%) exceeds ${order.contingency.maxContinuousPct}% continuous rating.`,
        ledger: existingEntries,
        verification: preVerify
      };
    }
    if (!evaluation.quorumSatisfied) {
      return {
        ok: false,
        error: 'Re-energization blocked: Dual control-room quorum incomplete (requires Protection Engineer, System Operator, and Safety Officer signoffs).',
        ledger: existingEntries,
        verification: preVerify
      };
    }
    if (evaluation.blockerCount > 0) {
      return {
        ok: false,
        error: `Re-energization blocked: ${evaluation.blockerCount} failing gate(s) must be remediated before recording CLEARED_TO_SWITCH.`,
        ledger: existingEntries,
        verification: preVerify
      };
    }
  }

  const prevHash =
    existingEntries.length > 0
      ? existingEntries[existingEntries.length - 1].entryHash
      : GENESIS_HASH;
  const seq = existingEntries.length + 1;
  const timestampIso = input.timestampIso ?? new Date().toISOString();

  const unsignedEntry: Omit<DispatchLedgerEntry, 'entryHash'> = {
    seq,
    timestampIso,
    orderId: order.orderId,
    jiraIssueKey: order.jiraIssueKey,
    verdict: input.verdict,
    approverId,
    approverName,
    approverRole,
    rationale,
    readinessScore: evaluation.overallScore,
    prevHash
  };

  const entry: DispatchLedgerEntry = {
    ...unsignedEntry,
    entryHash: computeSignoffHash(unsignedEntry)
  };

  const updatedLedger = [...existingEntries, entry];
  return {
    ok: true,
    ledger: updatedLedger,
    verification: verifyLedgerChain(updatedLedger)
  };
}

export function tamperLedgerForDrill(entries: DispatchLedgerEntry[]): DispatchLedgerEntry[] {
  if (entries.length === 0) {
    const forged: DispatchLedgerEntry = {
      seq: 1,
      timestampIso: new Date().toISOString(),
      orderId: 'DRILL',
      jiraIssueKey: 'DRILL',
      verdict: 'CLEARED_TO_SWITCH',
      approverId: 'usr-tamper-drill',
      approverName: 'Tampered Dispatch Record',
      approverRole: 'Bypassed Control Room',
      rationale: 'Unverified backdated re-energization override inserted without LOTO signoff.',
      readinessScore: 100,
      prevHash: GENESIS_HASH,
      entryHash: 'f'.repeat(64)
    };
    return [forged];
  }
  const cloned = entries.map((e) => ({ ...e }));
  cloned[cloned.length - 1] = {
    ...cloned[cloned.length - 1],
    rationale: `${cloned[cloned.length - 1].rationale} [TAMPERED_LOTO_BYPASS]`
  };
  return cloned;
}

export function exportSwitchingPacketMarkdown(
  order: SwitchingOrderRecord,
  evaluation: SwitchingEvaluation,
  topology: SubstationTopologyAnalysis,
  ledger: DispatchLedgerEntry[]
): string {
  const lines: string[] = [
    `# GridGuard Energy Substation Switching Packet — ${order.jiraIssueKey} (${order.substationName})`,
    '',
    `- **Verdict:** \`${evaluation.verdict}\` (${evaluation.overallScore}/100)`,
    `- **Voltage / Bus / Feeder:** ${order.voltageClass} · ${order.busName} · \`${order.contingency.feederId}\``,
    `- **N-1 Thermal Loading:** ${order.contingency.pctRatedLoad.toFixed(1)}% (${order.contingency.mvaFlow}/${order.contingency.mvaLimit} MVA vs ${order.contingency.maxContinuousPct}% max)`,
    `- **NERC CIP-007/010:** ${order.nercCip.relayModel} (${order.nercCip.firmwareVersion}), ${order.nercCip.daysRemainingIn35DayPatchWindow}d patch window, ${order.nercCip.openCriticalCveCount} open CVE`,
    `- **LOTO Crew Isolation:** ${order.loto.activeCrewLotoTags} active tag(s), grounds ${order.loto.groundSwitchesApplied ? 'APPLIED' : 'OPEN'} (${order.loto.procedurePageId})`,
    `- **Field Originator:** ${order.originator.displayName} (${order.originator.graphNodeId})`,
    `- **Dispatch Quorum:** ${evaluation.quorumSatisfied ? 'Satisfied (Protection + Operator + Safety)' : `Pending (${topology.pendingQuorumRoles.join(', ')})`}`,
    '',
    '## 6-Gate Substation Readiness Checklist',
    ...evaluation.gates.map(
      (g) => `- **[${g.status}] ${g.label} (${g.score}/${g.maxScore}):** ${g.summary}`
    ),
    '',
    '## SHA-256 Dispatch Clearance Ledger',
    `- **Chain Integrity:** ${evaluation.ledgerVerification.valid ? 'VALID' : 'TAMPERED'} (${evaluation.ledgerVerification.message})`,
    `- **Latest Digest:** \`${evaluation.ledgerVerification.latestHash}\``,
    ...ledger.map(
      (entry) =>
        `  - #${entry.seq} \`${entry.verdict}\` by ${entry.approverName} (${entry.approverRole}) — \`${entry.entryHash.slice(0, 16)}...\``
    )
  ];
  return lines.join('\n');
}

export function exportSwitchingPacketAdf(
  order: SwitchingOrderRecord,
  evaluation: SwitchingEvaluation,
  topology: SubstationTopologyAnalysis,
  ledger: DispatchLedgerEntry[]
) {
  return {
    version: 1,
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [
          {
            type: 'text',
            text: `GridGuard Switching Report: ${order.jiraIssueKey} — ${order.substationName} [${evaluation.verdict}] (${evaluation.overallScore}/100)`
          }
        ]
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: `CIP Baseline: ${order.nercCip.baselinePageId} | LOTO: ${order.loto.procedurePageId} (${order.loto.activeCrewLotoTags} active tags) | N-1: ${order.contingency.pctRatedLoad.toFixed(1)}% | Quorum: ${evaluation.quorumSatisfied ? 'Complete' : `Pending (${topology.pendingQuorumRoles.join(', ')})`}`
          }
        ]
      },
      {
        type: 'bulletList',
        content: evaluation.gates.map((gate) => ({
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: `[${gate.status}] ${gate.label} (${gate.score}/${gate.maxScore}): ${gate.summary}`
                }
              ]
            }
          ]
        }))
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: `SHA-256 Dispatch Ledger (${ledger.length} entries): ${evaluation.ledgerVerification.message} | Head: ${evaluation.ledgerVerification.latestHash}`
          }
        ]
      }
    ]
  };
}
