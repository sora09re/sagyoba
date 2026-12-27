import type { ClassDiagram } from "./class-diagram-types";
import type { ErDiagram } from "./er-diagram-types";
import type { StateDiagram } from "./state-diagram-types";

export type TextDiagram = ClassDiagram | ErDiagram | StateDiagram;

export type TextDiagramType = TextDiagram["type"];
