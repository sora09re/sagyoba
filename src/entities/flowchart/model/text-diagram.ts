import { generateClassDiagramMermaid } from "./class-diagram-mermaid";
import { generateErDiagramMermaid } from "./er-diagram-mermaid";
import { generateMindmapMermaid } from "./mindmap-mermaid";
import { generateStateDiagramMermaid } from "./state-diagram-mermaid";
import type { TextDiagram } from "./types";

export function generateTextDiagramMermaid(diagram: TextDiagram): string {
  if (diagram.type === "class") return generateClassDiagramMermaid(diagram);
  if (diagram.type === "state") return generateStateDiagramMermaid(diagram);
  if (diagram.type === "mindmap") return generateMindmapMermaid(diagram);
  return generateErDiagramMermaid(diagram);
}
