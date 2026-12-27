import { generateClassDiagramMermaid } from "../../class-diagram/@x/flowchart";
import { generateErDiagramMermaid } from "../../er-diagram/@x/flowchart";
import { generateStateDiagramMermaid } from "../../state-diagram/@x/flowchart";
import type { TextDiagram } from "./types";

export function generateTextDiagramMermaid(diagram: TextDiagram): string {
  if (diagram.type === "class") return generateClassDiagramMermaid(diagram);
  if (diagram.type === "state") return generateStateDiagramMermaid(diagram);
  return generateErDiagramMermaid(diagram);
}
