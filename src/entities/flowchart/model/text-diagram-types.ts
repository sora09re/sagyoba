import type { ClassDiagram } from "../../class-diagram/@x/flowchart";
import type { ErDiagram } from "../../er-diagram/@x/flowchart";
import type { StateDiagram } from "./state-diagram-types";

export type TextDiagram = ClassDiagram | ErDiagram | StateDiagram;

export type TextDiagramType = TextDiagram["type"];
