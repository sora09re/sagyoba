import { useState, type KeyboardEvent } from "react";
import { canFlowchartModeHaveGroups } from "../model/flowchart-node-kinds";
import { toGroupTreeItems, type FlowchartGroupTreeItem } from "../model/flowchart-group-membership";
import type { FlowchartDiagram } from "../model/types";
import type { SelectedElement } from "../model/selected-element";
import { toCanvasShortcutKey } from "../../../shared/ui/canvas";
import type { FlowCanvasElement } from "./flow-canvas-types";

export type GroupCanvasActions = {
  readonly onChangeGroupLabel: (groupId: string, label: string) => void;
  readonly onGroupNodes: (nodeIds: readonly string[]) => Promise<FlowchartDiagram | undefined>;
  readonly onMoveNodesToGroup: (nodeIds: readonly string[], groupId: string) => void;
  readonly onRemoveNodesFromGroup: (nodeIds: readonly string[]) => void;
  /** グループを選んだとき。選択を外したときは undefined。 */
  readonly onSelectGroup: (groupId?: string) => void;
};

type NodeGroupMoveItem = FlowchartGroupTreeItem & {
  /** 選んだノードがすべてこのグループに入っている。 */
  readonly isCurrent: boolean;
};

/** 選んだノードをグループに移す・グループから外す操作。ノードを選んでいないときは undefined。 */
export type NodeGroupMove = {
  readonly canRemoveFromGroup: boolean;
  readonly groupItems: readonly NodeGroupMoveItem[];
  readonly moveToGroup: (groupId: string) => void;
  readonly removeFromGroup: () => void;
};

type UseCanvasGroupsInput = GroupCanvasActions & {
  readonly canvasNodes: readonly FlowCanvasElement[];
  readonly clearElementSelection: () => void;
  readonly diagram: FlowchartDiagram;
  readonly selectedElement: SelectedElement | undefined;
  /** 親が選んでいるグループ。 */
  readonly selectedGroupId: string | undefined;
};

export type GroupOverlayActions = {
  readonly onBeginEditGroup: (groupId: string) => void;
  readonly onCommitGroupLabel: (groupId: string, label: string) => void;
  readonly onSelectGroup: (groupId: string) => void;
};

export function useCanvasGroups({
  canvasNodes,
  clearElementSelection,
  diagram,
  selectedElement,
  selectedGroupId: chosenGroupId,
  ...actions
}: UseCanvasGroupsInput) {
  const [editingId, setEditingId] = useState<string>();
  // ノードや矢印を選んだときと、元に戻すなどで消えたときは、グループの選択と編集を外す。
  const selectedGroupId =
    selectedElement === undefined
      ? diagram.groups?.find((group) => group.id === chosenGroupId)?.id
      : undefined;
  const editingGroupId = editingId === selectedGroupId ? editingId : undefined;
  const selectedNodeIds = canvasNodes
    .filter((node) => node.type === "flow-node" && node.selected === true)
    .map((node) => node.id);
  const selectGroup = (groupId: string, isEditing: boolean) => {
    clearElementSelection();
    actions.onSelectGroup(groupId);
    setEditingId(isEditing ? groupId : undefined);
  };
  const groupSelectedNodes = async () => {
    if (selectedNodeIds.length === 0) return;
    const previousGroupIds = new Set((diagram.groups ?? []).map((group) => group.id));
    const nextDiagram = await actions.onGroupNodes(selectedNodeIds);
    const newGroup = nextDiagram?.groups?.find((group) => !previousGroupIds.has(group.id));

    if (nextDiagram !== undefined && newGroup !== undefined) {
      // 作った直後はタイトルを入力する状態にする。
      selectGroup(newGroup.id, true);
    }
  };

  // システムコンテキスト図はグループ（境界）を持たない。
  const canGroupSelection = selectedNodeIds.length > 0 && canFlowchartModeHaveGroups(diagram.mode);

  return {
    canGroupSelection,
    nodeGroupMove: canFlowchartModeHaveGroups(diagram.mode)
      ? toNodeGroupMove(diagram, selectedNodeIds, actions)
      : undefined,
    clearGroupSelection: () => {
      actions.onSelectGroup();
      setEditingId(undefined);
    },
    editingGroupId,
    groupOverlayActions: toGroupOverlayActions({
      actions,
      diagram,
      onEndEdit: () => {
        setEditingId(undefined);
      },
      selectGroup,
    }),
    groupSelectedNodes,
    /** ⌘/Ctrl+G で、選んだノードをグループにする。 */
    pressKey: (event: KeyboardEvent<HTMLElement>) => {
      if (toCanvasShortcutKey(event) !== "g") return;
      // ブラウザの「次を検索」を止める。
      event.preventDefault();
      event.stopPropagation();
      if (canGroupSelection && !event.repeat) void groupSelectedNodes();
    },
    selectedGroupId,
  };
}

function toNodeGroupMove(
  diagram: FlowchartDiagram,
  selectedNodeIds: readonly string[],
  actions: GroupCanvasActions,
): NodeGroupMove | undefined {
  if (selectedNodeIds.length === 0) {
    return undefined;
  }

  const selectedNodeIdSet = new Set(selectedNodeIds);
  const selectedNodes = diagram.nodes.filter((node) => selectedNodeIdSet.has(node.id));

  return {
    canRemoveFromGroup: selectedNodes.some((node) => node.groupId !== undefined),
    groupItems: toGroupTreeItems(diagram.groups ?? []).map(({ depth, group }) => ({
      depth,
      group,
      isCurrent: selectedNodes.every((node) => node.groupId === group.id),
    })),
    moveToGroup: (groupId) => {
      actions.onMoveNodesToGroup(selectedNodeIds, groupId);
    },
    removeFromGroup: () => {
      actions.onRemoveNodesFromGroup(selectedNodeIds);
    },
  };
}

function toGroupOverlayActions({
  actions,
  diagram,
  onEndEdit,
  selectGroup,
}: {
  readonly actions: GroupCanvasActions;
  readonly diagram: FlowchartDiagram;
  readonly onEndEdit: () => void;
  readonly selectGroup: (groupId: string, isEditing: boolean) => void;
}): GroupOverlayActions {
  return {
    onBeginEditGroup: (groupId) => {
      selectGroup(groupId, true);
    },
    onCommitGroupLabel: (groupId, label) => {
      onEndEdit();
      const group = diagram.groups?.find((candidate) => candidate.id === groupId);
      const nextLabel = label.trim();

      if (group !== undefined && nextLabel !== "" && nextLabel !== group.label) {
        actions.onChangeGroupLabel(groupId, nextLabel);
      }
    },
    onSelectGroup: (groupId) => {
      selectGroup(groupId, false);
    },
  };
}
