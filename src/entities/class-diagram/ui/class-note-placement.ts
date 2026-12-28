import {
  addClassDiagramNote,
  toClassNoteSize,
  updateClassDiagramNote,
} from "../model/class-diagram-notes";
import { toClassNodeSize, toClassPosition } from "../model/class-diagram-geometry";
import type { ClassDiagram } from "../model/types";
import type { TextDiagramPosition } from "../../../shared/lib/geometry";
import { t } from "../../../shared/lib/i18n";
import { roundPosition } from "../../../shared/ui/canvas";

export function hasNote(diagram: ClassDiagram, ids: readonly string[]): boolean {
  return (diagram.classModel.notes ?? []).some((note) => ids.includes(note.id));
}

/** 付箋とクラスをつないだら、その付箋をクラスに付ける。付箋どうしはつながない。 */
export function attachNote(diagram: ClassDiagram, fromId: string, toId: string): ClassDiagram {
  const isFromNote = hasNote(diagram, [fromId]);
  if (isFromNote && hasNote(diagram, [toId])) return diagram;
  return updateClassDiagramNote(diagram, {
    classId: isFromNote ? toId : fromId,
    noteId: isFromNote ? fromId : toId,
  });
}

const noteGap = 48;

/** 選んだクラスの右に付箋を置く。そこにほかの付箋があれば、その下にずらす。 */
export function addNoteNearClass(
  diagram: ClassDiagram,
  classId: string | undefined,
  center: TextDiagramPosition,
): ClassDiagram {
  const text = t("付箋");
  const size = toClassNoteSize({ text });
  const target = diagram.classModel.classes.find((classItem) => classItem.id === classId);
  if (target === undefined) {
    const position = { x: center.x - size.width / 2, y: center.y - size.height / 2 };
    return addClassDiagramNote(diagram, { position: roundPosition(position), text });
  }
  const { x, y } = toClassPosition(target);
  const attached = (diagram.classModel.notes ?? []).filter((note) => note.classId === classId);
  const top = Math.max(
    y,
    ...attached.map((note) => (note.position?.y ?? y) + toClassNoteSize(note).height + 16),
  );
  const position = { x: x + toClassNodeSize(target).width + noteGap, y: top };
  return addClassDiagramNote(diagram, { classId, position: roundPosition(position), text });
}
