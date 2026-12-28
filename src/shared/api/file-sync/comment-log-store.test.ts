import { CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { expect, it, vi } from "vite-plus/test";
import { createCommentLogStore, type CommentLogs } from "./comment-log-store";

const name = SyncedFileNameSchema.parse("a.md");
const toLines = (text: string) => ({ name, text: CommentLinesSchema.parse(text) });

it("全部のファイルの一覧が届いてから、届くたびに知らせる", () => {
  const store = createCommentLogStore(() => {});
  const listener = vi.fn<(logs: CommentLogs) => void>();
  const stop = store.subscribe(listener);

  store.write(toLines("early"));
  expect(listener).not.toHaveBeenCalled();
  expect(store.read(name)).toBe("early");

  store.replaceAll([toLines("first")]);
  store.write(toLines("second"));
  expect(listener.mock.calls.map(([logs]) => logs.get(name))).toStrictEqual(["first", "second"]);

  stop();
  store.write(toLines("third"));
  expect(listener).toHaveBeenCalledTimes(2);
});
