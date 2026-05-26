import type { Diagram, Edge, EdgeStyle, Layer, Node, NodeShape } from './types.js';

interface Vertex {
  id: string;
  text: string;
  type: string;
  labelType: string;
  domId: string;
  styles: string[];
  classes: string[];
  props: Record<string, unknown>;
}

interface MermaidEdge {
  start: string;
  end: string;
  type: string;
  text: string;
  labelType: string;
  classes: string[];
  stroke: string;
  length: number;
  id: string;
  style?: string[];
}

interface SubGraph {
  id: string;
  nodes: string[];
  title: string;
  classes: string[];
  dir: string;
  labelType: string;
}

interface ParsedBlock {
  layer: Layer;
  direction: string;
  parentNodeId?: string;
}

const SHAPE_MAP: Record<string, NodeShape> = {
  square: 'rectangle',
  rect: 'rectangle',
  circle: 'circle',
  diamond: 'diamond',
  stadium: 'stadium',
  subroutine: 'subroutine',
  cylinder: 'cylinder',
  hexagon: 'hexagon',
  lean_right: 'parallelogram',
  trapezoid: 'trapezoid',
  odd: 'asymmetric',
  doublecircle: 'double_circle',
};

const STROKE_MAP: Record<string, EdgeStyle> = {
  normal: 'solid',
  dotted: 'dashed',
  thick: 'thick',
};

interface MermaidClass {
  id: string;
  styles: string[];
  textStyles: string[];
}

let mermaidDiagram: {
  db: {
    clear: () => void;
    getVertices: () => Map<string, Vertex>;
    getEdges: () => MermaidEdge[];
    getSubGraphs: () => SubGraph[];
    getDirection: () => string;
    classes: Map<string, MermaidClass>;
  };
  parser: {
    parse: (text: string) => unknown;
    parser: { yy: unknown };
  };
} | null = null;

async function initMermaid(): Promise<typeof mermaidDiagram> {
  if (mermaidDiagram) return mermaidDiagram;

  if (typeof window === 'undefined') {
    throw new Error(
      'A browser environment (window + document) is required by the mermaid parser. ' +
        'For Node/test environments, set up JSDOM on globalThis before importing this module.'
    );
  }

  const { diagram } = await import('mermaid/dist/chunks/mermaid.core/flowDiagram-I6XJVG4X.mjs');
  mermaidDiagram = diagram;
  return mermaidDiagram;
}

export async function parseMermaidFlowchart(source: string): Promise<Diagram> {
  const diagram = await initMermaid();
  if (!diagram) throw new Error('Failed to initialize mermaid parser');

  const blocks = splitIntoBlocks(source);
  if (blocks.length === 0) {
    throw new Error('No flowchart blocks found');
  }

  const parsedBlocks: ParsedBlock[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const { cleanBlock, annotations } = extractAnnotations(blocks[i]);
    const { layer, direction } = await parseBlockWithMermaid(diagram, cleanBlock, i, annotations);
    parsedBlocks.push({ layer, direction, parentNodeId: annotations.parentNodeId });
  }

  const root = parsedBlocks[0].layer;

  for (let i = 1; i < parsedBlocks.length; i++) {
    const child = parsedBlocks[i];
    if (!child.parentNodeId) {
      throw new Error(`Child block ${i} is missing @parent annotation`);
    }

    let attached = false;
    for (let j = 0; j < i; j++) {
      const parentLayer = parsedBlocks[j].layer;
      const hasNode = parentLayer.nodes.some((n) => n.id === child.parentNodeId);
      if (hasNode) {
        parentLayer.children[child.parentNodeId] = child.layer;
        attached = true;
        break;
      }
    }

    if (!attached) {
      throw new Error(
        `Could not find node "${child.parentNodeId}" for @parent in any previous layer`
      );
    }
  }

  return { root };
}

function splitIntoBlocks(source: string): string[] {
  const blocks: string[] = [];
  const lines = source.split('\n');
  let currentBlock: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim().toLowerCase();
    if (trimmed.startsWith('flowchart') || trimmed.startsWith('graph')) {
      if (currentBlock.length > 0) {
        blocks.push(currentBlock.join('\n'));
      }
      currentBlock = [line];
    } else if (currentBlock.length > 0) {
      currentBlock.push(line);
    }
  }

  if (currentBlock.length > 0) {
    blocks.push(currentBlock.join('\n'));
  }

  return blocks;
}

interface Annotations {
  layerName?: string;
  parentNodeId?: string;
  nodeDetails: Map<string, string>;
}

function extractAnnotations(block: string): { cleanBlock: string; annotations: Annotations } {
  const lines = block.split('\n');
  const cleanLines: string[] = [];
  const annotations: Annotations = { nodeDetails: new Map() };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('%%')) {
      const annotation = trimmed.slice(2).trim();

      const layerMatch = annotation.match(/^@layer\s+"([^"]+)"/);
      if (layerMatch) {
        annotations.layerName = layerMatch[1];
        continue;
      }

      const parentMatch = annotation.match(/^@parent\s+(\S+)/);
      if (parentMatch) {
        annotations.parentNodeId = parentMatch[1];
        continue;
      }

      const detailsMatch = annotation.match(/^@details\s+(\S+)\s+"((?:[^"\\]|\\.)*)"/);
      if (detailsMatch) {
        annotations.nodeDetails.set(detailsMatch[1], detailsMatch[2]);
        continue;
      }

      // Keep other %% comments (pass through to mermaid)
      cleanLines.push(line);
    } else {
      cleanLines.push(line);
    }
  }

  return { cleanBlock: cleanLines.join('\n'), annotations };
}

const NORMALIZED_DIR: Record<string, Layer['direction']> = {
  TB: 'TB',
  TD: 'TB',
  LR: 'LR',
  RL: 'RL',
  BT: 'BT',
};

const EDGE_TYPE_MAP: Record<string, Edge['endMarker']> = {
  arrow_point: 'arrow',
  arrow_circle: 'circle',
  arrow_cross: 'cross',
  double_arrow_point: 'arrow',
};

function parseStyle(styles: string[]): { fill?: string; stroke?: string } {
  const result: { fill?: string; stroke?: string } = {};
  for (const s of styles) {
    const fillMatch = s.match(/fill:([^,]+)/);
    if (fillMatch) result.fill = fillMatch[1].trim();
    const strokeMatch = s.match(/stroke:([^,]+)/);
    if (strokeMatch) result.stroke = strokeMatch[1].trim();
  }
  return result;
}

function parseLinkStyle(styles: string[]): { strokeColor?: string; strokeWidth?: number } {
  const result: { strokeColor?: string; strokeWidth?: number } = {};
  for (const s of styles) {
    const colorMatch = s.match(/stroke:([^,]+)/);
    if (colorMatch) result.strokeColor = colorMatch[1].trim();
    const widthMatch = s.match(/stroke-width:\s*(\d+(?:\.\d+)?)/);
    if (widthMatch) result.strokeWidth = parseFloat(widthMatch[1]);
  }
  return result;
}

async function parseBlockWithMermaid(
  diagram: NonNullable<typeof mermaidDiagram>,
  source: string,
  index: number,
  annotations: Annotations
): Promise<{ layer: Layer; direction: string }> {
  const db = diagram.db;
  db.clear();
  diagram.parser.parser.yy = db;

  // Add a dummy node if the block is empty (mermaid parser fails on empty graphs)
  const hasContent = source
    .split('\n')
    .slice(1)
    .some((l) => l.trim() !== '' && !l.trim().startsWith('%%'));
  const textToParse = hasContent ? source : `${source}\n  A[Empty]`;

  try {
    diagram.parser.parse(textToParse);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Mermaid parse error: ${message}`);
  }

  const vertices = db.getVertices();
  const edges = db.getEdges();
  const subgraphs = db.getSubGraphs();
  const direction = db.getDirection();

  // Resolve class definitions for node styling
  const classMap = db.classes;

  const nodes: Node[] = [];
  for (const [id, vertex] of vertices) {
    const shape = SHAPE_MAP[vertex.type] ?? 'rectangle';
    const node: Node = {
      id: vertex.id,
      label: vertex.text || vertex.id,
      shape,
    };

    // Merge class styles, inline styles (last wins)
    const allStyles: string[] = [];
    for (const className of vertex.classes) {
      const cls = classMap.get(className);
      if (cls) allStyles.push(...cls.styles);
    }
    allStyles.push(...vertex.styles);
    const { fill, stroke } = parseStyle(allStyles);
    if (fill) node.fill = fill;
    if (stroke) node.stroke = stroke;

    nodes.push(node);
  }

  // Apply details from annotations
  for (const node of nodes) {
    if (annotations.nodeDetails.has(node.id)) {
      node.details = annotations.nodeDetails.get(node.id);
    }
  }

  const mappedEdges: Edge[] = edges.map((e) => {
    const edge: Edge = {
      from: e.start,
      to: e.end,
      label: e.text || undefined,
      style: STROKE_MAP[e.stroke] ?? 'solid',
      endMarker: EDGE_TYPE_MAP[e.type] ?? 'arrow',
      markerStart: e.type === 'double_arrow_point',
    };
    if (e.style && e.style.length > 0) {
      const linkStyles = parseLinkStyle(e.style);
      if (linkStyles.strokeColor) edge.strokeColor = linkStyles.strokeColor;
      if (linkStyles.strokeWidth !== undefined) edge.strokeWidth = linkStyles.strokeWidth;
    }
    return edge;
  });

  // Build subgraph info for viewer
  const subGraphData = subgraphs.map((sg) => ({
    id: sg.id,
    title: sg.title,
    nodeIds: sg.nodes,
  }));

  const layer: Layer = {
    id: index === 0 ? 'root' : `layer-${index}`,
    name: annotations.layerName ?? (index === 0 ? 'Root' : `Layer ${index}`),
    direction: NORMALIZED_DIR[direction] ?? 'TB',
    nodes,
    edges: mappedEdges,
    children: {},
  };

  // Store subgraph info on the layer for the viewer to render
  if (subGraphData.length > 0) {
    layer.subgraphs = subGraphData;
  }

  return { layer, direction };
}
