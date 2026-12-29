import type { SelectedElement } from "@/entities/flowchart";
import { useDeleteSelectionShortcut } from "../../model/flowchart-editor/use-delete-selection-shortcut";
import type { FlowCanvasElement, RemoveCanvasElementsInput } from "./flow-canvas-types";

/**
 * Delete キー・Backspace キーで、選んだものを図から削除する。
 * キャンバスで選んだノード（Shift クリックや範囲選択を含む）と、選択中のノードか矢印を、
 * 1回の操作（元に戻す1回分）でまとめて消す。React Flow 自身の削除は使わない。
 * ボタンからも同じように消せるよう、削除の操作と、その対象を返す。
 */
export function useCanvasDeleteShortcut({
  canvasNodes,
  enabled,
  onRemoveElements,
  selectedElement,
}: {
  readonly canvasNodes: readonly FlowCanvasElement[];
  /** false のときは Delete キーを拾わない。 */
  readonly enabled: boolean;
  readonly onRemoveElements: (input: RemoveCanvasElementsInput) => void;
  readonly selectedElement: SelectedElement | undefined;
}) {
  const selectedElements = toRemoveElementsInput(canvasNodes, selectedElement);
  const deleteSelection = () => {
    if (selectedElements.nodeIds.length > 0 || selectedElements.edgeIds.length > 0) {
      onRemoveElements(selectedElements);
    }
  };
  useDeleteSelectionShortcut({ enabled, onDeleteSelection: deleteSelection });

  return { deleteSelection, selectedElements };
}

function toRemoveElementsInput(
  canvasNodes: readonly FlowCanvasElement[],
  selectedElement: SelectedElement | undefined,
): RemoveCanvasElementsInput {
  const nodeIds = new Set(
    canvasNodes.flatMap((node) =>
      node.type === "flow-node" && node.selected === true ? [node.id] : [],
    ),
  );
  if (selectedElement?.type === "node") nodeIds.add(selectedElement.id);

  return {
    edgeIds: selectedElement?.type === "edge" ? [selectedElement.id] : [],
    nodeIds: [...nodeIds],
  };
}
