import { describe, it, expect } from 'vitest';
import { parseMermaidFlowchart } from '../src/mermaid-parser.js';
import { computeLayout } from '../src/layout.js';

describe('parse + layout pipeline', () => {
  it('positions all root nodes after layout', async () => {
    const source = `
flowchart TB
  A[Frontend]
  B[Backend]
  C{Database}
  A --> B
  B --> C
`;

    const diagram = await parseMermaidFlowchart(source);
    const positioned = computeLayout(diagram.root);

    expect(positioned.nodes).toHaveLength(3);
    for (const node of positioned.nodes) {
      expect(node.x).toBeDefined();
      expect(node.y).toBeDefined();
      expect(node.width).toBeDefined();
      expect(node.height).toBeDefined();
    }
  });

  it('positions edges with points after layout', async () => {
    const source = `
flowchart TB
  A --> B
`;

    const diagram = await parseMermaidFlowchart(source);
    const positioned = computeLayout(diagram.root);

    expect(positioned.edges).toHaveLength(1);
    expect(positioned.edges[0].points).toBeDefined();
    expect(positioned.edges[0].points!.length).toBeGreaterThanOrEqual(2);
  });

  it('does not mutate the original parsed layer', async () => {
    const source = `
flowchart TB
  A[Frontend]
  B[Backend]
  A --> B
`;

    const diagram = await parseMermaidFlowchart(source);
    computeLayout(diagram.root);

    for (const node of diagram.root.nodes) {
      expect(node.x).toBeUndefined();
      expect(node.y).toBeUndefined();
    }
  });

  it('links child layers correctly through the pipeline', async () => {
    const source = `
flowchart TB
  A[Frontend]
  B[Backend]

flowchart TB
  %% @layer "Frontend Detail"
  %% @parent A
  C[Auth]
  D[Dashboard]
  C --> D

flowchart TB
  %% @layer "Backend Detail"
  %% @parent B
  E[API]
  F[DB]
  E --> F
`;

    const diagram = await parseMermaidFlowchart(source);
    expect(diagram.root.children['A']).toBeDefined();
    expect(diagram.root.children['B']).toBeDefined();

    const childA = diagram.root.children['A'];
    const childB = diagram.root.children['B'];

    const positionedA = computeLayout(childA);
    expect(positionedA.nodes).toHaveLength(2);
    expect(positionedA.edges).toHaveLength(1);

    const positionedB = computeLayout(childB);
    expect(positionedB.nodes).toHaveLength(2);
    expect(positionedB.edges).toHaveLength(1);
  });

  it('handles a single-node diagram', async () => {
    const source = `
flowchart TB
  A[Only]
`;

    const diagram = await parseMermaidFlowchart(source);
    const positioned = computeLayout(diagram.root);

    expect(positioned.nodes).toHaveLength(1);
    expect(positioned.nodes[0].x).toBeDefined();
    expect(positioned.nodes[0].y).toBeDefined();
    expect(positioned.edges).toHaveLength(0);
  });

  it('respects graph direction in layout', async () => {
    const source = `
flowchart LR
  A --> B
`;

    const diagram = await parseMermaidFlowchart(source);
    expect(diagram.root.direction).toBe('LR');

    const positioned = computeLayout(diagram.root);
    expect(positioned.nodes).toHaveLength(2);
    expect(positioned.edges).toHaveLength(1);
  });
});
