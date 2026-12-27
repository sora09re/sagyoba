import { expect, it } from "vite-plus/test";
import { readTable } from "../../../../entities/flowchart";
import { readColumnValues, toCandidates, toShownRows, toTints } from "./table-rows";

const table = readTable("名前\t数\t状態\n項目 10\t2\t済み\n項目 2\t10\t\nAbc\t\t済み\n");
const all = { checkboxes: new Set<string>(), filters: new Map(), query: "", sort: undefined };
const toNames = (view: Partial<Parameters<typeof toShownRows>[1]>) =>
  toShownRows(table, { ...all, ...view }).map(({ cells }) => cells[0]);

it("keeps the order of the file until a column is sorted", () => {
  expect(toNames({})).toStrictEqual(["項目 10", "項目 2", "Abc"]);
  expect(toNames({ sort: { columnId: "ない#0", isDescending: false } })).toHaveLength(3);
});

it("sorts numbers by size, and keeps empty cells last in both directions", () => {
  const columnId = "数#0";
  expect(toNames({ sort: { columnId, isDescending: false } })).toStrictEqual([
    "項目 10",
    "項目 2",
    "Abc",
  ]);
  expect(toNames({ sort: { columnId, isDescending: true } })).toStrictEqual([
    "項目 2",
    "項目 10",
    "Abc",
  ]);
});

it("combines the search with the filters", () => {
  const filters = new Map([["状態#0", new Set(["済み"])]]);
  expect(toNames({ filters })).toStrictEqual(["項目 10", "Abc"]);
  expect(toNames({ filters, query: "ABC 済み" })).toStrictEqual(["Abc"]);
  expect(toNames({ filters: new Map([["状態#0", new Set([""])]]) })).toStrictEqual(["項目 2"]);
});

it("offers the values of a column, but not the names of the rows", () => {
  expect(toCandidates(table.rows, 2)).toStrictEqual(["済み"]);
  expect(toCandidates(table.rows, 0)).toStrictEqual([]);
});

it("gives different values different colors while colors are left", () => {
  const tints = toTints(["a", "b", "", "c", "d", "e", "f", "g", "h", "i"]);
  expect(new Set(["a", "b", "c", "d", "e", "f", "g", "h"].map((key) => tints.get(key))).size).toBe(
    8,
  );
  expect(tints.has("")).toBe(false);
});

it("treats an empty checkbox as an unchecked one", () => {
  const tasks = readTable("名前\t済\na\tTRUE\nb\t\nc\tFALSE\n");
  const view = { ...all, checkboxes: new Set(["済#0"]) };
  expect(readColumnValues(tasks.rows, 1, true)).toStrictEqual(["true", "false"]);
  const filters = new Map([["済#0", new Set(["false"])]]);
  expect(toShownRows(tasks, { ...view, filters }).map(({ cells }) => cells[0])).toStrictEqual([
    "b",
    "c",
  ]);
  const sort = { columnId: "済#0", isDescending: false };
  expect(toShownRows(tasks, { ...view, sort }).map(({ cells }) => cells[0])).toStrictEqual([
    "b",
    "c",
    "a",
  ]);
});
