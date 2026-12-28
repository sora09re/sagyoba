import { deleteCharForward } from "@codemirror/commands";
import { syntaxTree } from "@codemirror/language";
import { insertNewlineContinueMarkupCommand, markdownKeymap } from "@codemirror/lang-markdown";
import { type ChangeSpec, EditorSelection, EditorState, type Line } from "@codemirror/state";
import type { Command, EditorView, KeyBinding } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { readListLine } from "./list-line";
import { toggleTodoAt } from "./note-widgets";

type ListPlace = {
  readonly item: NonNullable<ReturnType<typeof readListLine>>;
  readonly line: Line;
  readonly start: number;
};

/** position の行がリストなら、その行。コードの中の「- 」は、リストではない。 */
function findListPlace(state: EditorState, position: number): ListPlace | undefined {
  const line = state.doc.lineAt(position);
  const item = readListLine(line.text);
  if (item === undefined || findListItem(state, line, item.indent) === undefined) return undefined;
  return { item, line, start: line.from + item.contentStart };
}

function findListItem(state: EditorState, line: Line, indent: number): SyntaxNode | undefined {
  let node: SyntaxNode | null = syntaxTree(state).resolveInner(line.from + indent, 1);
  while (node !== null && node.name !== "ListItem") node = node.parent;
  return node ?? undefined;
}

/** カーソルが、リストの文の先頭にあるとき。 */
function findListStart(state: EditorState): ListPlace | undefined {
  const { empty, head } = state.selection.main;
  const place = empty ? findListPlace(state, head) : undefined;
  return place?.start === head ? place : undefined;
}

/** リストの印の左には、カーソルを置かない。そこに打つと、リストが崩れる。 */
export const keepCaretAfterMark = EditorState.transactionFilter.of((transaction) => {
  const { newSelection, selection, state } = transaction;
  const { empty, head } = newSelection.main;
  if (selection === undefined || !empty || newSelection.ranges.length > 1) return transaction;
  const place = findListPlace(state, head);
  if (place === undefined || head >= place.start) return transaction;
  return [transaction, { selection: { anchor: place.start }, sequential: true }];
});

/** リストの文の先頭から左へ行くと、前の行の終わりへ移る。 */
const moveBeforeItem: Command = (view) => {
  const place = findListStart(view.state);
  if (place === undefined) return false;
  if (place.line.from === 0) return true;
  view.dispatch({
    scrollIntoView: true,
    selection: EditorSelection.cursor(place.line.from - 1),
    userEvent: "select",
  });
  return true;
};

/** リストの文の先頭で消すと、中のリストは1段上げ、そうでなければふつうの行に戻す。 */
const removeMark: Command = (view) => {
  const place = findListStart(view.state);
  if (place === undefined) return false;
  if (place.item.indent > 0) return nestItem(view, false);
  view.dispatch({
    changes: { from: place.line.from, to: place.start },
    scrollIntoView: true,
    userEvent: "delete.backward",
  });
  return true;
};

/** 行の終わりで次の行をつなぐとき、次の行のリストの印は残さない。 */
const joinNextItem: Command = (view) => {
  const { empty, head } = view.state.selection.main;
  const line = view.state.doc.lineAt(head);
  if (!empty || head !== line.to || line.number === view.state.doc.lines) return false;
  const next = findListPlace(view.state, line.to + 1);
  if (next === undefined) return deleteCharForward(view);
  view.dispatch({ changes: { from: head, to: next.start }, userEvent: "delete.forward" });
  return true;
};

export const nest: Command = (view) => nestItem(view, true);
export const unnest: Command = (view) => nestItem(view, false);

/** 選んでいる項目を、中のリストごと1段下げる（上げる）。リストでなければ、Tab はいつもの動きにする。 */
function nestItem(view: EditorView, isDeeper: boolean): boolean {
  const { state } = view;
  const { from, to } = state.selection.main;
  const place = findListPlace(state, from);
  if (place === undefined) return false;
  const { indent } = place.item;
  const outer = findOuterItem(state, place.line, isDeeper ? indent : indent - 1);
  // はじめの項目は下げられず、いちばん外の項目は上げられない。
  if (outer === undefined) return true;
  const shift = (isDeeper ? outer.indent + outer.nestWidth : outer.indent) - indent;
  if (shift === 0) return true;
  const end = Math.max(to, findListItem(state, place.line, indent)?.to ?? to);
  view.dispatch({
    changes: shiftLines(state, place.line.number, state.doc.lineAt(end).number, shift),
    scrollIntoView: true,
    userEvent: "input.indent",
  });
  return true;
}

function shiftLines(state: EditorState, first: number, last: number, shift: number) {
  const changes: ChangeSpec[] = [];
  for (let number = first; number <= last; number += 1) {
    const { from, text } = state.doc.line(number);
    if (text.trim() === "") continue;
    const spaces = /^[ \t]*/u.exec(text)?.[0].length ?? 0;
    changes.push(
      shift > 0
        ? { from, insert: " ".repeat(shift) }
        : { from, to: from + Math.min(spaces, -shift) },
    );
  }
  return changes;
}

/** 上へたどって、はじめに見つかる、limit までしか下げていない項目。 */
function findOuterItem(state: EditorState, line: Line, limit: number) {
  let outer: ListPlace["item"] | undefined;
  for (let number = line.number - 1; number > 0 && outer === undefined; number -= 1) {
    const { text } = state.doc.line(number);
    const item = readListLine(text);
    if (item !== undefined && item.indent <= limit) outer = item;
    // 下げていないふつうの行の前は、別のリスト。
    if (item === undefined && /^\S/u.test(text)) break;
  }
  return outer;
}

const toggleTodo: Command = (view) => toggleTodoAt(view, view.state.selection.main.head);

const moveLeftKeys = ["ArrowLeft", "Alt-ArrowLeft", "Ctrl-ArrowLeft"];

export const noteKeymap: readonly KeyBinding[] = [
  // 項目のあいだに空の行を入れず、いつも同じ詰め方で続ける。
  { key: "Enter", run: insertNewlineContinueMarkupCommand({ nonTightLists: false }) },
  { key: "Mod-Enter", run: toggleTodo },
  { key: "Backspace", run: removeMark },
  { key: "Delete", run: joinNextItem },
  { key: "Tab", run: nest, shift: unnest },
  ...moveLeftKeys.map((key) => ({ key, run: moveBeforeItem })),
  { mac: "Ctrl-b", run: moveBeforeItem },
  ...markdownKeymap.filter(({ key }) => key !== "Enter"),
];
