import { generateClassDiagramMermaid } from "../class-diagram/class-diagram-mermaid";
import { generateErDiagramMermaid } from "../er-diagram/er-diagram-mermaid";
import { generateStateDiagramMermaid } from "../state-diagram/state-diagram-mermaid";
import type { TextDiagram } from "./types";

export function generateTextDiagramMermaid(diagram: TextDiagram): string {
  if (diagram.type === "class") return generateClassDiagramMermaid(diagram);
  if (diagram.type === "state") return generateStateDiagramMermaid(diagram);
  return generateErDiagramMermaid(diagram);
}
