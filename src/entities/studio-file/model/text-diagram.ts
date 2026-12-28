import { generateClassDiagramMermaid } from "@/entities/class-diagram/@x/studio-file";
import { generateErDiagramMermaid } from "@/entities/er-diagram/@x/studio-file";
import { generateStateDiagramMermaid } from "@/entities/state-diagram/@x/studio-file";
import type { TextDiagram } from "./types";

export function generateTextDiagramMermaid(diagram: TextDiagram): string {
  if (diagram.type === "class") return generateClassDiagramMermaid(diagram);
  if (diagram.type === "state") return generateStateDiagramMermaid(diagram);
  return generateErDiagramMermaid(diagram);
}
