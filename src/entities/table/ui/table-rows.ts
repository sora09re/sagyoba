import { readChecked } from "../model/table-checkbox";
import type { Table, TableRow } from "../model/table-text";
import { toComparable, toSearchWords } from "@/shared/lib/storage";

export type TableSort = { readonly columnId: string; readonly isDescending: boolean };

/** 列ごとの、出す値。何も選んでいない列は入れない。 */
export type TableFilters = ReadonlyMap<string, ReadonlySet<string>>;

/** 数字は大きさで比べる。「項目 10」は「項目 2」の後になる。 */
const { compare } = new Intl.Collator([], { numeric: true });

/** 画面に出す行。ファイルの行の順は変えない。 */
export function toShownRows(
  { columns, rows }: Table,
  view: {
    /** チェックボックスで出す列の ID。 */
    readonly checkboxes: ReadonlySet<string>;
    readonly filters: TableFilters;
    readonly query: string;
    readonly sort: TableSort | undefined;
  },
): readonly TableRow[] {
  const words = toSearchWords(view.query);
  const filters = columns.flatMap(({ id }, index) => {
    const values = view.filters.get(id);
    return values === undefined ? [] : [{ index, isCheckbox: view.checkboxes.has(id), values }];
  });
  const shown = rows.filter(({ cells }) => {
    const text = words.length === 0 ? "" : toComparable(cells.join("\n"));
    return (
      words.every((word) => text.includes(word)) &&
      filters.every(({ index, isCheckbox, values }) =>
        values.has(toShownValue(cells[index], isCheckbox)),
      )
    );
  });
  const sorted = columns.findIndex(({ id }) => id === view.sort?.columnId);
  if (view.sort === undefined || sorted === -1) return shown;
  const { columnId, isDescending } = view.sort;
  const toValue = ({ cells }: TableRow) =>
    toShownValue(cells[sorted], view.checkboxes.has(columnId));
  return shown.toSorted((left, right) => compareCells(toValue(left), toValue(right), isDescending));
}

/** 比べるための値。チェックボックスでは、空のセルも `FALSE` も、同じ「チェックなし」として扱う。 */
function toShownValue(text: string, isCheckbox: boolean): string {
  return isCheckbox ? String(readChecked(text) ?? text) : text;
}

/** 空のセルは、昇順でも降順でも最後にする。 */
function compareCells(left: string, right: string, isDescending: boolean): number {
  if (left === "" || right === "") return Number(left === "") - Number(right === "");
  return isDescending ? compare(right, left) : compare(left, right);
}

/** その列で使っている値。ファイルに出てくる順。 */
export function readColumnValues(
  rows: readonly TableRow[],
  index: number,
  isCheckbox = false,
): readonly string[] {
  return [...new Set(rows.map(({ cells }) => toShownValue(cells[index], isCheckbox)))];
}

const maxCandidateLength = 60;
const maxCandidates = 50;

/** 入力するときに出す、その列ですでに使った値。1列目は行の名前で、同じ値を使えないので出さない。 */
export function toCandidates(rows: readonly TableRow[], index: number): readonly string[] {
  if (index === 0) return [];
  return readColumnValues(rows, index)
    .filter((value) => value !== "" && value.length <= maxCandidateLength && !value.includes("\n"))
    .slice(0, maxCandidates);
}

const tintCount = 8;

/** 値ごとの色の番号。値の文から決めるので、行が増えても変わりにくい。同じ番号がもう使われていれば、次の空きにする。 */
export function toTints(values: readonly string[]): ReadonlyMap<string, number> {
  const tints = new Map<string, number>();
  const used = new Set<number>();
  for (const value of values) {
    if (value === "") continue;
    let tint = toHash(value) % tintCount;
    for (let step = 0; step < tintCount && used.has(tint); step += 1) tint = (tint + 1) % tintCount;
    tints.set(value, tint);
    used.add(tint);
  }
  return tints;
}

function toHash(text: string): number {
  let hash = 0;
  for (const character of text) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) % 1_000_003;
  return hash;
}

const measuredRows = 200;

/** 中身の長さに合わせた、列の幅。長い文は折り返す。 */
export function toColumnWidth({ columns, rows }: Table, index: number): number {
  const texts = [
    `${columns[index].name}　`,
    ...rows.slice(0, measuredRows).flatMap(({ cells }) => cells[index].split("\n")),
  ];
  const longest = Math.max(...texts.map((text) => toTextWidth(text)));
  return Math.round(Math.min(Math.max(longest + 32, 120), index === 0 ? 360 : 300));
}

/** 日本語は1文字14px、英数字は8pxほど。 */
function toTextWidth(text: string): number {
  let width = 0;
  for (const character of text.slice(0, 60)) width += /[ -~]/u.test(character) ? 8 : 14;
  return width;
}
