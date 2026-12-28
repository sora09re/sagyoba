import type { EditorView } from "@codemirror/view";
import { readListLine } from "./list-line";

export type LineMark = "heading" | "list" | "todo";

const headingPattern = /^(?<level>#{1,6})[ \t]+/u;
const deepestHeading = 3;

/** 選んでいる行を、見出し・箇条書き・ToDo にする。もうそうなっていれば、ふつうの行に戻す。 */
export function toggleLineMark(view: EditorView, mark: LineMark): void {
  const { state } = view;
  const { from, to } = state.selection.main;
  const first = state.doc.lineAt(from);
  const last = state.doc.lineAt(to);
  const next = toNextMark(first.text, mark);
  const lines = Array.from({ length: last.number - first.number + 1 }, (_, index) =>
    state.doc.line(first.number + index),
  );
  const changes = state.changes(
    lines
      .filter(({ text }) => lines.length === 1 || text.trim() !== "")
      .map((line) => {
        const { indent, length } = readMark(line.text);
        const insert = mark === "heading" ? next : line.text.slice(0, indent) + next;
        return { from: line.from, insert, to: line.from + length };
      }),
  );
  view.dispatch({
    changes,
    scrollIntoView: true,
    // 足した印の後ろに、カーソルを置く。
    selection: state.selection.map(changes, 1),
    userEvent: "input",
  });
}

/** カーソルのある行の文を、字下げと印を除いて選ぶ。 */
export function selectLineText(view: EditorView): void {
  const { from, text, to } = view.state.doc.lineAt(view.state.selection.main.head);
  view.dispatch({ selection: { anchor: from + readMark(text).length, head: to } });
}

function toNextMark(text: string, mark: LineMark): string {
  if (mark === "heading") return toNextHeading(text);
  const item = readListLine(text);
  const isTodo = item?.check !== undefined;
  if (mark === "todo") return isTodo ? "" : "- [ ] ";
  return item?.label === "•" && !isTodo ? "" : "- ";
}

/** 見出しは、押すたびに1段ずつ小さくし、最後に外す。 */
function toNextHeading(text: string): string {
  const level = headingPattern.exec(text)?.groups?.level.length ?? 0;
  return level < deepestHeading ? `${"#".repeat(level + 1)} ` : "";
}

/** 行の頭にある、字下げと印の長さ。 */
function readMark(text: string): { readonly indent: number; readonly length: number } {
  const item = readListLine(text);
  if (item !== undefined) return { indent: item.indent, length: item.contentStart };
  const heading = headingPattern.exec(text)?.[0].length;
  const indent = /^[ \t]*/u.exec(text)?.[0].length ?? 0;
  return heading === undefined ? { indent, length: indent } : { indent: 0, length: heading };
}
