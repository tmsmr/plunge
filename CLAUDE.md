# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Plunge is a vanilla TypeScript browser app that turns plain-text Mermaid flowcharts into interactive, drill-down architecture diagrams. Engineers click into nodes to zoom through system, component, and class-level views.

## Build & Development

This project uses **Vite** for bundling and the **mermaid** library for flowchart parsing.

- **Dev server:** `npm run dev` — starts Vite on `http://localhost:5173/`
- **Build:** `npm run build` — `tsc && vite build`, outputs to `dist/`
- **Tests:** `npm test` (or `vitest run`) — parser and layout logic tested under Node/Vitest with JSDOM + DOMPurify setup

## High-Level Architecture

The app has three independent layers with explicit interfaces:

1. **Parser** (`src/mermaid-parser.ts`) — adapts the official mermaid flowchart parser to build a plain, immutable tree of layers. Pre-processes custom annotations (`@layer`, `@parent`, `@details`) before passing to mermaid. Extracts direction, subgraphs, inline styles, class definitions, edge markers, and link styles from the mermaid AST.
2. **Layout Engine** (`src/layout.ts`) — uses `@dagrejs/dagre` (bundled by Vite) to compute node positions for any layer on demand. Respects the layer's parsed direction (`TB`/`LR`/`BT`/`RL`).
3. **Viewer** (`src/viewer.ts`) — renders SVG with pan/zoom, click-to-drill navigation, breadcrumbs, details panel, and zoom controls. This is the only layer that touches the DOM. Supports all 11 mermaid node shapes, 3 edge styles, circle/cross end markers, bidirectional arrows, node style overrides, and multi-line labels.
4. **Markdown Renderer** (`src/markdown.ts`) — minimal zero-dependency markdown-to-HTML converter used by the details panel. Supports headers, bold, italic, inline/code blocks, links, and lists.

### Key Constraints

- **Immutable data.** The parser returns a plain object tree. The viewer may maintain its own navigation stack but must not mutate the original layer tree.
- **Browser-only code.** DOM-dependent code lives exclusively in the viewer. Parser and layout must remain testable in Node/Vitest without a browser environment.

## Input Format

The source file is a single `.mermaid`-style text file containing multiple `flowchart` blocks. The first block is the root layer; subsequent blocks are child layers linked via `%% @parent NodeId`. Annotations include:

- `%% @layer "Name"` — assigns a name to the current block
- `%% @parent NodeId` — attaches the current block as a child layer of the specified node
- `%% @details NodeId "Text"` — attaches markdown documentation to a node, shown in the details panel

Supported node shapes: `A[label]`, `A((label))`, `A{label}`, `A([stadium])`, `A[[subroutine]]`, `A[(cylinder)]`, `A{{hexagon}}`, `A[/parallelogram/]`, `A[/trapezoid\]`, `A>asymmetric]`, `A(((double circle)))`.

Supported edge variants: `-->`, `-.->`, `==>`, `--o`, `--x`, `<-->`.

Supported mermaid directives: `classDef`, `class`, `style`, `linkStyle`, `subgraph`.

### Viewer Interactions

- **Drill down:** Click a node with a child layer (indicated by a green dot) to zoom into its internal structure.
- **Navigate up:** Click empty canvas, press Escape/Backspace, or zoom out past the threshold (scale < 0.4) while at a child layer.
- **Details panel:** Click the blue "i" badge on any node to open a slide-out panel showing node ID, label, child count, and rendered `@details` markdown. Press Escape or click outside to close.
- **Pan/zoom:** Click-drag to pan, scroll wheel to zoom. Use the "Reset View" button to reset.

## Demo / Editor

`index.html` at the repo root provides a standalone live editor page with a text editor and a live-rendered diagram for rapid iteration. It includes a manual re-render trigger after editing source text.
