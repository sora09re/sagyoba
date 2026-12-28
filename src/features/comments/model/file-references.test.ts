import { expect, it } from "vite-plus/test";
import { SubfolderSchema } from "#shared/folders.ts";
import { CommentLinesSchema, FileTextSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { findFileReferences } from "./file-references";

const toName = (name: string) => SyncedFileNameSchema.parse(name);

function find(fileName: string, texts: Record<string, string>, logs: Record<string, string> = {}) {
  return findFileReferences({
    fileName: toName(fileName),
    files: Object.keys(texts).map((name) => ({ name: toName(name), title: name })),
    logs: new Map(
      Object.entries(logs).map(([name, text]) => [toName(name), CommentLinesSchema.parse(text)]),
    ),
    received: new Map(
      Object.entries(texts).map(([name, text]) => [
        toName(name),
        { text: FileTextSchema.parse(text) },
      ]),
    ),
  });
}

it.each([
  ["[図](order.mmd)", 1],
  ["[図](./order.mmd#a)", 1],
  ['<a href="order.mmd">図</a>', 1],
  ["結果はorder.mmdです。", 1],
  ["「order.mmd」", 1],
  ["preorder.mmd", 0],
  ["docs/order.mmd", 0],
  ["../order.mmd", 0],
  ["https://example.com/order.mmd", 0],
  ["order.mmd.jsonl", 0],
  ["order.mmdx", 0],
])("reads whether %j refers to order.mmd", (text, count) => {
  expect(find("order.mmd", { "note.md": text, "order.mmd": "" })).toHaveLength(count);
});

it("finds names in links with encoded or decomposed characters", () => {
  const text = `[a](%E6%B3%A8%E6%96%87%20%E5%9B%B3.md)\n${"ガイド.md".normalize("NFD")}`;
  const texts = { "ガイド.md": "", "メモ.md": text, "注文 図.md": "" };
  expect(find("注文 図.md", texts)).toMatchObject([{ lineNumber: 1, text: "a" }]);
  expect(find("ガイド.md", texts)).toMatchObject([{ lineNumber: 2 }]);
});

it("does not take a part of the longer name of another file", () => {
  const texts = { "a.md": "[古い](old%20order.mmd)", "old order.mmd": "", "order.mmd": "" };
  expect(find("order.mmd", texts)).toEqual([]);
  expect(find("old order.mmd", texts)).toHaveLength(1);
});

it("shows lines without marks, and leaves out the file itself", () => {
  const texts = { "a.md": "# A\n- [ ] **結果**は[図](order.mmd)", "order.mmd": "%% order.mmd" };
  expect(find("order.mmd", texts)).toMatchObject([
    { file: { name: "a.md" }, kind: "text", lineNumber: 2, text: "結果は図" },
  ]);
});

it("finds the last comment of each thread that refers to the file", () => {
  const log = [
    '{"by":"user","id":"c-1","text":"図にして"}',
    '{"by":"ai","name":"Aoi","reply":"c-1","text":"できました。\\n[図](order.mmd)"}',
    '{"by":"user","reply":"c-1","text":"ありがとう"}',
    '{"by":"ai","resolve":"c-1"}',
    '{"by":"user","id":"c-2","text":"order.mmd を消して"}',
    '{"by":"user","delete":"c-2"}',
  ].join("\n");
  expect(find("order.mmd", { "a.md": "", "order.mmd": "" }, { "a.md": log })).toMatchObject([
    { isResolved: true, kind: "comment", message: { name: "Aoi" }, text: "図", threadId: "c-1" },
  ]);
  // 消したファイルに残っているコメントは、開けないので出さない。
  expect(find("order.mmd", { "order.mmd": "" }, { "a.md": log })).toEqual([]);
});

it("counts a name written with the folder of the file, but not with another folder", () => {
  const files = ["a.md", "order.mmd"].map((name) => ({ name: toName(name), title: name }));
  const text = "[図](仕事/order.mmd)\n[別の図](docs/order.mmd)\n[図](order.mmd)";
  const received = new Map([[toName("a.md"), { text: FileTextSchema.parse(text) }]]);
  const folder = SubfolderSchema.parse("仕事");
  const fileName = toName("order.mmd");
  expect(findFileReferences({ fileName, files, folder, logs: new Map(), received })).toMatchObject([
    { lineNumber: 1 },
    { lineNumber: 3 },
  ]);
});

it("does not count the names in a diff, but counts the comments on it", () => {
  const line = JSON.stringify({ by: "user", id: "c-1", text: "order.mmd と同じ？" });
  const texts = { "PR-1.diff": "+++ order.mmd\n+order.mmd", "order.mmd": "" };
  expect(find("order.mmd", texts, { "PR-1.diff": line }).map(({ kind }) => kind)).toEqual([
    "comment",
  ]);
});
