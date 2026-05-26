import { Graph, layout } from '@dagrejs/dagre';
import type { Layer, LayoutConfig, Node, Edge } from './types.js';
import { DEFAULT_LAYOUT_CONFIG } from './types.js';

export function computeLayout(layer: Layer, config?: Partial<LayoutConfig>): Layer {
  const cfg = { ...DEFAULT_LAYOUT_CONFIG, ...config };

  const g = new Graph({ multigraph: true, compound: true });
  g.setGraph({
    rankdir: layer.direction ?? cfg.rankDir,
    nodesep: cfg.nodeSep,
    ranksep: cfg.rankSep,
    edgesep: cfg.edgeSep,
  });
  g.setDefaultEdgeLabel(() => ({}));

  for (const node of layer.nodes) {
    g.setNode(node.id, {
      width: cfg.nodeWidth,
      height: cfg.nodeHeight,
      label: node.label,
    });
  }

  layer.edges.forEach((edge, i) => {
    g.setEdge(edge.from, edge.to, { label: edge.label }, String(i));
  });

  // Register subgraphs as Dagre clusters so nodes stay within bounds
  if (layer.subgraphs) {
    for (const sg of layer.subgraphs) {
      g.setNode(sg.id, { label: sg.title });
      for (const nodeId of sg.nodeIds) {
        if (g.hasNode(nodeId)) {
          g.setParent(nodeId, sg.id);
        }
      }
    }
  }

  layout(g);

  const positionedNodes: Node[] = layer.nodes.map((node) => {
    const graphNode = g.node(node.id);
    return {
      ...node,
      x: graphNode.x,
      y: graphNode.y,
      width: graphNode.width ?? cfg.nodeWidth,
      height: graphNode.height ?? cfg.nodeHeight,
    };
  });

  const positionedEdges: Edge[] = layer.edges.map((edge, i) => {
    const graphEdge = g.edge(edge.from, edge.to, String(i));
    return {
      ...edge,
      points: graphEdge.points,
    };
  });

  return {
    ...layer,
    nodes: positionedNodes,
    edges: positionedEdges,
    children: structuredClone(layer.children),
    subgraphs: layer.subgraphs ? structuredClone(layer.subgraphs) : undefined,
  };
}
