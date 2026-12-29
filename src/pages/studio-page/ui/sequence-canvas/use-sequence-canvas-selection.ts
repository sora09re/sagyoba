import { useState } from "react";
import type { SequenceDiagram } from "../../../../entities/flowchart";
import { useDeleteSelectionShortcut } from "../../model/flowchart-editor/use-delete-selection-shortcut";
import {
  type SequenceSelection,
  type SequenceSelectionItem,
  toSequenceSelectionItems,
} from "../../model/studio-tools/sequence-selection";
import {
  removeSelection,
  type SequenceCanvasActions,
  toSelectableIds,
} from "./sequence-canvas-actions";
import { isSameSelection, type SequenceCanvasSelection } from "./sequence-message-types";
import { useEscapeToClearSelection, useWrapShortcut } from "./use-sequence-canvas-shortcuts";

export type SequenceSelectionInput = {
  readonly actions: SequenceCanvasActions;
  readonly diagram: SequenceDiagram;
  readonly onSelect: (selection: SequenceSelection) => void;
  readonly selection: SequenceSelection | undefined;
};

/** 選んだもの（編集の吹き出しと同じもの）への操作と、その場で直しているもの。 */
export function useSequenceCanvasSelection({
  actions,
  diagram,
  onSelect,
  selection: sharedSelection,
}: SequenceSelectionInput) {
  const [editingTarget, setEditing] = useState<SequenceCanvasSelection>();
  const selectedItems = toSequenceSelectionItems(sharedSelection, diagram.id).filter((item) =>
    isInDiagram(diagram, item),
  );
  const selection = selectedItems[0];
  const editing =
    editingTarget !== undefined && isInDiagram(diagram, editingTarget) ? editingTarget : undefined;
  const onSelectItems = (items: readonly SequenceSelectionItem[]) => {
    onSelect({ diagramId: diagram.id, items });
  };
  const select = (next?: SequenceCanvasSelection, additive = false) => {
    setEditing(undefined);
    onSelectItems(toNextSelection(selectedItems, next, additive));
  };
  const startEditing = (next: SequenceCanvasSelection) => {
    setEditing(next);
    onSelectItems([{ id: next.id, kind: next.kind }]);
  };
  const addAndEdit = async (
    kind: SequenceCanvasSelection["kind"],
    add: () => Promise<SequenceDiagram | undefined>,
  ) => {
    const before = new Set(toSelectableIds(diagram, kind));
    const next = await add();
    const id = toAddedId(next, kind, before);

    if (id !== undefined) {
      startEditing({ id, kind });
    }
  };
  const wrappableIds = selectedItems
    .filter((item) => item.kind !== "participant")
    .map((item) => item.id);
  const wrapSelection = () => {
    if (wrappableIds.length > 0) {
      void addAndEdit("fragment", () => actions.onWrapInFragment(wrappableIds));
    }
  };

  // 参加者には上下の場所がないので、選んでいても最後に足す。
  const addMessage = () =>
    void addAndEdit("message", () =>
      actions.onAddMessage(selection?.kind === "participant" ? undefined : selection?.id),
    );

  useDeleteSelectionShortcut({
    onDeleteSelection: () => {
      if (selection !== undefined && editing === undefined) {
        removeSelection(selection, actions);
        select();
      }
    },
  });
  useEscapeToClearSelection(() => {
    select();
  });
  useWrapShortcut(wrapSelection);

  return {
    addAndEdit,
    addMessage,
    canWrapSelection: wrappableIds.length > 0,
    editing,
    select,
    selectedItems,
    selection,
    startEditing,
    stopEditing: () => {
      setEditing(undefined);
    },
    wrapSelection,
  };
}

function toNextSelection(
  current: readonly SequenceSelectionItem[],
  next: SequenceCanvasSelection | undefined,
  additive: boolean,
): readonly SequenceSelectionItem[] {
  if (next === undefined) {
    return [];
  }

  if (!additive) {
    return [next];
  }

  return isSameSelection(current, next.kind, next.id)
    ? current.filter((item) => !(item.kind === next.kind && item.id === next.id))
    : [next, ...current];
}

function toAddedId(
  diagram: SequenceDiagram | undefined,
  kind: SequenceCanvasSelection["kind"],
  before: ReadonlySet<string>,
): string | undefined {
  return diagram === undefined
    ? undefined
    : toSelectableIds(diagram, kind).find((candidate) => !before.has(candidate));
}

function isInDiagram(diagram: SequenceDiagram, { id, kind }: SequenceSelectionItem): boolean {
  return toSelectableIds(diagram, kind).includes(id);
}
