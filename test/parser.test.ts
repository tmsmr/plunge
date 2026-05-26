import { describe, it, expect } from 'vitest';
import { parseMermaidFlowchart } from '../src/mermaid-parser.js';

describe('parseMermaidFlowchart', () => {
  it('parses a simple flowchart with nodes and edges', async () => {
    const source = `
flowchart TB
  A[Frontend]
  B[Backend]
  A --> B
`;

    const diagram = await parseMermaidFlowchart(source);
    expect(diagram.root.name).toBe('Root');
    expect(diagram.root.nodes).toHaveLength(2);
    expect(diagram.root.nodes[0]).toMatchObject({ id: 'A', label: 'Frontend', shape: 'rectangle' });
    expect(diagram.root.nodes[1]).toMatchObject({ id: 'B', label: 'Backend', shape: 'rectangle' });
    expect(diagram.root.edges).toHaveLength(1);
    expect(diagram.root.edges[0]).toMatchObject({ from: 'A', to: 'B', style: 'solid' });
  });

  it('parses different node shapes', async () => {
    const source = `
flowchart TB
  A[Rectangle]
  B((Circle))
  C{Diamond}
  D([Stadium])
  E[[Subroutine]]
  F[(Database)]
  G{{Hexagon}}
  H[/Parallelogram/]
  I[/Trapezoid\\]
  J>Asymmetric]
  K(((Double Circle)))
`;

    const diagram = await parseMermaidFlowchart(source);
    const nodes = diagram.root.nodes;
    expect(nodes).toHaveLength(11);
    expect(nodes[0].shape).toBe('rectangle');
    expect(nodes[1].shape).toBe('circle');
    expect(nodes[2].shape).toBe('diamond');
    expect(nodes[3].shape).toBe('stadium');
    expect(nodes[4].shape).toBe('subroutine');
    expect(nodes[5].shape).toBe('cylinder');
    expect(nodes[6].shape).toBe('hexagon');
    expect(nodes[7].shape).toBe('parallelogram');
    expect(nodes[8].shape).toBe('trapezoid');
    expect(nodes[9].shape).toBe('asymmetric');
    expect(nodes[10].shape).toBe('double_circle');
  });

  it('parses dashed and thick edges', async () => {
    const source = `
flowchart TB
  A -.-> B
  C ==> D
`;

    const diagram = await parseMermaidFlowchart(source);
    const edges = diagram.root.edges;
    expect(edges).toHaveLength(2);
    expect(edges[0]).toMatchObject({ from: 'A', to: 'B', style: 'dashed' });
    expect(edges[1]).toMatchObject({ from: 'C', to: 'D', style: 'thick' });
  });

  it('parses edge labels', async () => {
    const source = `
flowchart TB
  A -->|calls| B
`;

    const diagram = await parseMermaidFlowchart(source);
    expect(diagram.root.edges[0]).toMatchObject({
      from: 'A',
      to: 'B',
      label: 'calls',
      style: 'solid',
    });
  });

  it('parses annotations', async () => {
    const source = `
flowchart TB
  %% @layer "System"
  %% @details A "The frontend app"
  A[Frontend]
`;

    const diagram = await parseMermaidFlowchart(source);
    expect(diagram.root.name).toBe('System');
    const nodeA = diagram.root.nodes.find((n) => n.id === 'A');
    expect(nodeA?.details).toBe('The frontend app');
  });

  it('links child layers via @parent', async () => {
    const source = `
flowchart TB
  A[Frontend]
  B[Backend]

flowchart TB
  %% @layer "Frontend Detail"
  %% @parent A
  C[Component1]
  D[Component2]
  C --> D
`;

    const diagram = await parseMermaidFlowchart(source);
    expect(diagram.root.children['A']).toBeDefined();
    expect(diagram.root.children['A'].name).toBe('Frontend Detail');
    expect(diagram.root.children['A'].nodes).toHaveLength(2);
  });

  it('throws on empty source', async () => {
    await expect(parseMermaidFlowchart('')).rejects.toThrow();
  });

  it('throws when child block lacks @parent', async () => {
    const source = `
flowchart TB
  A[Root]

flowchart TB
  B[Orphan]
`;

    await expect(parseMermaidFlowchart(source)).rejects.toThrow('missing @parent');
  });

  it('throws when @parent references a non-existent node', async () => {
    const source = `
flowchart TB
  A[Root]

flowchart TB
  %% @parent NonExistent
  B[Child]
`;

    await expect(parseMermaidFlowchart(source)).rejects.toThrow('Could not find node');
  });

  it('parses subgraphs', async () => {
    const source = `
flowchart TB
  A[Frontend]
  subgraph Backend
    direction LR
    B[API]
    C[DB]
    B --> C
  end
  A --> B
`;

    const diagram = await parseMermaidFlowchart(source);
    expect(diagram.root.subgraphs).toBeDefined();
    expect(diagram.root.subgraphs!).toHaveLength(1);
    expect(diagram.root.subgraphs![0].title).toBe('Backend');
    expect(diagram.root.subgraphs![0].nodeIds).toContain('B');
    expect(diagram.root.subgraphs![0].nodeIds).toContain('C');
  });

  it('parses graph direction', async () => {
    const source = `
flowchart LR
  A --> B
`;

    const diagram = await parseMermaidFlowchart(source);
    expect(diagram.root.direction).toBe('LR');
  });

  it('parses inline node styles', async () => {
    const source = `
flowchart TB
  A[Frontend]
  style A fill:#f00,stroke:#333
`;

    const diagram = await parseMermaidFlowchart(source);
    const nodeA = diagram.root.nodes.find((n) => n.id === 'A');
    expect(nodeA?.fill).toBe('#f00');
    expect(nodeA?.stroke).toBe('#333');
  });

  it('parses class definitions and applies them to nodes', async () => {
    const source = `
flowchart TB
  A[Frontend]
  B[Backend]
  classDef primary fill:#e3f2fd,stroke:#1976d2
  class A primary
`;

    const diagram = await parseMermaidFlowchart(source);
    const nodeA = diagram.root.nodes.find((n) => n.id === 'A');
    const nodeB = diagram.root.nodes.find((n) => n.id === 'B');
    expect(nodeA?.fill).toBe('#e3f2fd');
    expect(nodeA?.stroke).toBe('#1976d2');
    expect(nodeB?.fill).toBeUndefined();
    expect(nodeB?.stroke).toBeUndefined();
  });

  it('parses edge end markers', async () => {
    const source = `
flowchart TB
  A --o B
  C --x D
  E <--> F
`;

    const diagram = await parseMermaidFlowchart(source);
    const edgeAB = diagram.root.edges.find((e) => e.from === 'A' && e.to === 'B');
    const edgeCD = diagram.root.edges.find((e) => e.from === 'C' && e.to === 'D');
    const edgeEF = diagram.root.edges.find((e) => e.from === 'E' && e.to === 'F');

    expect(edgeAB?.endMarker).toBe('circle');
    expect(edgeCD?.endMarker).toBe('cross');
    expect(edgeEF?.endMarker).toBe('arrow');
    expect(edgeEF?.markerStart).toBe(true);
  });

  it('parses link styles', async () => {
    const source = `
flowchart TB
  A --> B
  linkStyle 0 stroke:#f00,stroke-width:4px
`;

    const diagram = await parseMermaidFlowchart(source);
    const edge = diagram.root.edges[0];
    expect(edge.strokeColor).toBe('#f00');
    expect(edge.strokeWidth).toBe(4);
  });

  it('parses multi-line labels', async () => {
    const source = `
flowchart TB
  A["line 1<br>line 2"]
`;

    const diagram = await parseMermaidFlowchart(source);
    const nodeA = diagram.root.nodes.find((n) => n.id === 'A');
    expect(nodeA?.label).toBe('line 1<br>line 2');
  });
});
