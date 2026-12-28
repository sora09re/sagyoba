import { expect, it } from "vite-plus/test";
import { fillCell, readCellText, readRowCells, toCellSource, toMissingCells } from "./table-row";

const readTexts = (row: string) => readRowCells(row).map(({ from, to }) => row.slice(from, to));

it.each([
  ["| a | b |", ["a", "b"]],
  ["a | b", ["a", "b"]],
  ["  | a |  | c |  ", ["a", "", "c"]],
  ["||b|", ["", "b"]],
  ["| a", ["a"]],
  [String.raw`| a \| b | c |`, [String.raw`a \| b`, "c"]],
])("splits a row into cells: %j", (row, cells) => {
  expect(readTexts(row)).toEqual(cells);
});

it.each([
  ["| a | b |", 1, "x", "| a | x |"],
  ["|a|b|", 0, "x", "| x |b|"],
  ["| a | b |", 0, "", "|  | b |"],
  ["||b|", 0, "x", "| x |b|"],
  ["a | b", 0, "", "|  | b"],
  ["a | b", 1, "", "a |  |"],
  ["| a | b |", 1, "x|y", String.raw`| a | x\|y |`],
  ["| a | b |", 1, " x\n y ", "| a | x y |"],
])("writes a cell without breaking the row: %j", (row, column, text, after) => {
  const written = readRowCells(row)
    .slice(column, column + 1)
    .map((cell) => {
      const { insert } = fillCell(row, cell, toCellSource(text));
      return row.slice(0, cell.start) + insert + row.slice(cell.end);
    });
  expect(written).toEqual([after]);
  expect(readRowCells(after)).toHaveLength(readRowCells(row).length);
});

it("reads back a pipe as it was typed", () => {
  expect(readCellText(toCellSource("`a|b`"))).toBe("`a|b`");
});

it("adds the cells that a short row lacks", () => {
  expect(toMissingCells("| a |", 3)).toBe("  |  |");
  expect(toMissingCells("a", 2)).toBe(" |  |");
  expect(toMissingCells("| a | b |", 2)).toBe("");
});
