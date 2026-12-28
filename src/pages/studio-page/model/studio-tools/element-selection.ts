import type { ClassDiagramSelection } from "../../../../entities/class-diagram";
import type { ErDiagramSelection } from "../../../../entities/er-diagram";
import type { StateDiagramSelection } from "../../../../entities/state-diagram";

export type ElementSelection = ClassDiagramSelection | ErDiagramSelection | StateDiagramSelection;

const classSelectionTypes = ["class", "namespace", "note", "relation"] as const;

export function toClassSelection(
  selection: ElementSelection | undefined,
): ClassDiagramSelection | undefined {
  const type = classSelectionTypes.find((item) => item === selection?.type);
  return selection === undefined || type === undefined ? undefined : { id: selection.id, type };
}

export function toErSelection(
  selection: ElementSelection | undefined,
): ErDiagramSelection | undefined {
  return selection?.type === "entity" || selection?.type === "relationship"
    ? { id: selection.id, type: selection.type }
    : undefined;
}

export function toStateSelection(
  selection: ElementSelection | undefined,
): StateDiagramSelection | undefined {
  return selection?.type === "state" || selection?.type === "transition"
    ? { id: selection.id, type: selection.type }
    : undefined;
}
