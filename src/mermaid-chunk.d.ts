declare module 'mermaid/dist/chunks/mermaid.core/flowDiagram-I6XJVG4X.mjs' {
  interface MermaidDB {
    clear(): void;
    getVertices(): Map<
      string,
      {
        id: string;
        text: string;
        type: string;
        labelType: string;
        domId: string;
        styles: string[];
        classes: string[];
        props: Record<string, unknown>;
      }
    >;
    getEdges(): Array<{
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
    }>;
    classes: Map<
      string,
      {
        id: string;
        styles: string[];
        textStyles: string[];
      }
    >;
    getSubGraphs(): Array<{
      id: string;
      nodes: string[];
      title: string;
      classes: string[];
      dir: string;
      labelType: string;
    }>;
    getDirection(): string;
  }

  interface MermaidParser {
    parse(text: string): unknown;
    parser: { yy: unknown };
  }

  export const diagram: {
    db: MermaidDB;
    parser: MermaidParser;
  };
}
