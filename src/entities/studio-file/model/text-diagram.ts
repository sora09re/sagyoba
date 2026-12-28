import { generateClassDiagramMermaid } from "../../class-diagram/@x/studio-file";
import { generateErDiagramMermaid } from "../../er-diagram/@x/studio-file";
import { generateStateDiagramMermaid } from "../../state-diagram/@x/studio-file";
import type { TextDiagram } from "./types";

export function generateTextDiagramMermaid(diagram: TextDiagram): string {
  if (diagram.type === "class") return generateClassDiagramMermaid(diagram);
  if (diagram.type === "state") return generateStateDiagramMermaid(diagram);
  return generateErDiagramMermaid(diagram);
}
