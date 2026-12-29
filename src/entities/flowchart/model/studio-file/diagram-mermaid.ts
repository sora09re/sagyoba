import { generateFlowchartMermaid } from "../flowchart/flowchart-mermaid";
import { isWrittenDocument } from "../document/markdown-types";
import { generateSequenceMermaid } from "../sequence/sequence-mermaid";
import { generateTextDiagramMermaid } from "./text-diagram";
import type { StudioFile } from "./types";

/** 図の Mermaid。ノートと HTML は、書いた文をそのまま返す。 */
export function generateDiagramMermaid(diagram: StudioFile): string {
  if (isWrittenDocument(diagram)) {
    return diagram.text;
  }

  if (diagram.type === "sequence") {
    return generateSequenceMermaid(diagram);
  }

  if (diagram.type === "flowchart") {
    return generateFlowchartMermaid(diagram);
  }

  return generateTextDiagramMermaid(diagram);
}
