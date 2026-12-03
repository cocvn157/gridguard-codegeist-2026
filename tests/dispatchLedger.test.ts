import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildInitialLedgers, cloneOrders, findOrderByKeyOrId } from '../src/data/fixtures';
import {
  appendDispatchClearance,
  exportSwitchingPacketAdf,
  exportSwitchingPacketMarkdown,
  GENESIS_HASH,
  sha256Hex,
  tamperLedgerForDrill,
  verifyLedgerChain
} from '../src/engine/dispatchLedger';
import { analyzeSubstationTopology } from '../src/engine/substationTopology';
import { evaluateSwitchingOrder } from '../src/engine/switchingEngine';

describe('FIPS 180-4 SHA-256 Dispatch Clearance Ledger', () => {
  it('computes NIST FIPS 180-4 SHA-256 test vectors accurately', () => {
    assert.equal(
      sha256Hex('abc'),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
    assert.equal(
      sha256Hex(''),
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    );
  });

  it('verifies genesis empty ledger cleanly', () => {
    const res = verifyLedgerChain([]);
    assert.equal(res.valid, true);
    assert.equal(res.entryCount, 0);
    assert.equal(res.latestHash, GENESIS_HASH);
  });

  it('verifies seeded GRID-419 and GRID-408 hash chains', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    assert.equal(verifyLedgerChain(ledgers['GRID-419']).valid, true);
    assert.equal(verifyLedgerChain(ledgers['GRID-408']).valid, true);
  });

  it('blocks Field Switching Originator from self-approving via Anti-Originator Self-Approval Guard', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-419');
    const ev = evaluateSwitchingOrder(order, ledgers[order.orderId]);

    const res = appendDispatchClearance(order, ev, ledgers[order.orderId], {
      verdict: 'CLEARED_TO_SWITCH',
      approverId: order.originator.accountId,
      approverName: order.originator.displayName,
      approverRole: 'Field Switching Originator',
      rationale: 'Originator attempting self-approval on capacitor bank.'
    });

    assert.equal(res.ok, false);
    assert.ok(res.error?.includes('Anti-Originator Self-Approval Guard'));
  });

  it('blocks CLEARED_TO_SWITCH when active LOTO crew tags remain on GRID-401', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const ev = evaluateSwitchingOrder(order, []);

    const res = appendDispatchClearance(order, ev, [], {
      verdict: 'CLEARED_TO_SWITCH',
      approverId: order.protectionEngineer.accountId,
      approverName: order.protectionEngineer.displayName,
      approverRole: order.protectionEngineer.role,
      rationale: 'Attempting premature re-energization before LOTO clearance.'
    });

    assert.equal(res.ok, false);
    assert.ok(res.error?.includes('active field crew LOTO tag'));
  });

  it('blocks CLEARED_TO_SWITCH when quorum is incomplete on GRID-408', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-408');
    const ev = evaluateSwitchingOrder(order, ledgers[order.orderId]);

    const res = appendDispatchClearance(order, ev, ledgers[order.orderId], {
      verdict: 'CLEARED_TO_SWITCH',
      approverId: order.protectionEngineer.accountId,
      approverName: order.protectionEngineer.displayName,
      approverRole: order.protectionEngineer.role,
      rationale: 'Protection Engineer attempting clearance without Safety Officer.'
    });

    assert.equal(res.ok, false);
    assert.ok(res.error?.includes('quorum incomplete'));
  });

  it('allows recording HOLD_REVIEW by independent Protection Engineer on GRID-401', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const ev = evaluateSwitchingOrder(order, []);

    const res = appendDispatchClearance(order, ev, [], {
      verdict: 'HOLD_REVIEW',
      approverId: order.protectionEngineer.accountId,
      approverName: order.protectionEngineer.displayName,
      approverRole: order.protectionEngineer.role,
      rationale: 'Holding Substation Alpha-7 energization pending SEL-421 patch and LOTO tag clearance.',
      timestampIso: '2026-12-03T06:00:00Z'
    });

    assert.equal(res.ok, true);
    assert.equal(res.ledger.length, 1);
    assert.equal(res.verification.valid, true);
  });

  it('appends chained CLEARED_TO_SWITCH entry #2 on GRID-419 with valid prevHash link', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-419');
    const ev = evaluateSwitchingOrder(order, ledgers[order.orderId]);

    const res = appendDispatchClearance(order, ev, ledgers[order.orderId], {
      verdict: 'CLEARED_TO_SWITCH',
      approverId: order.safetyOfficer.accountId,
      approverName: order.safetyOfficer.displayName,
      approverRole: order.safetyOfficer.role,
      rationale: 'Verified Cap-115-2 ground clearance and zero active LOTO tags.',
      timestampIso: '2026-12-03T06:05:00Z'
    });

    assert.equal(res.ok, true);
    assert.equal(res.ledger.length, 2);
    assert.equal(res.ledger[1].prevHash, res.ledger[0].entryHash);
    assert.equal(res.verification.valid, true);
  });

  it('detects tampering via tamperLedgerForDrill on populated and empty ledgers', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);

    const tamperedPopulated = tamperLedgerForDrill(ledgers['GRID-419']);
    const check1 = verifyLedgerChain(tamperedPopulated);
    assert.equal(check1.valid, false);
    assert.equal(check1.brokenAtSeq, 1);

    const tamperedEmpty = tamperLedgerForDrill([]);
    const check2 = verifyLedgerChain(tamperedEmpty);
    assert.equal(check2.valid, false);
    assert.equal(check2.brokenAtSeq, 1);
  });

  it('rejects short rationale (< 12 chars) and missing approver info', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const ev = evaluateSwitchingOrder(order, []);

    const shortRes = appendDispatchClearance(order, ev, [], {
      verdict: 'HOLD_REVIEW',
      approverId: order.protectionEngineer.accountId,
      approverName: order.protectionEngineer.displayName,
      rationale: 'Too short'
    });
    assert.equal(shortRes.ok, false);

    const missingRes = appendDispatchClearance(order, ev, [], {
      verdict: 'HOLD_REVIEW',
      approverId: '',
      approverName: '',
      rationale: 'Valid length rationale text.'
    });
    assert.equal(missingRes.ok, false);
  });

  it('exports structured Markdown switching packet with all 6 gates', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const ev = evaluateSwitchingOrder(order, ledgers[order.orderId]);
    const topo = analyzeSubstationTopology(order, ev);
    const md = exportSwitchingPacketMarkdown(order, ev, topo, ledgers[order.orderId]);

    assert.ok(md.includes('GRID-401'));
    assert.ok(md.includes('NERC CIP-007/010 Patch Baseline'));
    assert.ok(md.includes('LOTO Field Crew Isolation'));
  });

  it('exports valid Jira ADF v1 JSON packet', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-419');
    const ev = evaluateSwitchingOrder(order, ledgers[order.orderId]);
    const topo = analyzeSubstationTopology(order, ev);
    const adf = exportSwitchingPacketAdf(order, ev, topo, ledgers[order.orderId]);

    assert.equal(adf.version, 1);
    assert.equal(adf.type, 'doc');
    assert.equal(adf.content[2].type, 'bulletList');
    assert.equal(adf.content[2].content.length, 6);
  });
});
