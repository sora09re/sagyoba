import { expect, test } from "vite-plus/test";
import { CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { readCommentLog } from "./read-comment-log";

const toLines = (...texts: readonly string[]) =>
  CommentLinesSchema.parse(texts.map((text) => JSON.stringify({ by: "user", text })).join("\n"));
const order = SyncedFileNameSchema.parse("order.mmd");
const note = SyncedFileNameSchema.parse("note.md");

test("中身が同じなら、読み直さずに前のものを返す", () => {
  expect(readCommentLog(order, toLines("a"))).toBe(readCommentLog(order, toLines("a")));
});

test("行が増えたら読み直す", () => {
  readCommentLog(order, toLines("a"));
  expect(readCommentLog(order, toLines("a", "b")).threads).toHaveLength(2);
});

test("ファイルごとに分けて覚える", () => {
  readCommentLog(order, toLines("a"));
  expect(readCommentLog(note, toLines("a", "b")).threads).toHaveLength(2);
  expect(readCommentLog(order, toLines("a")).threads).toHaveLength(1);
});
