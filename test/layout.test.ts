import { describe, it, expect } from 'vitest';
import { computeLayout } from '../src/layout.js';
import type { Layer } from '../src/types.js';

function makeSimpleLayer(): Layer {
  return {
    id: 'root',
    name: 'Root',
    nodes: [
      { id: 'A', label: 'A', shape: 'rectangle' },
      { id: 'B', label: 'B', shape: 'rectangle' },
    ],
    edges: [{ from: 'A', to: 'B', style: 'solid' }],
    children: {},
  };
}

describe('computeLayout', () => {
  it('computes positions for nodes', () => {
    const layer = makeSimpleLayer();
    const positioned = computeLayout(layer);

    expect(positioned.nodes).toHaveLength(2);
    expect(positioned.nodes[0].x).toBeDefined();
    expect(positioned.nodes[0].y).toBeDefined();
    expect(positioned.nodes[0].width).toBeDefined();
    expect(positioned.nodes[0].height).toBeDefined();
  });

  it('computes edge points', () => {
    const layer = makeSimpleLayer();
    const positioned = computeLayout(layer);

    expect(positioned.edges).toHaveLength(1);
    expect(positioned.edges[0].points).toBeDefined();
    expect(positioned.edges[0].points!.length).toBeGreaterThanOrEqual(2);
  });

  it('does not mutate the original layer', () => {
    const layer = makeSimpleLayer();
    computeLayout(layer);

    expect(layer.nodes[0].x).toBeUndefined();
    expect(layer.edges[0].points).toBeUndefined();
  });

  it('respects LR direction', () => {
    const layer = makeSimpleLayer();
    const positioned = computeLayout(layer, { rankDir: 'LR' });

    const nodeA = positioned.nodes.find((n) => n.id === 'A')!;
    const nodeB = positioned.nodes.find((n) => n.id === 'B')!;

    expect(nodeB.x!).toBeGreaterThan(nodeA.x!);
  });

  it('respects TB direction', () => {
    const layer = makeSimpleLayer();
    const positioned = computeLayout(layer, { rankDir: 'TB' });

    const nodeA = positioned.nodes.find((n) => n.id === 'A')!;
    const nodeB = positioned.nodes.find((n) => n.id === 'B')!;

    expect(nodeB.y!).toBeGreaterThan(nodeA.y!);
  });
});
