import { useRef, useState } from "react";
import { updateStateDiagramState, type StateDiagramModel } from "../../../../entities/flowchart";
import type { StateDiagramCanvasProps } from "./state-canvas-types";
import { toDraggedStateCanvasEdges } from "./state-canvas-edges";
import { useStateCanvasCommands } from "./use-state-canvas-commands";
import { useStateCanvasNodes } from "./use-state-canvas-nodes";
import { useStateCanvasSelection } from "./use-state-canvas-selection";
import { useStateConnection } from "./use-state-connection";
import { useStateDrop } from "./use-state-drop";
import { useStateNotice } from "./use-state-notice";
import { useCanvasKeyDown } from "../diagram-canvas/use-canvas-keydown";

export function useStateDiagramCanvas(props: StateDiagramCanvasProps) {
  const { diagram, onEdit } = props;
  const model: StateDiagramModel = diagram.stateModel;
  const canvasRef = useRef<HTMLElement>(null);
  const notice = useStateNotice();
  const commands = useStateCanvasCommands(props, canvasRef);
  const connection = useStateConnection({
    model,
    onConnect: commands.connectStates,
    showNotice: notice.showNotice,
    toFlowPosition: commands.toFlowPosition,
  });
  // 離しても図が変わらなかったときは、ドラッグ中の位置を捨てて元の位置に戻す。
  const [refusedDropCount, setRefusedDropCount] = useState(0);
  const drop = useStateDrop({
    diagram,
    model,
    onEdit: (edit) => void onEdit(edit),
    onRefused: (message) => {
      setRefusedDropCount((count) => count + 1);
      if (message !== undefined) notice.showNotice(message);
    },
  });
  const canvasNodes = useStateCanvasNodes({
    diagramKey: `${diagram.id}:${diagram.updatedAt}:${refusedDropCount}`,
    dropTargetStateId: drop.dropTargetStateId,
    isUnconnectable: connection.isUnconnectable,
    layoutModel: drop.layoutModel,
    model,
    onCommitLabel: (stateId, label) => {
      const nextLabel = label.trim();
      if (nextLabel === "") return;
      void onEdit((current) => updateStateDiagramState(current, { label: nextLabel, stateId }));
    },
    onSelectComposite: (stateId) => {
      props.onSelect({ id: stateId, type: "state" });
    },
    selection: props.selection,
  });
  const { clipboard, handleKeyDown, selectionActions } = useStateCanvasSelection({
    canvasNodes,
    model,
    props,
    showNotice: notice.showNotice,
  });
  useCanvasKeyDown(canvasRef, handleKeyDown);

  return {
    ...commands,
    canvasNodes,
    canvasRef,
    clipboard,
    connection,
    drop,
    edges: toDraggedStateCanvasEdges({
      layoutModel: drop.layoutModel,
      model,
      nodes: canvasNodes.nodes,
      onSelect: (transitionId) => {
        props.onSelect({ id: transitionId, type: "transition" });
      },
      selection: props.selection,
    }),
    notice: notice.notice,
    selectedComposite: model.states.find(
      (state) =>
        state.kind === "composite" &&
        props.selection?.type === "state" &&
        props.selection.id === state.id,
    ),
    selectionActions,
  };
}
