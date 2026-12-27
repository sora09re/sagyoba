import { arrangeClasses } from "./class-diagram-arrange";
import { sortNotes } from "./class-diagram-notes";
import {
  applyPosition,
  readLayoutComments,
  writeLayoutComments,
} from "../../../shared/lib/diagram-file-format";
import { byOrder } from "../../../shared/lib/ordered-items";
import type { ClassDiagram, ClassDiagramModel } from "./class-diagram-types";
import type { BoxPosition } from "../../../shared/lib/box-geometry";

/**
 * クラスを dagre で上から下へ並べる。継承・実装は親を上に置くため、Mermaid と同じく親から子へ向きをそろえる。
 * 継承・実装が無い図（状態の型の図など）は、縦に長くなりすぎないよう、横向きや折り返した並べ方も比べて選ぶ。
 * 位置だけを変え、ほかの中身は変えない。
 */
export function layoutClassDiagram(diagram: ClassDiagram): ClassDiagram {
  const model = diagram.classModel;
  if (model.classes.length + (model.notes ?? []).length === 0) return diagram;
  return { ...diagram, classModel: withPositions(model, arrangeClasses(model)) };
}

/**
 * 読み込んだクラス図を並べる。位置の行（`%% layout <クラスの ID> <x> <y>`）があるクラスはその位置に置き、
 * ないクラスは自動で並べた位置に置く。
 */
export function layoutImportedClassDiagram(diagram: ClassDiagram, code: string): ClassDiagram {
  return applyClassPositions(layoutClassDiagram(diagram), readLayoutComments(code));
}

/** 位置が分かっているクラスだけ、その位置に置く。ほかのクラスは今の位置のまま。 */
export function applyClassPositions(
  diagram: ClassDiagram,
  positions: ReadonlyMap<string, BoxPosition>,
): ClassDiagram {
  const model = diagram.classModel;
  if (positions.size === 0) return diagram;
  return { ...diagram, classModel: withPositions(model, positions) };
}

/** Mermaid のコードの位置の行を、クラスの今の位置で書き直す。ほかの行はそのまま残す。 */
export function writeClassLayoutComments(code: string, diagram: ClassDiagram): string {
  return writeLayoutComments(
    code,
    [
      ...diagram.classModel.classes.toSorted(byOrder),
      ...sortNotes(diagram.classModel.notes ?? []),
    ].flatMap(({ id, position }) => (position === undefined ? [] : [{ id, position }])),
  );
}

function withPositions(
  model: ClassDiagramModel,
  positions: ReadonlyMap<string, BoxPosition>,
): ClassDiagramModel {
  return {
    ...model,
    classes: model.classes.map((classItem) => applyPosition(classItem, positions)),
    ...(model.notes === undefined
      ? {}
      : { notes: model.notes.map((note) => applyPosition(note, positions)) }),
  };
}
