import { Decoration } from "@codemirror/view";
import type { SyntaxNodeRef } from "@lezer/common";
import { readEditedCell } from "./edited-cell";
import type { MarkdownPainter } from "./markdown-painter";
import { createTable } from "./note-widgets";
import { editedCellMark } from "../../../../shared/ui/markdown-preview";

export function paintTable(painter: MarkdownPainter, { from, to }: SyntaxNodeRef): boolean {
  const { add, blocks, isEditing, state } = painter;
  const editedCell = readEditedCell(state, from, to);
  const isEditingRawSource = editedCell === undefined && isEditing(from, to);
  if (isEditingRawSource) return false;
  const start = state.doc.lineAt(from).from;
  const end = state.doc.lineAt(to).to;
  const text =
    editedCell === undefined
      ? state.sliceDoc(start, end)
      : `${state.sliceDoc(start, editedCell.start)} ${editedCellMark} ${state.sliceDoc(editedCell.end, end)}`;
  const widget = createTable(
    blocks,
    text,
    editedCell && { key: editedCell.key, text: editedCell.text },
  );
  add(Decoration.replace({ block: true, widget }), start, end);
  return true;
}
