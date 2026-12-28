import { generateClassDiagramMermaid } from "../../../entities/class-diagram";
import { generateErDiagramMermaid } from "../../../entities/er-diagram";
import { generateStateDiagramMermaid } from "../../../entities/state-diagram";
import type { TextDiagram } from "./text-diagram-types";

export function generateTextDiagramMermaid(diagram: TextDiagram): string {
  if (diagram.type === "class") return generateClassDiagramMermaid(diagram);
  if (diagram.type === "state") return generateStateDiagramMermaid(diagram);
  return generateErDiagramMermaid(diagram);
}
