import { generateFlowchartMermaid } from "./flowchart-mermaid";
import { isWrittenDocument } from "./markdown-types";
import { generateSequenceMermaid } from "./sequence-mermaid";
import { generateClassDiagramMermaid } from "./class-diagram-mermaid";
import { generateErDiagramMermaid } from "./er-diagram-mermaid";
import { generateStateDiagramMermaid } from "./state-diagram-mermaid";
import type { StudioFile, TextDiagram } from "./types";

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

function generateTextDiagramMermaid(diagram: TextDiagram): string {
  if (diagram.type === "class") return generateClassDiagramMermaid(diagram);
  if (diagram.type === "state") return generateStateDiagramMermaid(diagram);
  return generateErDiagramMermaid(diagram);
}
