import {
  columnPattern,
  itemPattern,
  lazyPattern,
  type LineKind,
  toLineKinds,
  toMarkerWidth,
  topHeadingPattern,
} from "./kanban-lines";
import { toUniqueTitle } from "../../../shared/lib/unique-title";

/** カードの場所。start は最初の行、end は最後の行の次。 */
export type KanbanCard = {
  /** 同じ文のカードがあっても見分けられる ID。カードを動かしても変わらない。 */
  readonly id: string;
  /** チェックの四角がない項目なら undefined。 */
  readonly isDone: boolean | undefined;
  /** 2行目からの文。字下げは除く。 */
  readonly note: string;
  readonly title: string;
};

export type KanbanColumn = {
  readonly cards: readonly KanbanCard[];
  /** カードも、ほかの文もない。 */
  readonly isEmpty: boolean;
  readonly title: string;
};

type CardLines = KanbanCard & {
  readonly end: number;
  /** 「- [ ] 」のような、文の前の部分。 */
  readonly prefix: string;
  readonly start: number;
};

type ColumnLines = Omit<KanbanColumn, "cards"> & {
  readonly cards: readonly CardLines[];
  /** 列の終わりに足すカードを入れる行。 */
  readonly insertAt: number;
  /** 空の行を除いた、最後の行。 */
  readonly lastLine: number;
  readonly start: number;
};

type OpenCard = { end: number; readonly start: number };
type OpenColumn = {
  readonly cards: readonly OpenCard[];
  readonly lastLine: number;
  readonly start: number;
};

/** ボードの md を書き換える。変えられないときは、渡された文をそのまま返す。 */
export type KanbanEdit = (text: string) => string;

/** 見出し（##）を列、その下の項目をカードとして読む。 */
export function readKanban(text: string): readonly KanbanColumn[] {
  return readColumns(text.split("\n")).map(({ cards, isEmpty, title }) => ({
    cards: cards.map(({ id, isDone, note, title: cardTitle }) => ({
      id,
      isDone,
      note,
      title: cardTitle,
    })),
    isEmpty,
    title,
  }));
}

export function addKanbanCard(columnIndex: number, cardText: string): KanbanEdit {
  return editLines((lines) => {
    const column = readColumns(lines).at(columnIndex);
    if (column === undefined || cardText.trim() === "") return lines;
    const text = toUniqueTitle(cardText, readTitles(lines));
    return insertCard(lines, column.insertAt, toCardLines("- [ ] ", text)).lines;
  });
}

/** カードの内容を変える。1行目がカードの名前、2行目からが細かいメモになる。 */
export function changeKanbanCard(cardId: string, cardText: string): KanbanEdit {
  return editCard(cardId, (lines, { end, prefix, start, title }) => {
    if (cardText.trim() === "") return lines;
    const text = toUniqueTitle(cardText, readTitles(lines), title);
    return lines.toSpliced(start, end - start, ...toCardLines(prefix, text));
  });
}

export function checkKanbanCard(cardId: string, isDone: boolean): KanbanEdit {
  return editCard(cardId, (lines, { start }) =>
    lines.with(start, lines[start].replace(/\[[ xX]\]/u, isDone ? "[x]" : "[ ]")),
  );
}

export function removeKanbanCard(cardId: string): KanbanEdit {
  return editCard(cardId, (lines, { end, start }) => removeLines(lines, start, end));
}

/** カードを、列の中の beforeId のカードの前へ動かす。beforeId がなければ、列の終わりへ動かす。 */
export function moveKanbanCard(cardId: string, columnIndex: number, beforeId?: string): KanbanEdit {
  return editCard(cardId, (lines, { end, start }) => {
    const column = readColumns(lines).at(columnIndex);
    if (column === undefined) return lines;
    const at = column.cards.find(({ id }) => id === beforeId)?.start ?? column.insertAt;
    // 今と同じ所なら、何も変えない。
    const isHere = at >= start && lines.slice(end, at).every((line) => line.trim() === "");
    if (isHere) return lines;
    const inserted = insertCard(lines, at, lines.slice(start, end));
    const shift = at <= start ? inserted.count : 0;
    return removeLines(inserted.lines, start + shift, end + shift);
  });
}

export function addKanbanColumn(title: string): KanbanEdit {
  return (text) =>
    title.trim() === "" ? text : `${text.trimEnd()}\n\n## ${toOneLine(title)}\n`.trimStart();
}

export function renameKanbanColumn(columnIndex: number, title: string): KanbanEdit {
  return editLines((lines) => {
    const column = readColumns(lines).at(columnIndex);
    if (column === undefined || title.trim() === "") return lines;
    return lines.with(column.start, `## ${toOneLine(title)}`);
  });
}

/** 列を消す。中に何か書いてあれば、失わないよう消さない。 */
export function removeKanbanColumn(columnIndex: number): KanbanEdit {
  return editLines((lines) => {
    const column = readColumns(lines).at(columnIndex);
    return column?.isEmpty === true ? removeLines(lines, column.start, column.start + 1) : lines;
  });
}

/** 列を、中のカードや文ごと、toIndex 番目へ動かす。列の間の空の行は、元の所に残す。 */
export function moveKanbanColumn(columnIndex: number, toIndex: number): KanbanEdit {
  return editLines((lines) => {
    const columns = readColumns(lines);
    const moved = columns.at(columnIndex);
    if (moved === undefined || columnIndex === toIndex) return lines;
    const ordered = columns.toSpliced(columnIndex, 1).toSpliced(toIndex, 0, moved);
    const next = [
      ...lines.slice(0, columns[0].start),
      ...ordered.flatMap(({ lastLine, start }, index) =>
        lines
          .slice(start, lastLine + 1)
          .concat(lines.slice(columns[index].lastLine + 1, columns.at(index + 1)?.start)),
      ),
    ];
    // 閉じていないコードのある列を前へ動かすと、後ろの列がコードに入って見えなくなる。
    return readColumns(next).length === columns.length ? next : lines;
  });
}

function editLines(edit: (lines: readonly string[]) => readonly string[]): KanbanEdit {
  return (text) => edit(text.split("\n")).join("\n");
}

function editCard(
  cardId: string,
  edit: (lines: readonly string[], card: CardLines) => readonly string[],
): KanbanEdit {
  return editLines((lines) => {
    const card = readColumns(lines)
      .flatMap(({ cards }) => cards)
      .find(({ id }) => id === cardId);
    return card === undefined ? lines : edit(lines, card);
  });
}

function readColumns(lines: readonly string[]): readonly ColumnLines[] {
  const counts = new Map<string, number>();
  return findColumns(lines).map(({ cards, lastLine, start }) => ({
    cards: cards.map((card) => {
      const read = readCard(lines, card);
      const count = counts.get(read.title) ?? 0;
      counts.set(read.title, count + 1);
      return { ...read, ...card, id: `${read.title}#${count}` };
    }),
    insertAt: cards.at(-1)?.end ?? lastLine + 1,
    isEmpty: lastLine === start,
    lastLine,
    start,
    title: columnPattern.exec(lines[start])?.groups?.title ?? "",
  }));
}

/** 列の見出しから、次の見出しの前までを1つの列にする。 */
function findColumns(lines: readonly string[]): readonly OpenColumn[] {
  const kinds = toLineKinds(lines);
  const headings = [...kinds.keys()].filter((index) => isHeading(kinds[index]));
  return headings.flatMap((start, order) => {
    if (kinds[start] !== "column") return [];
    const end = headings.at(order + 1) ?? kinds.length;
    const lastLine = kinds.findLastIndex((kind, index) => index < end && kind !== "blank");
    return [{ cards: findCards(lines, kinds, start + 1, end), lastLine, start }];
  });
}

function findCards(
  lines: readonly string[],
  kinds: readonly LineKind[],
  start: number,
  end: number,
): readonly OpenCard[] {
  const cards: OpenCard[] = [];
  let card: OpenCard | undefined;
  for (let index = start; index < end; index += 1) {
    if (kinds[index] === "blank") continue;
    if (kinds[index] === "item") {
      card = { end: index, start: index };
      cards.push(card);
    } else if (kinds[index] === "text" && !isLazy(lines[index], card, index)) card = undefined;
    if (card !== undefined) card.end = index + 1;
  }
  return cards;
}

function isHeading(kind: LineKind): boolean {
  return kind === "column" || kind === "title";
}

function isLazy(line: string, card: OpenCard | undefined, index: number): boolean {
  return card?.end === index && lazyPattern.test(line);
}

/** 列の始まりか、ボード全体の見出し。 */
function isBoundary(line: string): boolean {
  return columnPattern.test(line) || topHeadingPattern.test(line);
}

function readCard(lines: readonly string[], { end, start }: OpenCard) {
  const { check, prefix = "", title = "" } = itemPattern.exec(lines[start])?.groups ?? {};
  return {
    isDone: check === undefined ? undefined : check !== " ",
    note: dedent(lines.slice(start + 1, end)).join("\n"),
    prefix: /\s$/u.test(prefix) ? prefix : `${prefix} `,
    title: title.trim(),
  };
}

function dedent(lines: readonly string[]): readonly string[] {
  const indents = lines
    .filter((line) => line.trim() !== "")
    .map((line) => line.length - line.trimStart().length);
  const indent = Math.min(...indents);
  return lines.map((line) => line.slice(indent));
}

function readTitles(lines: readonly string[]): readonly string[] {
  return readColumns(lines).flatMap(({ cards }) => cards.map(({ title }) => title));
}

function toCardLines(prefix: string, cardText: string): readonly string[] {
  const [title, ...note] = cardText.trim().split("\n");
  // 「1. 」のような長い印でも、続きの文がカードの中に入る深さにする。
  const indent = " ".repeat(toMarkerWidth(prefix));
  return [
    prefix + title.trim(),
    ...note.map((line) => (line.trim() === "" ? "" : indent + line.trimEnd())),
  ];
}

/** カードを入れる。すぐ前か後ろが見出しなら、空の行で離す。 */
function insertCard(lines: readonly string[], at: number, card: readonly string[]) {
  const after = lines.at(at) ?? "";
  const isFirst = toLineKinds(lines).at(at - 1) === "column" && !itemPattern.test(after);
  const added = [...(isFirst ? [""] : []), ...card, ...(isBoundary(after) ? [""] : [])];
  return { count: added.length, lines: lines.toSpliced(at, 0, ...added) };
}

/** 行を消す。前後の空の行が2つ続かないようにする。 */
function removeLines(lines: readonly string[], start: number, end: number): readonly string[] {
  const isGap = lines.at(start - 1)?.trim() === "" && lines.at(end)?.trim() === "";
  return lines.toSpliced(start, end - start + (isGap ? 1 : 0));
}

function toOneLine(text: string): string {
  return text.trim().replaceAll(/\s+/gu, " ");
}
