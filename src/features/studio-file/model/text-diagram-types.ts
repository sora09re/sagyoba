import type { ClassDiagram } from "../../../entities/class-diagram";
import type { ErDiagram } from "../../../entities/er-diagram";
import type { StateDiagram } from "../../../entities/state-diagram";

export type TextDiagram = ClassDiagram | ErDiagram | StateDiagram;
