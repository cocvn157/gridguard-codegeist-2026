import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildInitialLedgers, cloneOrders, findOrderByKeyOrId } from '../src/data/fixtures';
import { analyzeSubstationTopology } from '../src/engine/substationTopology';
import { evaluateSwitchingOrder } from '../src/engine/switchingEngine';

describe('Substation Teamwork Graph Topology', () => {
  it('builds a cycle-free 7-node, 7-edge DAG for GRID-401', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const ev = evaluateSwitchingOrder(order, []);
    const topo = analyzeSubstationTopology(order, ev);

    assert.equal(topo.isAcyclic, true);
    assert.equal(topo.nodes.length, 7);
    assert.equal(topo.edges.length, 7);
    assert.equal(topo.quorumSatisfied, false);
    assert.equal(topo.pendingQuorumRoles.length, 3);
    assert.equal(topo.activeLotoTags, 2);
  });

  it('marks all 3 control-room approvers healthy and 0 pending roles for GRID-419', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-419');
    const ev = evaluateSwitchingOrder(order, ledgers[order.orderId]);
    const topo = analyzeSubstationTopology(order, ev);

    assert.equal(topo.isAcyclic, true);
    assert.equal(topo.quorumSatisfied, true);
    assert.equal(topo.pendingQuorumRoles.length, 0);
    assert.ok(topo.nodes.every((n) => n.status === 'healthy'));
  });

  it('identifies Safety Officer as the sole pending quorum role on GRID-408', () => {
    const orders = cloneOrders();
    const ledgers = buildInitialLedgers(orders);
    const order = findOrderByKeyOrId(orders, 'GRID-408');
    const ev = evaluateSwitchingOrder(order, ledgers[order.orderId]);
    const topo = analyzeSubstationTopology(order, ev);

    assert.deepEqual(topo.pendingQuorumRoles, ['Safety Officer']);
  });

  it('flags BES Relay node as blocked when CIP-010 firmware hash mismatches', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-412');
    const ev = evaluateSwitchingOrder(order, []);
    const topo = analyzeSubstationTopology(order, ev);

    const assetNode = topo.nodes.find((n) => n.kind === 'asset');
    assert.equal(assetNode?.status, 'blocked');
  });

  it('flags LOTO node as blocked when activeCrewLotoTags > 0', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-412');
    const ev = evaluateSwitchingOrder(order, []);
    const topo = analyzeSubstationTopology(order, ev);

    const lotoNode = topo.nodes.find((n) => n.kind === 'loto');
    assert.equal(lotoNode?.status, 'blocked');
    assert.equal(topo.activeLotoTags, 1);
  });

  it('labels originator-to-order edge as Solo Guard when no control-room role has signed off', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const ev = evaluateSwitchingOrder(order, []);
    const topo = analyzeSubstationTopology(order, ev);

    const edge = topo.edges.find((e) => e.from === order.originator.graphNodeId);
    assert.equal(edge?.label, 'Solo Guard');
    assert.equal(edge?.status, 'warning');
  });

  it('keeps SVG coordinates strictly inside 900x300 viewBox bounds', () => {
    const orders = cloneOrders();
    for (const order of orders) {
      const ev = evaluateSwitchingOrder(order, []);
      const topo = analyzeSubstationTopology(order, ev);
      for (const n of topo.nodes) {
        assert.ok(n.x >= 80 && n.x <= 820, `Node x=${n.x} out of bounds`);
        assert.ok(n.y >= 26 && n.y <= 274, `Node y=${n.y} out of bounds`);
      }
    }
  });

  it('references valid Teamwork Graph URNs on originator and approver nodes', () => {
    const orders = cloneOrders();
    const order = findOrderByKeyOrId(orders, 'GRID-401');
    const ev = evaluateSwitchingOrder(order, []);
    const topo = analyzeSubstationTopology(order, ev);

    assert.ok(topo.nodes.some((n) => n.id.startsWith('tg:user:')));
    assert.ok(topo.nodes.some((n) => n.id.startsWith('tg:substation:')));
  });
});
