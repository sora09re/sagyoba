import { createAvailableId } from "../../../shared/lib/available-id";
import { toTextWidth } from "./class-diagram-text-width";
import { escapeHtmlTags, escapeMermaidText } from "../../../shared/lib/mermaid";
import { byOrder, getNextOrder } from "../../../shared/lib/ordered-items";
import type { ClassDiagramNote } from "./class-diagram-types";
import type { ClassDiagram } from "./types";
import type { BoxPosition } from "../../../shared/lib/box-geometry";

/** キャンバスの付箋の幅と高さの見積もり。キャンバスの CSS（.class-note）と合わせる。 */
const noteMinWidth = 120;
const noteMaxWidth = 240;
const noteInlinePadding = 28;
const noteBlockPadding = 20;
const noteLineHeight = 20;

const lineBreakPattern = /\\n|<br\s*\/?\s*>/giu;

/** 付箋のおおよその大きさ。長い行は折り返す。 */
export function toClassNoteSize(note: Pick<ClassDiagramNote, "text">): {
  readonly height: number;
  readonly width: number;
} {
  const widths = note.text.split("\n").map((line) => toTextWidth(line));
  const width = Math.min(
    noteMaxWidth,
    Math.max(noteMinWidth, ...widths.map((textWidth) => textWidth + noteInlinePadding)),
  );
  const lineWidth = noteMaxWidth - noteInlinePadding;
  const lineCount = widths.reduce(
    (count, textWidth) => count + Math.max(1, Math.ceil(textWidth / lineWidth)),
    0,
  );
  return { height: noteBlockPadding + lineCount * noteLineHeight, width };
}

/** 位置が保存されていない付箋は、並び順から決めた位置に置く。 */
export function toClassNotePosition(note: ClassDiagramNote): BoxPosition {
  return note.position ?? { x: 32 + (note.order - 1) * (noteMaxWidth + 24), y: 0 };
}

/**
 * 付箋の名前を、付箋の ID ごとに決める。Mermaid の付箋には ID がないので、位置の行とコメントではこの名前で指す。
 * クラスに付けた付箋は `note:<クラスの名前>`（2枚目からは `note:<クラスの名前>:2`）、ほかは `note:1` から数える。
 * クラスの名前には「:」を使えず、数字から始めることもできないので、ほかの名前とは重ならない。
 */
export function toClassNoteTextIds(
  notes: readonly ClassDiagramNote[],
  classTextIds: ReadonlyMap<string, string>,
): ReadonlyMap<string, string> {
  const counts = new Map<string, number>();
  return new Map(
    sortNotes(notes).map((note) => {
      const target = toTargetTextId(note, classTextIds) ?? "";
      const count = (counts.get(target) ?? 0) + 1;
      counts.set(target, count);
      if (target === "") return [note.id, `note:${count}`];
      return [note.id, count === 1 ? `note:${target}` : `note:${target}:${count}`];
    }),
  );
}

function toTargetTextId(
  note: ClassDiagramNote,
  classTextIds: ReadonlyMap<string, string>,
): string | undefined {
  return note.classId === undefined ? undefined : classTextIds.get(note.classId);
}

/** 付箋と付け先のクラスをつなぐ線の ID。 */
export function toClassNoteLinkId(noteId: string): string {
  return `${noteId}:line`;
}

export function toClassNoteLine(
  note: ClassDiagramNote,
  classTextIds: ReadonlyMap<string, string>,
): string {
  const target = toTargetTextId(note, classTextIds);
  return `  note ${target === undefined ? "" : `for ${target} `}"${escapeNoteText(note.text)}"`;
}

/** Mermaid は空の引用符を読めないので、空の付箋には空白を書く。`\n` は改行と読まれるので、「\」も置き換える。 */
function escapeNoteText(text: string): string {
  if (text.trim() === "") return " ";
  return escapeHtmlTags(escapeMermaidText(text))
    .replaceAll('"', "#quot;")
    .replaceAll("\\", "#92;")
    .replaceAll("\n", "<br/>");
}

/** 付箋の改行（`\n` と `<br/>`）を、改行の文字にする。記号を戻す前に使う。 */
export function readNoteLineBreaks(text: string): string {
  return text.replaceAll(lineBreakPattern, "\n");
}

/** 付箋を足す。付け先のクラスがなければ、どこにも付けない。 */
export function addClassDiagramNote(
  diagram: ClassDiagram,
  input: {
    readonly classId?: string;
    readonly position: BoxPosition;
    readonly text: string;
  },
): ClassDiagram {
  const model = diagram.classModel;
  const notes = model.notes ?? [];
  const isKnownClass = model.classes.some((classItem) => classItem.id === input.classId);
  const note: ClassDiagramNote = {
    ...(isKnownClass ? { classId: input.classId } : {}),
    // クラスと付箋は同じキャンバスの箱になるので、ID を重ねない。
    id: createAvailableId(
      "note",
      [...notes, ...model.classes, ...(model.namespaces ?? [])].map((item) => item.id),
    ),
    order: getNextOrder(notes),
    position: input.position,
    text: input.text,
  };
  return { ...diagram, classModel: { ...model, notes: [...notes, note] } };
}

/** 付箋の文か付け先を変える。classId に undefined を渡すと、どこにも付けない。 */
export function updateClassDiagramNote(
  diagram: ClassDiagram,
  input: { readonly noteId: string } & Partial<Pick<ClassDiagramNote, "classId" | "text">>,
): ClassDiagram {
  const { noteId, ...updates } = input;
  const model = diagram.classModel;
  if (model?.notes === undefined) return diagram;
  const notes = model.notes.map((note) =>
    note.id === noteId ? Object.assign({}, note, updates) : note,
  );
  return { ...diagram, classModel: { ...model, notes } };
}

export function sortNotes(notes: readonly ClassDiagramNote[]): readonly ClassDiagramNote[] {
  return notes.toSorted(byOrder);
}
