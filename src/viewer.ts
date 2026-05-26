import type { Diagram, Layer, Node, ViewerConfig } from './types.js';
import { DEFAULT_LAYOUT_CONFIG, DEFAULT_VIEWER_CONFIG } from './types.js';
import { computeLayout } from './layout.js';
import { renderMarkdown } from './markdown.js';
import { SvgRenderer } from './svg-renderer.js';
import { escapeHtml } from './util.js';

export class Viewer {
  private container: HTMLElement;
  private diagram: Diagram;
  private navStack: Layer[];
  private wrapper: HTMLDivElement;
  private svg: SVGSVGElement;
  private viewport: SVGGElement;
  private breadcrumbEl: HTMLDivElement;
  private controlsEl: HTMLDivElement;
  private detailsPanel: HTMLDivElement;
  private detailsContent: HTMLDivElement;
  private isDetailsOpen = false;
  private config: ViewerConfig;
  private transform = { x: 0, y: 0, scale: 1 };
  private isPanning = false;
  private panStart = { x: 0, y: 0 };
  private transformStart = { x: 0, y: 0 };
  private hasDragged = false;
  private isTransitioning = false;
  private skipTransformUpdate = false;
  private hoveredNodeId: string | null = null;
  private renderer: SvgRenderer;
  private onMouseMove!: (e: MouseEvent) => void;
  private onMouseUp!: () => void;
  private onKeyDown!: (e: KeyboardEvent) => void;

  constructor(container: HTMLElement, diagram: Diagram, config?: Partial<ViewerConfig>) {
    this.container = container;
    this.diagram = diagram;
    this.navStack = [diagram.root];
    this.config = { ...DEFAULT_VIEWER_CONFIG, ...config };

    this.wrapper = document.createElement('div');
    this.wrapper.style.width = '100%';
    this.wrapper.style.height = '100%';
    this.wrapper.style.position = 'relative';
    this.wrapper.style.overflow = 'hidden';
    this.wrapper.style.background = '#fafafa';
    container.appendChild(this.wrapper);

    this.breadcrumbEl = document.createElement('div');
    this.breadcrumbEl.style.position = 'absolute';
    this.breadcrumbEl.style.top = '8px';
    this.breadcrumbEl.style.left = '8px';
    this.breadcrumbEl.style.right = '8px';
    this.breadcrumbEl.style.display = 'flex';
    this.breadcrumbEl.style.gap = '4px';
    this.breadcrumbEl.style.fontFamily = this.config.fontFamily;
    this.breadcrumbEl.style.fontSize = '14px';
    this.breadcrumbEl.style.pointerEvents = 'none';
    this.wrapper.appendChild(this.breadcrumbEl);

    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.style.width = '100%';
    this.svg.style.height = '100%';
    this.svg.style.display = 'block';
    this.svg.style.cursor = 'grab';
    this.svg.style.touchAction = 'none';

    this.onKeyDown = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape' && this.isDetailsOpen) {
        e.preventDefault();
        this.closeDetailsPanel();
      }
    };
    this.wrapper.appendChild(this.svg);

    this.viewport = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    this.viewport.style.transformOrigin = '0px 0px';
    this.svg.appendChild(this.viewport);

    this.renderer = new SvgRenderer(this.config, this.viewport, this.svg);

    this.controlsEl = document.createElement('div');
    this.controlsEl.style.position = 'absolute';
    this.controlsEl.style.bottom = '8px';
    this.controlsEl.style.left = '8px';
    this.controlsEl.style.display = 'flex';
    this.controlsEl.style.gap = '8px';
    this.controlsEl.style.alignItems = 'center';
    this.controlsEl.style.fontFamily = this.config.fontFamily;
    this.controlsEl.style.fontSize = '12px';
    this.controlsEl.style.pointerEvents = 'none';
    this.wrapper.appendChild(this.controlsEl);

    this.detailsPanel = document.createElement('div');
    this.detailsPanel.style.position = 'absolute';
    this.detailsPanel.style.top = '0';
    this.detailsPanel.style.right = '0';
    this.detailsPanel.style.width = `${this.config.panelWidth}px`;
    this.detailsPanel.style.height = '100%';
    this.detailsPanel.style.background = this.config.panelBackground;
    this.detailsPanel.style.borderLeft = '1px solid #e0e0e0';
    this.detailsPanel.style.boxShadow = '-2px 0 8px rgba(0,0,0,0.1)';
    this.detailsPanel.style.transform = 'translateX(100%)';
    this.detailsPanel.style.transition = 'transform 0.2s ease';
    this.detailsPanel.style.padding = '16px';
    this.detailsPanel.style.boxSizing = 'border-box';
    this.detailsPanel.style.overflowY = 'auto';
    this.detailsPanel.style.fontFamily = this.config.fontFamily;
    this.detailsPanel.style.fontSize = '13px';
    this.detailsPanel.style.color = this.config.panelTextColor;
    this.detailsPanel.style.pointerEvents = 'none';
    this.detailsPanel.style.zIndex = '10';
    this.wrapper.appendChild(this.detailsPanel);

    this.detailsContent = document.createElement('div');
    this.detailsPanel.appendChild(this.detailsContent);

    this.setupDefs();
    this.setupEvents();
    this.resetTransform();
    this.render();
  }

  private get currentLayer(): Layer {
    return this.navStack[this.navStack.length - 1];
  }

  private setupDefs(): void {
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');

    const arrowhead = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
    arrowhead.setAttribute('id', 'arrowhead');
    arrowhead.setAttribute('viewBox', '0 0 10 10');
    arrowhead.setAttribute('refX', '9');
    arrowhead.setAttribute('refY', '5');
    arrowhead.setAttribute('markerWidth', '6');
    arrowhead.setAttribute('markerHeight', '6');
    arrowhead.setAttribute('orient', 'auto-start-reverse');
    const arrowPoly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    arrowPoly.setAttribute('points', '0 0, 10 5, 0 10');
    arrowPoly.setAttribute('fill', this.config.edgeColor);
    arrowhead.appendChild(arrowPoly);
    defs.appendChild(arrowhead);

    const circleMarker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
    circleMarker.setAttribute('id', 'circle-marker');
    circleMarker.setAttribute('viewBox', '0 0 10 10');
    circleMarker.setAttribute('refX', '9');
    circleMarker.setAttribute('refY', '5');
    circleMarker.setAttribute('markerWidth', '6');
    circleMarker.setAttribute('markerHeight', '6');
    circleMarker.setAttribute('orient', 'auto');
    const circleEl = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circleEl.setAttribute('cx', '5');
    circleEl.setAttribute('cy', '5');
    circleEl.setAttribute('r', '3.5');
    circleEl.setAttribute('fill', 'none');
    circleEl.setAttribute('stroke', this.config.edgeColor);
    circleEl.setAttribute('stroke-width', '1.5');
    circleMarker.appendChild(circleEl);
    defs.appendChild(circleMarker);

    const crossMarker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
    crossMarker.setAttribute('id', 'cross-marker');
    crossMarker.setAttribute('viewBox', '0 0 10 10');
    crossMarker.setAttribute('refX', '9');
    crossMarker.setAttribute('refY', '5');
    crossMarker.setAttribute('markerWidth', '6');
    crossMarker.setAttribute('markerHeight', '6');
    crossMarker.setAttribute('orient', 'auto');
    const crossPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    crossPath.setAttribute('d', 'M 2 2 L 8 8 M 8 2 L 2 8');
    crossPath.setAttribute('stroke', this.config.edgeColor);
    crossPath.setAttribute('stroke-width', '1.5');
    crossPath.setAttribute('fill', 'none');
    crossMarker.appendChild(crossPath);
    defs.appendChild(crossMarker);

    this.svg.prepend(defs);
  }

  private setupEvents(): void {
    this.svg.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this.isPanning = true;
      this.hasDragged = false;
      this.panStart = { x: e.clientX, y: e.clientY };
      this.transformStart = { ...this.transform };
      this.svg.style.cursor = 'grabbing';
    });

    this.onMouseMove = (e) => {
      if (!this.isPanning) return;
      const dx = e.clientX - this.panStart.x;
      const dy = e.clientY - this.panStart.y;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        this.hasDragged = true;
      }
      this.transform.x = this.transformStart.x + dx;
      this.transform.y = this.transformStart.y + dy;
      this.updateViewportTransform();
    };
    window.addEventListener('mousemove', this.onMouseMove);

    this.onMouseUp = () => {
      if (!this.isPanning) return;
      this.isPanning = false;
      this.svg.style.cursor = 'grab';
    };
    window.addEventListener('mouseup', this.onMouseUp);

    this.svg.addEventListener('click', (e) => {
      if (this.hasDragged) return;
      const target = e.target as HTMLElement;
      const nodeGroup = target.closest('.plunge-node') as SVGGElement | null;
      if (nodeGroup) {
        const nodeId = nodeGroup.getAttribute('data-id');
        if (nodeId) {
          e.stopPropagation();
          this.handleNodeClick(nodeId);
        }
      }
    });

    this.svg.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.navStack.length > 1 && !this.isTransitioning) {
        this.animateTransition('out', () => {
          this.navStack.pop();
          this.render();
        });
      }
    });

    this.wrapper.addEventListener('mouseleave', () => {
      this.closeDetailsPanel();
    });

    this.svg.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();

        // macOS trackpad pinch-to-zoom sends wheel events with ctrlKey
        const isPinch = e.ctrlKey || e.metaKey;
        // Trackpads send deltaMode=0 (pixels); mouse wheels send deltaMode=1 (lines) or 2 (pages)
        const isTrackpad = e.deltaMode === 0;

        if (isPinch || !isTrackpad) {
          // Zoom centered at the pointer position (pinch or mouse wheel)
          const rect = this.svg.getBoundingClientRect();
          const pointerX = e.clientX - rect.left;
          const pointerY = e.clientY - rect.top;

          const zoomFactor = Math.exp(-e.deltaY * 0.005);
          const newScale = Math.max(0.1, Math.min(5, this.transform.scale * zoomFactor));

          this.transform.x = pointerX - (pointerX - this.transform.x) * (newScale / this.transform.scale);
          this.transform.y = pointerY - (pointerY - this.transform.y) * (newScale / this.transform.scale);
          this.transform.scale = newScale;
        } else {
          // Two-finger pan (trackpad, all directions)
          this.transform.x -= e.deltaX;
          this.transform.y -= e.deltaY;
        }

        this.updateViewportTransform();
        this.updateControls();
      },
      { passive: false }
    );

    document.addEventListener('keydown', this.onKeyDown);
  }

  destroy(): void {
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('keydown', this.onKeyDown);
    this.wrapper.remove();
  }

  private handleNodeClick(nodeId: string): void {
    const layer = this.currentLayer;
    const childLayer = layer.children[nodeId];
    if (childLayer && !this.isTransitioning) {
      const positioned = computeLayout(layer, { rankDir: layer.direction ?? 'TB' });
      const node = positioned.nodes.find((n) => n.id === nodeId);
      const origin = node ? { x: node.x ?? 0, y: node.y ?? 0 } : undefined;
      this.animateTransition('in', () => {
        this.navStack.push(childLayer);
        this.render();
      }, origin);
    }
  }

  private animateTransition(direction: 'in' | 'out', callback: () => void, origin?: { x: number; y: number }): void {
    if (this.isTransitioning) return;
    this.isTransitioning = true;

    const FADE_MS = 300;
    const SETTLE_MS = 500;
    const ZOOM_OUT = 0.4;
    const ZOOM_IN = 3.0;

    const oldScale = this.transform.scale;
    const oldX = this.transform.x;
    const oldY = this.transform.y;

    const keepFixed = (localX: number, localY: number, oldS: number, oldTx: number, oldTy: number, newS: number) => {
      return {
        x: oldTx + localX * (oldS - newS),
        y: oldTy + localY * (oldS - newS),
      };
    };

    const rect = this.svg.getBoundingClientRect();
    const viewportCenterX = (rect.width / 2 - oldX) / oldScale;
    const viewportCenterY = (rect.height / 2 - oldY) / oldScale;

    this.viewport.style.transition = `opacity ${FADE_MS}ms ease-in, transform ${FADE_MS}ms ease-in`;
    this.viewport.style.opacity = '0';

    if (direction === 'in') {
      const ox = origin ? origin.x : viewportCenterX;
      const oy = origin ? origin.y : viewportCenterY;
      const targetScale = oldScale * ZOOM_IN;
      const t1 = keepFixed(ox, oy, oldScale, oldX, oldY, targetScale);
      this.transform.scale = targetScale;
      this.transform.x = t1.x;
      this.transform.y = t1.y;
    } else {
      const targetScale = oldScale * ZOOM_OUT;
      const t1 = keepFixed(viewportCenterX, viewportCenterY, oldScale, oldX, oldY, targetScale);
      this.transform.scale = targetScale;
      this.transform.x = t1.x;
      this.transform.y = t1.y;
    }
    this.updateViewportTransform();

    setTimeout(() => {
      this.skipTransformUpdate = true;
      callback();
      this.skipTransformUpdate = false;

      const autoScale = this.transform.scale;
      const autoX = this.transform.x;
      const autoY = this.transform.y;

      const newViewportCenterX = (rect.width / 2 - autoX) / autoScale;
      const newViewportCenterY = (rect.height / 2 - autoY) / autoScale;

      const preservedScale = oldScale;
      this.transform.scale = preservedScale;
      this.transform.x = rect.width / 2 - newViewportCenterX * preservedScale;
      this.transform.y = rect.height / 2 - newViewportCenterY * preservedScale;

      this.viewport.style.transition = 'none';

      let startScale: number;
      if (direction === 'in') {
        startScale = preservedScale * ZOOM_OUT;
      } else {
        startScale = preservedScale * ZOOM_IN;
      }
      const t2 = keepFixed(newViewportCenterX, newViewportCenterY, preservedScale, this.transform.x, this.transform.y, startScale);
      this.transform.scale = startScale;
      this.transform.x = t2.x;
      this.transform.y = t2.y;
      this.viewport.style.opacity = '0';
      this.updateViewportTransform();

      this.viewport.getBoundingClientRect();

      this.viewport.style.transition = `transform ${SETTLE_MS}ms cubic-bezier(0.25, 0.46, 0.45, 0.94), opacity ${SETTLE_MS - 150}ms ease-out`;
      this.transform.scale = preservedScale;
      this.transform.x = rect.width / 2 - newViewportCenterX * preservedScale;
      this.transform.y = rect.height / 2 - newViewportCenterY * preservedScale;
      this.viewport.style.opacity = '1';
      this.updateViewportTransform();

      setTimeout(() => {
        this.viewport.style.transition = '';
        this.isTransitioning = false;
      }, SETTLE_MS);
    }, FADE_MS);
  }

  private navigateUp(): void {
    if (this.navStack.length > 1 && !this.isTransitioning) {
      this.animateTransition('out', () => {
        this.navStack.pop();
        this.render();
      });
    }
  }

  private navigateToIndex(index: number): void {
    if (index < 0 || index >= this.navStack.length - 1 || this.isTransitioning) return;
    this.navStack = this.navStack.slice(0, index + 1);
    this.animateTransition('out', () => {
      this.render();
    });
  }

  private resetTransform(): void {
    this.transform = { x: 0, y: 0, scale: 1 };
    this.updateViewportTransform();
    this.updateControls();
  }

  private updateViewportTransform(): void {
    this.viewport.style.transform = `translate(${this.transform.x}px, ${this.transform.y}px) scale(${this.transform.scale})`;
  }

  private updateControls(): void {
    this.controlsEl.innerHTML = '';

    const zoomOutBtn = document.createElement('button');
    zoomOutBtn.textContent = '−';
    zoomOutBtn.title = 'Zoom out';
    zoomOutBtn.style.pointerEvents = 'auto';
    zoomOutBtn.style.fontSize = '14px';
    zoomOutBtn.style.width = '28px';
    zoomOutBtn.style.height = '28px';
    zoomOutBtn.style.display = 'flex';
    zoomOutBtn.style.alignItems = 'center';
    zoomOutBtn.style.justifyContent = 'center';
    zoomOutBtn.addEventListener('click', () => this.zoomBy(0.8));
    this.controlsEl.appendChild(zoomOutBtn);

    const zoomText = document.createElement('span');
    zoomText.textContent = `${Math.round(this.transform.scale * 100)}%`;
    zoomText.style.background = 'rgba(255,255,255,0.9)';
    zoomText.style.padding = '2px 6px';
    zoomText.style.borderRadius = '4px';
    zoomText.style.border = '1px solid #ddd';
    zoomText.style.minWidth = '40px';
    zoomText.style.textAlign = 'center';
    this.controlsEl.appendChild(zoomText);

    const zoomInBtn = document.createElement('button');
    zoomInBtn.textContent = '+';
    zoomInBtn.title = 'Zoom in';
    zoomInBtn.style.pointerEvents = 'auto';
    zoomInBtn.style.fontSize = '14px';
    zoomInBtn.style.width = '28px';
    zoomInBtn.style.height = '28px';
    zoomInBtn.style.display = 'flex';
    zoomInBtn.style.alignItems = 'center';
    zoomInBtn.style.justifyContent = 'center';
    zoomInBtn.addEventListener('click', () => this.zoomBy(1.25));
    this.controlsEl.appendChild(zoomInBtn);

    const resetBtn = document.createElement('button');
    resetBtn.textContent = 'Reset View';
    resetBtn.style.pointerEvents = 'auto';
    resetBtn.style.fontSize = '12px';
    resetBtn.addEventListener('click', () => this.resetTransform());
    this.controlsEl.appendChild(resetBtn);
  }

  private zoomBy(factor: number): void {
    const newScale = Math.max(0.1, Math.min(5, this.transform.scale * factor));
    const rect = this.svg.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    this.transform.x = centerX - (centerX - this.transform.x) * (newScale / this.transform.scale);
    this.transform.y = centerY - (centerY - this.transform.y) * (newScale / this.transform.scale);
    this.transform.scale = newScale;
    this.updateViewportTransform();
    this.updateControls();
  }

  private openDetailsPanel(nodeId: string): void {
    const layer = this.currentLayer;
    const node = layer.nodes.find((n) => n.id === nodeId);
    if (!node) return;

    const childCount = layer.children[nodeId] ? layer.children[nodeId].nodes.length : 0;

    let html = '';
    html += `<h2 style="margin:0 0 8px 0;font-size:16px;">${escapeHtml(node.label)}</h2>`;
    html += `<div style="color:#666;margin-bottom:12px;font-size:12px;">ID: ${escapeHtml(node.id)}</div>`;
    if (childCount > 0) {
      html += `<div style="margin-bottom:12px;font-size:12px;">Child nodes: ${childCount}</div>`;
    }
    if (node.details) {
      html += `<hr style="border:none;border-top:1px solid #e0e0e0;margin:12px 0;">`;
      html += renderMarkdown(node.details);
    }

    this.detailsContent.innerHTML = html;
    this.detailsPanel.style.transform = 'translateX(0)';
    this.isDetailsOpen = true;
  }

  private closeDetailsPanel(): void {
    this.detailsPanel.style.transform = 'translateX(100%)';
    this.isDetailsOpen = false;
  }

  private render(): void {
    this.closeDetailsPanel();
    const layer = this.currentLayer;
    const positioned = computeLayout(layer, { rankDir: layer.direction ?? 'TB' });

    this.viewport.innerHTML = '';
    // Re-create renderer because viewport was cleared (defs are lost, but we keep defs on svg)
    // Actually, renderer doesn't store state beyond config/viewport/svg references, so it's fine
    this.renderBreadcrumbs();
    this.updateControls();

    if (positioned.nodes.length === 0) return;

    const { minX, minY, maxX, maxY } = this.renderer.computeBoundingBox(positioned.nodes);
    const boxWidth = maxX - minX;
    const boxHeight = maxY - minY;

    if (boxWidth <= 0 || boxHeight <= 0) return;
    const rect = this.svg.getBoundingClientRect();
    const svgWidth = rect.width || 800;
    const svgHeight = rect.height || 600;

    const padding = 40;
    const initialScale = Math.min(
      (svgWidth - padding * 2) / boxWidth,
      (svgHeight - padding * 2) / boxHeight,
      1
    );

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    this.transform.x = svgWidth / 2 - centerX * initialScale;
    this.transform.y = svgHeight / 2 - centerY * initialScale;
    this.transform.scale = initialScale;
    if (!this.skipTransformUpdate) {
      this.updateViewportTransform();
    }
    this.updateControls();

    for (const edge of positioned.edges) {
      this.renderer.renderEdge(edge);
    }

    this.renderer.renderSubgraphs(positioned);

    for (const node of positioned.nodes) {
      const group = this.renderer.renderNode(node, this.currentLayer);
      const hasChildren = this.currentLayer.children[node.id] !== undefined;

      group.addEventListener('mouseenter', () => {
        this.hoveredNodeId = node.id;
        if (hasChildren) {
          this.renderer.highlightNode(group, true);
        }
        this.openDetailsPanel(node.id);
      });
      group.addEventListener('mouseleave', () => {
        this.hoveredNodeId = null;
        if (hasChildren) {
          this.renderer.highlightNode(group, false);
        }
        this.closeDetailsPanel();
      });

      this.viewport.appendChild(group);
    }
  }

  private renderBreadcrumbs(): void {
    this.breadcrumbEl.innerHTML = '';
    for (let i = 0; i < this.navStack.length; i++) {
      const layer = this.navStack[i];
      const span = document.createElement('span');
      span.textContent = layer.name;
      span.style.pointerEvents = 'none';
      span.style.cursor = 'default';
      span.style.color = i < this.navStack.length - 1 ? '#666' : '#333';
      this.breadcrumbEl.appendChild(span);

      if (i < this.navStack.length - 1) {
        const sep = document.createElement('span');
        sep.textContent = '/';
        sep.style.color = '#999';
        this.breadcrumbEl.appendChild(sep);
      }
    }
  }
}
