import type { Edge, Layer, Node, ViewerConfig } from './types.js';
import { DEFAULT_LAYOUT_CONFIG } from './types.js';
import { darkenColor } from './util.js';

export class SvgRenderer {
  constructor(
    private config: ViewerConfig,
    private viewport: SVGGElement,
    private svg: SVGSVGElement
  ) {}

  renderEdge(edge: Edge): void {
    const points = edge.points;
    if (!points || points.length === 0) return;

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      d += ` L ${points[i].x} ${points[i].y}`;
    }
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', edge.strokeColor ?? this.config.edgeColor);
    const strokeWidth = edge.strokeWidth !== undefined
      ? String(edge.strokeWidth)
      : edge.style === 'thick' ? '3' : '1.5';
    path.setAttribute('stroke-width', strokeWidth);

    const endMarkerId = edge.endMarker === 'circle' ? 'circle-marker' : edge.endMarker === 'cross' ? 'cross-marker' : 'arrowhead';
    path.setAttribute('marker-end', `url(#${endMarkerId})`);
    if (edge.markerStart) {
      path.setAttribute('marker-start', `url(#${endMarkerId})`);
    }

    if (edge.style === 'dashed') {
      path.setAttribute('stroke-dasharray', '5,5');
    }
    this.viewport.appendChild(path);

    if (edge.label && points.length > 1) {
      const midIndex = Math.floor((points.length - 1) / 2);
      const mid = points[midIndex];

      const textGroup = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      textGroup.setAttribute('x', String(mid.x));
      textGroup.setAttribute('y', String(mid.y + 7));
      textGroup.setAttribute('text-anchor', 'middle');
      textGroup.setAttribute('font-size', String(this.config.edgeLabelFontSize));
      textGroup.setAttribute('font-family', this.config.fontFamily);
      textGroup.setAttribute('fill', this.config.edgeLabelColor);
      this.renderLabelLines(textGroup, edge.label, mid.x, mid.y + 3, this.config.edgeLabelFontSize);

      const longestLine = edge.label.split('<br>').reduce((a, b) => (a.length > b.length ? a : b));
      const bbox = this.measureText(longestLine, this.config.edgeLabelFontSize);
      const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      bg.setAttribute('x', String(mid.x - bbox.width / 2 - 3));
      bg.setAttribute('y', String(mid.y + 3 - bbox.height / 2 - 1));
      bg.setAttribute('width', String(bbox.width + 6));
      bg.setAttribute('height', String(bbox.height + 4));
      bg.setAttribute('fill', '#fafafa');
      bg.setAttribute('rx', '2');

      this.viewport.appendChild(bg);
      this.viewport.appendChild(textGroup);
    }
  }

  renderNode(node: Node, currentLayer: Layer): SVGGElement {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.classList.add('plunge-node');
    group.setAttribute('data-id', node.id);
    group.style.cursor = 'default';

    const width = node.width ?? DEFAULT_LAYOUT_CONFIG.nodeWidth;
    const height = node.height ?? DEFAULT_LAYOUT_CONFIG.nodeHeight;
    const x = (node.x ?? 0) - width / 2;
    const y = (node.y ?? 0) - height / 2;
    const cx = node.x ?? 0;
    const cy = node.y ?? 0;

    let style: { fill: string; stroke: string };
    const shape = node.shape;

    if (shape === 'circle') {
      style = this.config.circleStyle;
      const ellipse = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
      ellipse.setAttribute('cx', String(cx));
      ellipse.setAttribute('cy', String(cy));
      ellipse.setAttribute('rx', String(width / 2));
      ellipse.setAttribute('ry', String(height / 2));
      ellipse.setAttribute('fill', style.fill);
      ellipse.setAttribute('stroke', style.stroke);
      ellipse.setAttribute('stroke-width', '1.5');
      group.appendChild(ellipse);
    } else if (shape === 'double_circle') {
      style = this.config.doubleCircleStyle;
      const outer = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
      outer.setAttribute('cx', String(cx));
      outer.setAttribute('cy', String(cy));
      outer.setAttribute('rx', String(width / 2));
      outer.setAttribute('ry', String(height / 2));
      outer.setAttribute('fill', style.fill);
      outer.setAttribute('stroke', style.stroke);
      outer.setAttribute('stroke-width', '1.5');
      group.appendChild(outer);
      const inner = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
      inner.setAttribute('cx', String(cx));
      inner.setAttribute('cy', String(cy));
      inner.setAttribute('rx', String(width / 2 - 3));
      inner.setAttribute('ry', String(height / 2 - 3));
      inner.setAttribute('fill', 'none');
      inner.setAttribute('stroke', style.stroke);
      inner.setAttribute('stroke-width', '1');
      group.appendChild(inner);
    } else if (shape === 'diamond') {
      style = this.config.diamondStyle;
      const rx = width / 2;
      const ry = height / 2;
      const points = `${cx} ${cy - ry}, ${cx + rx} ${cy}, ${cx} ${cy + ry}, ${cx - rx} ${cy}`;
      const polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      polygon.setAttribute('points', points);
      polygon.setAttribute('fill', style.fill);
      polygon.setAttribute('stroke', style.stroke);
      polygon.setAttribute('stroke-width', '1.5');
      group.appendChild(polygon);
    } else if (shape === 'stadium') {
      style = this.config.stadiumStyle;
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', String(x));
      rect.setAttribute('y', String(y));
      rect.setAttribute('width', String(width));
      rect.setAttribute('height', String(height));
      rect.setAttribute('rx', String(height / 2));
      rect.setAttribute('fill', style.fill);
      rect.setAttribute('stroke', style.stroke);
      rect.setAttribute('stroke-width', '1.5');
      group.appendChild(rect);
    } else if (shape === 'subroutine') {
      style = this.config.subroutineStyle;
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', String(x));
      rect.setAttribute('y', String(y));
      rect.setAttribute('width', String(width));
      rect.setAttribute('height', String(height));
      rect.setAttribute('rx', '4');
      rect.setAttribute('fill', style.fill);
      rect.setAttribute('stroke', style.stroke);
      rect.setAttribute('stroke-width', '1.5');
      group.appendChild(rect);
      const inset = 6;
      const left = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      left.setAttribute('x1', String(x + inset));
      left.setAttribute('y1', String(y));
      left.setAttribute('x2', String(x + inset));
      left.setAttribute('y2', String(y + height));
      left.setAttribute('stroke', style.stroke);
      left.setAttribute('stroke-width', '1');
      group.appendChild(left);
      const right = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      right.setAttribute('x1', String(x + width - inset));
      right.setAttribute('y1', String(y));
      right.setAttribute('x2', String(x + width - inset));
      right.setAttribute('y2', String(y + height));
      right.setAttribute('stroke', style.stroke);
      right.setAttribute('stroke-width', '1');
      group.appendChild(right);
    } else if (shape === 'cylinder') {
      style = this.config.cylinderStyle;
      const rx = width / 2;
      const ry = height / 6;
      const bodyY = y + ry;
      const bodyH = height - ry * 2;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const d = `M ${x} ${bodyY} L ${x} ${bodyY + bodyH} A ${rx} ${ry} 0 0 0 ${x + width} ${bodyY + bodyH} L ${x + width} ${bodyY} A ${rx} ${ry} 0 0 1 ${x} ${bodyY}`;
      path.setAttribute('d', d);
      path.setAttribute('fill', style.fill);
      path.setAttribute('stroke', style.stroke);
      path.setAttribute('stroke-width', '1.5');
      group.appendChild(path);
      const topEllipse = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
      topEllipse.setAttribute('cx', String(cx));
      topEllipse.setAttribute('cy', String(bodyY));
      topEllipse.setAttribute('rx', String(rx));
      topEllipse.setAttribute('ry', String(ry));
      topEllipse.setAttribute('fill', style.fill);
      topEllipse.setAttribute('stroke', style.stroke);
      topEllipse.setAttribute('stroke-width', '1.5');
      group.appendChild(topEllipse);
    } else if (shape === 'hexagon') {
      style = this.config.hexagonStyle;
      const rx = width / 2;
      const ry = height / 2;
      const inset = rx * 0.25;
      const points = `${cx - rx} ${cy}, ${cx - rx + inset} ${cy - ry}, ${cx + rx - inset} ${cy - ry}, ${cx + rx} ${cy}, ${cx + rx - inset} ${cy + ry}, ${cx - rx + inset} ${cy + ry}`;
      const polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      polygon.setAttribute('points', points);
      polygon.setAttribute('fill', style.fill);
      polygon.setAttribute('stroke', style.stroke);
      polygon.setAttribute('stroke-width', '1.5');
      group.appendChild(polygon);
    } else if (shape === 'parallelogram') {
      style = this.config.parallelogramStyle;
      const rx = width / 2;
      const ry = height / 2;
      const skew = ry * 0.6;
      const points = `${cx - rx + skew} ${cy - ry}, ${cx + rx + skew} ${cy - ry}, ${cx + rx - skew} ${cy + ry}, ${cx - rx - skew} ${cy + ry}`;
      const polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      polygon.setAttribute('points', points);
      polygon.setAttribute('fill', style.fill);
      polygon.setAttribute('stroke', style.stroke);
      polygon.setAttribute('stroke-width', '1.5');
      group.appendChild(polygon);
    } else if (shape === 'trapezoid') {
      style = this.config.trapezoidStyle;
      const rx = width / 2;
      const ry = height / 2;
      const inset = rx * 0.25;
      const points = `${cx - rx + inset} ${cy - ry}, ${cx + rx - inset} ${cy - ry}, ${cx + rx} ${cy + ry}, ${cx - rx} ${cy + ry}`;
      const polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      polygon.setAttribute('points', points);
      polygon.setAttribute('fill', style.fill);
      polygon.setAttribute('stroke', style.stroke);
      polygon.setAttribute('stroke-width', '1.5');
      group.appendChild(polygon);
    } else if (shape === 'asymmetric') {
      style = this.config.asymmetricStyle;
      const rx = width / 2;
      const ry = height / 2;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const d = `M ${cx - rx} ${cy - ry} L ${cx + rx - ry} ${cy - ry} L ${cx + rx} ${cy} L ${cx + rx - ry} ${cy + ry} L ${cx - rx} ${cy + ry} Z`;
      path.setAttribute('d', d);
      path.setAttribute('fill', style.fill);
      path.setAttribute('stroke', style.stroke);
      path.setAttribute('stroke-width', '1.5');
      group.appendChild(path);
    } else {
      style = this.config.rectangleStyle;
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', String(x));
      rect.setAttribute('y', String(y));
      rect.setAttribute('width', String(width));
      rect.setAttribute('height', String(height));
      rect.setAttribute('rx', '4');
      rect.setAttribute('fill', style.fill);
      rect.setAttribute('stroke', style.stroke);
      rect.setAttribute('stroke-width', '1.5');
      group.appendChild(rect);
    }

    // Apply node-level style overrides only to shape elements
    if (node.fill || node.stroke) {
      const shapeTags = new Set(['ellipse', 'rect', 'polygon', 'path', 'circle']);
      for (const child of Array.from(group.children)) {
        if (!shapeTags.has(child.tagName)) continue;
        if (node.fill && child.getAttribute('fill') !== 'none') {
          child.setAttribute('fill', node.fill);
        }
        if (node.stroke) child.setAttribute('stroke', node.stroke);
      }
    }

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', String(cx));
    text.setAttribute('y', String(cy + 4));
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', String(this.config.nodeFontSize));
    text.setAttribute('font-family', this.config.fontFamily);
    text.setAttribute('fill', this.config.nodeTextColor);
    this.renderLabelLines(text, node.label, cx, cy + 4, this.config.nodeFontSize);
    group.appendChild(text);

    const hasChildren = currentLayer.children[node.id] !== undefined;
    if (hasChildren) {
      group.style.cursor = 'pointer';
      const shapeTags = new Set(['ellipse', 'rect', 'polygon', 'path', 'circle']);
      for (const child of Array.from(group.children)) {
        if (!shapeTags.has(child.tagName)) continue;
        child.setAttribute('stroke-width', '2.5');
        if (!node.stroke && child.getAttribute('fill') !== 'none') {
          child.setAttribute('stroke', this.config.drillBorderColor);
        }
      }
    }

    return group;
  }

  highlightNode(group: SVGGElement, active: boolean): void {
    const shapeTags = new Set(['ellipse', 'rect', 'polygon', 'path', 'circle']);
    for (const child of Array.from(group.children)) {
      if (!shapeTags.has(child.tagName)) continue;
      if (active) {
        child.setAttribute('data-original-fill', child.getAttribute('fill') || '');
        const fill = child.getAttribute('fill') || '';
        if (fill && fill !== 'none') {
          child.setAttribute('fill', darkenColor(fill, 0.15));
        }
      } else {
        const origFill = child.getAttribute('data-original-fill');
        if (origFill !== null) child.setAttribute('fill', origFill);
        child.removeAttribute('data-original-fill');
      }
    }
  }

  renderSubgraphs(layer: Layer): void {
    const subgraphs = layer.subgraphs;
    if (!subgraphs || subgraphs.length === 0) return;

    for (const sg of subgraphs) {
      const nodePositions = layer.nodes
        .filter((n) => sg.nodeIds.includes(n.id))
        .map((n) => ({ x: n.x ?? 0, y: n.y ?? 0, w: n.width ?? DEFAULT_LAYOUT_CONFIG.nodeWidth, h: n.height ?? DEFAULT_LAYOUT_CONFIG.nodeHeight }));

      if (nodePositions.length === 0) continue;

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const pos of nodePositions) {
        minX = Math.min(minX, pos.x - pos.w / 2);
        minY = Math.min(minY, pos.y - pos.h / 2);
        maxX = Math.max(maxX, pos.x + pos.w / 2);
        maxY = Math.max(maxY, pos.y + pos.h / 2);
      }

      const padding = 20;
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', String(minX - padding));
      rect.setAttribute('y', String(minY - padding - 14));
      rect.setAttribute('width', String(maxX - minX + padding * 2));
      rect.setAttribute('height', String(maxY - minY + padding * 2 + 14));
      rect.setAttribute('rx', '6');
      rect.setAttribute('fill', this.config.subgraphBackground);
      rect.setAttribute('stroke', this.config.subgraphBorder);
      rect.setAttribute('stroke-width', '1');
      rect.setAttribute('stroke-dasharray', '3,3');
      this.viewport.appendChild(rect);

      const title = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      title.setAttribute('x', String(minX - padding + 6));
      title.setAttribute('y', String(minY - padding - 2));
      title.setAttribute('font-size', '11');
      title.setAttribute('font-family', this.config.fontFamily);
      title.setAttribute('fill', '#888');
      title.textContent = sg.title;
      this.viewport.appendChild(title);
    }
  }

  computeBoundingBox(nodes: Node[]): { minX: number; minY: number; maxX: number; maxY: number } {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const node of nodes) {
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      const w = node.width ?? DEFAULT_LAYOUT_CONFIG.nodeWidth;
      const h = node.height ?? DEFAULT_LAYOUT_CONFIG.nodeHeight;
      minX = Math.min(minX, x - w / 2);
      minY = Math.min(minY, y - h / 2);
      maxX = Math.max(maxX, x + w / 2);
      maxY = Math.max(maxY, y + h / 2);
    }

    if (!isFinite(minX)) {
      return { minX: 0, minY: 0, maxX: 100, maxY: 100 };
    }

    return { minX, minY, maxX, maxY };
  }

  measureText(text: string, fontSize: number): { width: number; height: number } {
    const measureEl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    measureEl.setAttribute('font-size', String(fontSize));
    measureEl.setAttribute('font-family', this.config.fontFamily);
    measureEl.setAttribute('visibility', 'hidden');
    measureEl.textContent = text;
    this.svg.appendChild(measureEl);
    const bbox = measureEl.getBBox();
    measureEl.remove();
    return { width: bbox.width, height: bbox.height };
  }

  private renderLabelLines(container: SVGTextElement, text: string, x: number, y: number, fontSize: number): void {
    const lines = text.split('<br>');
    const lineHeight = fontSize * 1.2;
    const startY = lines.length === 1 ? y : y - ((lines.length - 1) * lineHeight) / 2 + lineHeight / 2;

    for (let i = 0; i < lines.length; i++) {
      const tspan = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
      tspan.setAttribute('x', String(x));
      tspan.setAttribute('dy', i === 0 ? '0' : String(lineHeight));
      tspan.textContent = lines[i];
      container.appendChild(tspan);
    }
  }
}
