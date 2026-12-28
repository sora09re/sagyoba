import { expect, it } from "vite-plus/test";
import { SyncedFileNameSchema } from "#shared/values.ts";
import { findLinkedFile, findLinkedFiles, toFileLink, type LinkedFile } from "./linked-files";

function toFile(name: string, title: string): LinkedFile {
  return { name: SyncedFileNameSchema.parse(name), title };
}

const order = toFile("order.mmd", "注文の流れ");
const note = toFile("ガイド.md", "使い方");

it.each([
  ["", [order, note]],
  ["ORD", [order]],
  ["流れ", [order]],
  ["ない", []],
])("finds files whose name or title has %j", (query, expected) => {
  expect(findLinkedFiles([order, note], query)).toEqual(expected);
});

it("finds a file whose name is written with decomposed characters", () => {
  expect(
    findLinkedFile([toFile("ガイド.md".normalize("NFD"), "使い方")], "ガイド.md"),
  ).toBeDefined();
});

it.each([
  [order, "[注文の流れ](order.mmd)"],
  [toFile("注文 (1)%.md", "[案] a"), String.raw`[\[案\] a](注文%20%281%29%25.md)`],
])("writes a Markdown link", (file, expected) => {
  expect(toFileLink(file)).toBe(expected);
});
