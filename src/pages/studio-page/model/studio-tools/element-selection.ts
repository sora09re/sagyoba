export type ClassDiagramSelection = {
  readonly id: string;
  readonly type: "class" | "namespace" | "note" | "relation";
};
export type ErDiagramSelection = { readonly id: string; readonly type: "entity" | "relationship" };
export type MindmapSelection = { readonly id: string; readonly type: "topic" };
export type StateDiagramSelection = { readonly id: string; readonly type: "state" | "transition" };

/** クラス図・ER 図・状態遷移図・マインドマップで、主に選んでいるもの（編集の吹き出しに出すもの）。 */
export type ElementSelection =
  | ClassDiagramSelection
  | ErDiagramSelection
  | MindmapSelection
  | StateDiagramSelection;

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

export function toMindmapSelection(
  selection: ElementSelection | undefined,
): MindmapSelection | undefined {
  return selection?.type === "topic" ? { id: selection.id, type: "topic" } : undefined;
}
