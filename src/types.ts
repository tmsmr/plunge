export type NodeShape =
  | 'rectangle'
  | 'circle'
  | 'diamond'
  | 'stadium'
  | 'subroutine'
  | 'cylinder'
  | 'hexagon'
  | 'parallelogram'
  | 'trapezoid'
  | 'asymmetric'
  | 'double_circle';

export type EdgeStyle = 'solid' | 'dashed' | 'thick';

export interface Node {
  id: string;
  label: string;
  shape: NodeShape;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  details?: string;
  fill?: string;
  stroke?: string;
}

export interface Edge {
  from: string;
  to: string;
  label?: string;
  style: EdgeStyle;
  points?: { x: number; y: number }[];
  endMarker?: 'arrow' | 'circle' | 'cross';
  markerStart?: boolean;
  strokeColor?: string;
  strokeWidth?: number;
}

export interface SubGraph {
  id: string;
  title: string;
  nodeIds: string[];
}

export interface Layer {
  id: string;
  name: string;
  direction?: 'TB' | 'LR' | 'BT' | 'RL';
  nodes: Node[];
  edges: Edge[];
  children: Record<string, Layer>;
  subgraphs?: SubGraph[];
}

export interface Diagram {
  root: Layer;
}

export interface LayoutConfig {
  rankDir: 'TB' | 'LR' | 'BT' | 'RL';
  edgeStyle: 'curved' | 'orthogonal';
  nodeWidth: number;
  nodeHeight: number;
  rankSep: number;
  nodeSep: number;
  edgeSep: number;
}

export const DEFAULT_LAYOUT_CONFIG: LayoutConfig = {
  rankDir: 'TB',
  edgeStyle: 'curved',
  nodeWidth: 120,
  nodeHeight: 40,
  rankSep: 50,
  nodeSep: 50,
  edgeSep: 10,
};

export interface ShapeStyle {
  fill: string;
  stroke: string;
}

export interface ViewerConfig {
  rectangleStyle: ShapeStyle;
  circleStyle: ShapeStyle;
  diamondStyle: ShapeStyle;
  stadiumStyle: ShapeStyle;
  subroutineStyle: ShapeStyle;
  cylinderStyle: ShapeStyle;
  hexagonStyle: ShapeStyle;
  parallelogramStyle: ShapeStyle;
  trapezoidStyle: ShapeStyle;
  asymmetricStyle: ShapeStyle;
  doubleCircleStyle: ShapeStyle;
  edgeColor: string;
  edgeLabelColor: string;
  nodeTextColor: string;
  fontFamily: string;
  nodeFontSize: number;
  edgeLabelFontSize: number;
  panelWidth: number;
  panelBackground: string;
  panelTextColor: string;
  drillBorderColor: string;
  subgraphBackground: string;
  subgraphBorder: string;
}

export const DEFAULT_VIEWER_CONFIG: ViewerConfig = {
  rectangleStyle: { fill: '#ffffff', stroke: '#333333' },
  circleStyle: { fill: '#ffffff', stroke: '#333333' },
  diamondStyle: { fill: '#ffffff', stroke: '#333333' },
  stadiumStyle: { fill: '#ffffff', stroke: '#333333' },
  subroutineStyle: { fill: '#ffffff', stroke: '#333333' },
  cylinderStyle: { fill: '#ffffff', stroke: '#333333' },
  hexagonStyle: { fill: '#ffffff', stroke: '#333333' },
  parallelogramStyle: { fill: '#ffffff', stroke: '#333333' },
  trapezoidStyle: { fill: '#ffffff', stroke: '#333333' },
  asymmetricStyle: { fill: '#ffffff', stroke: '#333333' },
  doubleCircleStyle: { fill: '#ffffff', stroke: '#333333' },
  edgeColor: '#333333',
  edgeLabelColor: '#333333',
  nodeTextColor: '#333333',
  fontFamily: 'system-ui, sans-serif',
  nodeFontSize: 12,
  edgeLabelFontSize: 11,
  panelWidth: 280,
  panelBackground: '#fafafa',
  panelTextColor: '#333333',
  drillBorderColor: '#333333',
  subgraphBackground: 'rgba(0,0,0,0.03)',
  subgraphBorder: '#ccc',
};
