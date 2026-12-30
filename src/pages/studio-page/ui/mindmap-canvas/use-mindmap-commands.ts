import type { KeyboardEvent, RefObject } from "react";
import {
  addMindmapTopic,
  arrangeMindmap,
  layoutMindmap,
  removeMindmapTopics,
  toMindmapEntries,
  type MindmapArrangement,
  type MindmapDiagram,
  type MindmapPlacement,
  type MindmapTopicLayout,
} from "../../../../entities/flowchart";
import { useDeleteSelectionShortcut } from "../../model/flowchart-editor/use-delete-selection-shortcut";
import { findCreatedId } from "../diagram-canvas/created-id";
import type { useTransientNodes } from "../diagram-canvas/use-transient-nodes";
import type {
  MindmapCanvasInstance,
  MindmapCanvasNode,
  MindmapCanvasProps,
} from "./mindmap-canvas-types";
import { focusTopic, revealMap, revealTopic } from "./mindmap-canvas-view";
import { findNeighbourTopicId, type ArrowKey } from "./mindmap-navigation";
import { runMindmapShortcut } from "./mindmap-shortcuts";

type MindmapCommandsInput = MindmapCanvasProps & {
  readonly canvasNodes: ReturnType<typeof useTransientNodes<MindmapCanvasNode>>;
  readonly canvasRef: RefObject<HTMLElement | null>;
  readonly instance: MindmapCanvasInstance | undefined;
  readonly layouts: readonly MindmapTopicLayout[];
  readonly onBeginEdit: (topicId: string) => void;
};

export function useMindmapCommands(input: MindmapCommandsInput) {
  const { canvasNodes, canvasRef, diagram, instance, layouts, onEdit, selection } = input;
  const { selectedIds } = canvasNodes;
  const baseTopicId = selectedIds.find((id) => id === selection?.id) ?? selectedIds.at(-1);

  const selectTopic = (id: string) => {
    canvasNodes.selectNodes([id], { id, type: "topic" });
    input.onSelect({ id, type: "topic" });
  };
  const deselect = () => {
    canvasNodes.deselectAllNodes();
    input.onClearSelection();
  };
  const moveSelection = (key: ArrowKey) => {
    const id =
      baseTopicId === undefined ? undefined : findNeighbourTopicId(layouts, baseTopicId, key);
    if (id === undefined) return;
    selectTopic(id);
    focusTopic(canvasRef.current, id);
    revealTopic(instance, canvasRef.current, layouts, id);
  };
  const addTopic = (side: MindmapPlacement["side"]) => {
    const placement = baseTopicId === undefined ? undefined : { side, topicId: baseTopicId };
    void onEdit((current) => addMindmapTopic(current, placement)).then((next) => {
      const id = findCreatedId(toTopics(diagram), toTopics(next));
      if (id === undefined || next === undefined) return;
      selectTopic(id);
      input.onBeginEdit(id);
      revealTopic(instance, canvasRef.current, layoutMindmap(next.mindmapModel), id);
    });
  };
  const addChild = () => {
    addTopic("into");
  };
  const addSibling = () => {
    addTopic("after");
  };
  const arrange = (arrangement: MindmapArrangement) => {
    void onEdit((current) => arrangeMindmap(current, arrangement)).then((next) => {
      if (next !== undefined)
        revealMap(instance, canvasRef.current, layoutMindmap(next.mindmapModel));
    });
  };
  const removableIds = selectedIds.filter((id) => id !== diagram.mindmapModel.root?.id);
  const deleteSelection = () => {
    if (removableIds.length === 0) return;
    deselect();
    void onEdit((current) => removeMindmapTopics(current, removableIds));
  };
  useDeleteSelectionShortcut({ onDeleteSelection: deleteSelection });

  return {
    addChild,
    addSibling: baseTopicId === undefined ? undefined : addSibling,
    arrange,
    deleteSelection: removableIds.length === 0 ? undefined : deleteSelection,
    handleKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const edit = () => {
        if (baseTopicId !== undefined) input.onBeginEdit(baseTopicId);
      };
      const actions = {
        addChild,
        addSibling,
        deselect,
        edit,
        moveSelection,
        select: selectTopic,
      };
      runMindmapShortcut(event, actions, baseTopicId !== undefined);
    },
    selectTopic,
  };
}

function toTopics(diagram: MindmapDiagram | undefined) {
  return toMindmapEntries(diagram?.mindmapModel.root).map(({ topic }) => topic);
}
