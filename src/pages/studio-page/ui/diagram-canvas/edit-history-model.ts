export type HistoryDirection = "redo" | "undo";

export type EditHistoryModel<Diagram> = {
  readonly expectedRedo: Diagram[];
  readonly expectedUndo: Diagram[];
};

export function isSameDiagram<Diagram extends { readonly updatedAt: string }>(
  left: Diagram,
  right: Diagram,
): boolean {
  return JSON.stringify({ ...left, updatedAt: "" }) === JSON.stringify({ ...right, updatedAt: "" });
}

export function recordEdit<Diagram extends { readonly updatedAt: string }>(
  model: EditHistoryModel<Diagram>,
  before: Diagram,
  after: Diagram,
): void {
  if (isSameDiagram(before, after)) return;
  model.expectedUndo.push(before);
  model.expectedRedo.length = 0;
}

export function replayHistory<Diagram extends { readonly updatedAt: string }>(
  model: EditHistoryModel<Diagram>,
  before: Diagram,
  after: Diagram,
  direction: HistoryDirection,
): string[] {
  const isUndo = direction === "undo";
  const expected = isUndo ? model.expectedUndo.pop() : model.expectedRedo.shift();
  if (expected !== undefined && isUndo) model.expectedRedo.unshift(before);
  if (expected !== undefined && !isUndo) model.expectedUndo.push(before);
  return isSameDiagram(after, expected ?? before)
    ? []
    : [`${direction} did not restore the expected diagram`];
}
