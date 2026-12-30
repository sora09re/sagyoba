import { useState } from "react";
import { useTransientNodes } from "../diagram-canvas/use-transient-nodes";
import { toStateCanvasNodes, type StateCanvasNodesInput } from "./state-canvas-nodes";

type UseStateCanvasNodesInput = Omit<
  StateCanvasNodesInput,
  "editingStateId" | "onBeginEdit" | "onCancelEdit"
> & {
  readonly diagramKey: string;
};

export function useStateCanvasNodes(input: UseStateCanvasNodesInput) {
  const [editingStateId, setEditingStateId] = useState<string | undefined>();
  const canvasNodes = useTransientNodes({
    diagramKey: input.diagramKey,
    nodes: toStateCanvasNodes({
      ...input,
      editingStateId,
      onBeginEdit: setEditingStateId,
      onCancelEdit: () => {
        setEditingStateId(undefined);
      },
      onCommitLabel: (stateId, label) => {
        setEditingStateId(undefined);
        input.onCommitLabel(stateId, label);
      },
    }),
    selection: input.selection,
  });

  return { ...canvasNodes, editingStateId, setEditingStateId };
}
