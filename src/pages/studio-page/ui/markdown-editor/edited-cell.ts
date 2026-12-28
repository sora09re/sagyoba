import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { type EditorState, StateEffect, StateField, type Transaction } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import type { CellDraft } from "../../../../shared/ui/markdown-preview";
import {
  escapePipes,
  fillCell,
  readCellText,
  readRowCells,
  type RowCell,
  toCellSource,
  toMissingCells,
} from "./table-row";

type TableRow = { readonly from: number; readonly text: string; readonly to: number };

type FoundCell = {
  readonly cell: RowCell;
  readonly column: number;
  readonly row: number;
  readonly rows: readonly TableRow[];
  readonly table: SyntaxNode;
};

/** 書いているセルの、中身の先頭の位置と、その行の文。 */
type EditedCell = { readonly position: number; readonly rowText: string };

/** 書くセルの中身の位置。書き終えたら、なし。 */
const cellChosen = StateEffect.define<{ readonly position?: number }>();
const parseMilliseconds = 100;

/** 表のまま書いているセル。前の行が増えても、同じセルを指し続ける。 */
export const editedCell = StateField.define<EditedCell | undefined>({
  create: () => {},
  update: (value, transaction) => {
    const chosen = transaction.effects.findLast((effect) => effect.is(cellChosen));
    if (chosen !== undefined) return toEditedCell(transaction.state, chosen.value.position);
    if (value === undefined || !transaction.docChanged) return value;
    return followCell(value, transaction);
  },
});

function toEditedCell(state: EditorState, position?: number): EditedCell | undefined {
  const found = position === undefined ? undefined : findCell(state, position);
  const row = found?.rows[found.row];
  return found === undefined || row === undefined
    ? undefined
    : { position: row.from + found.cell.from, rowText: row.text };
}

/** ファイルの変更は違う所だけが届くので、位置だけでは、似た行を足されたときに隣の行へずれる。同じ文の行を探す。 */
function followCell(
  { position, rowText }: EditedCell,
  { changes, startState, state }: Transaction,
): EditedCell | undefined {
  const mapped = changes.mapPos(position, 1);
  const same = findCell(state, mapped)?.rows.filter(({ text }) => text === rowText) ?? [];
  const before = findCell(startState, position);
  const [row] = same;
  const isFound = row !== undefined && before !== undefined && same.length === 1;
  return toEditedCell(state, isFound ? row.from + before.cell.from : mapped);
}

function findTable(state: EditorState, position: number): SyntaxNode | undefined {
  const tree = ensureSyntaxTree(state, position, parseMilliseconds) ?? syntaxTree(state);
  for (const side of [1, -1] as const) {
    let node: SyntaxNode | null = tree.resolveInner(position, side);
    while (node !== null && node.name !== "Table") node = node.parent;
    if (node !== null) return node;
  }
  return undefined;
}

/** 見出しの行と、中身の行。 */
function readRows(state: EditorState, table: SyntaxNode): readonly TableRow[] {
  return [...table.getChildren("TableHeader"), ...table.getChildren("TableRow")].map(
    ({ from, to }) => ({ from, text: state.sliceDoc(from, to), to }),
  );
}

function findCell(state: EditorState, position: number): FoundCell | undefined {
  const table = findTable(state, position);
  if (table === undefined) return undefined;
  const rows = readRows(state, table);
  const row = rows.findIndex(({ from, to }) => from <= position && position <= to);
  const found = rows[row];
  if (found === undefined) return undefined;
  const cells = readRowCells(found.text);
  const offset = position - found.from;
  const column = cells.findIndex(({ end, start }) => start <= offset && offset <= end);
  const cell = cells[column];
  return cell === undefined ? undefined : { cell, column, row, rows, table };
}

function findEditedCell(state: EditorState) {
  const edited = state.field(editedCell);
  const found = edited && findCell(state, edited.position);
  const row = found?.rows[found.row];
  return found === undefined || row === undefined ? undefined : { ...found, from: row.from, row };
}

/** 書いているセルが from から to の中にあれば、その場所と、書く欄に出す文。 */
export function readEditedCell(
  state: EditorState,
  from: number,
  to: number,
): (CellDraft & { readonly end: number; readonly start: number }) | undefined {
  const position = state.field(editedCell)?.position;
  const isInside = position !== undefined && from <= position && position <= to;
  const found = isInside ? findEditedCell(state) : undefined;
  return found && toDraft(found);
}

function toDraft({
  cell,
  column,
  from,
  row,
  rows,
}: NonNullable<ReturnType<typeof findEditedCell>>) {
  return {
    end: from + cell.end,
    key: `${rows.indexOf(row)}-${column}`,
    start: from + cell.start,
    text: readCellText(row.text.slice(cell.from, cell.to)),
  };
}

export type CellPlace = {
  readonly column: number;
  /** カーソルを置く所。なければ文の終わり。 */
  readonly offset?: number | undefined;
  /** 見出しは 0。 */
  readonly row: number;
};

/** position にある表の、セルを書き始める。 */
export function editCell(view: EditorView, position: number, place: CellPlace): void {
  const { column, offset, row } = place;
  const { state } = view;
  const table = findTable(state, position);
  if (table === undefined) return;
  const rows = readRows(state, table);
  const [header] = rows;
  const target = rows[row];
  if (header === undefined || target === undefined) return;
  const insert = toMissingCells(target.text, readRowCells(header.text).length);
  const cell = readRowCells(target.text + insert)[column];
  if (cell === undefined) return;
  view.dispatch({
    changes: { from: target.to, insert },
    effects: cellChosen.of({ position: target.from + cell.from }),
    selection: {
      anchor: target.from + Math.min(cell.to, cell.from + (offset ?? cell.to)),
    },
    userEvent: "input",
  });
}

export function writeCell(view: EditorView, text: string): void {
  const found = findEditedCell(view.state);
  if (found === undefined) return;
  const { cell, from, row } = found;
  const { insert, offset } = fillCell(row.text, cell, toCellSource(text));
  const position = from + cell.start + offset;
  view.dispatch({
    changes: { from: from + cell.start, insert, to: from + cell.end },
    effects: cellChosen.of({ position }),
    selection: { anchor: position },
    userEvent: "input.type",
  });
}

/** 書く欄で選んだ所を、ノートの選択にする。セルの中の文にも、コメントを付けられる。 */
export function selectInCell(view: EditorView, text: string, start: number, end: number): void {
  const found = findEditedCell(view.state);
  if (found === undefined) return;
  const from = found.from + found.cell.from;
  const to = found.from + found.cell.to;
  const toPosition = (offset: number) =>
    Math.min(to, from + escapePipes(text.slice(0, offset)).length);
  const selection = { anchor: toPosition(start), head: toPosition(end) };
  const { main } = view.state.selection;
  if (main.anchor !== selection.anchor || main.head !== selection.head) {
    view.dispatch({ selection });
  }
}

/** ノートのカーソルの、書いているセルの文の中での位置。 */
export function readCaretInCell({ state }: EditorView): number {
  const found = findEditedCell(state);
  if (found === undefined) return 0;
  return readCellText(state.sliceDoc(found.from + found.cell.from, state.selection.main.head))
    .length;
}

export type CellMove = "below" | "next" | "previous";

/** 隣のセルへ移る。表の終わりまで来たら、書き終える。 */
export function moveCell(view: EditorView, move: CellMove): void {
  const found = findEditedCell(view.state);
  const header = found?.rows[0];
  if (found === undefined || header === undefined) return;
  const columns = readRowCells(header.text).length;
  const step = { below: columns, next: 1, previous: -1 }[move];
  const index = found.rows.indexOf(found.row) * columns + found.column + step;
  if (index < 0) return;
  if (index >= found.rows.length * columns) {
    leaveTable(view);
    return;
  }
  editCell(view, found.table.from, {
    column: index % columns,
    row: Math.floor(index / columns),
  });
}

export function finishCell(view: EditorView): void {
  if (view.state.field(editedCell) !== undefined) {
    view.dispatch({ effects: cellChosen.of({}) });
  }
}

/** 書き終えて、表の次の行に移る。次の行がなければ、書くのをやめる。 */
export function leaveTable(view: EditorView): void {
  const { doc } = view.state;
  const table = findEditedCell(view.state)?.table;
  const end = table === undefined ? doc.length : doc.lineAt(table.to).to;
  if (end === doc.length) {
    finishCell(view);
    return;
  }
  view.dispatch({
    effects: cellChosen.of({}),
    scrollIntoView: true,
    selection: { anchor: end + 1 },
  });
  view.focus();
}

/** 表を Markdown の文で書く。行や列を足すときに使う。 */
export function editTableSource(view: EditorView, position: number): void {
  view.dispatch({
    effects: cellChosen.of({}),
    scrollIntoView: true,
    selection: { anchor: position },
  });
  view.focus();
}
