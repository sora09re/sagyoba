import { expect, it } from "vite-plus/test";
import { parseCommentLog } from "#shared/comment-log.ts";
import { CommentLinesSchema } from "#shared/values.ts";
import { findFirstToRead } from "./seen-messages";

const question = '{"by":"user","id":"t","text":"質問"}';
const reply = (by: string, id: string) => JSON.stringify({ by, id, reply: "t", text: id });

const find = (lines: readonly string[], seen: readonly string[] = []) => {
  const [thread] = parseCommentLog(CommentLinesSchema.parse(lines.join("\n"))).threads;
  return thread === undefined ? undefined : findFirstToRead(new Set(seen), "a.mmd", thread);
};

it("starts from the first reply by AI after what the person has seen or written", () => {
  const lines = [question, reply("ai", "r1"), reply("ai", "r2"), reply("ai", "r3")];
  expect(find(lines)).toBe(1);
  expect(find(lines, ["a.mmd t r1 "])).toBe(2);
  expect(find([question, reply("ai", "r1"), reply("user", "r2"), reply("ai", "r3")])).toBe(3);
});

it("starts from the latest message when there is nothing new", () => {
  const lines = [question, reply("ai", "r1"), reply("ai", "r2")];
  expect(find(lines, ["a.mmd t r2 "])).toBe(2);
  expect(find([...lines, reply("user", "r3")])).toBe(3);
  expect(find(['{"by":"ai","id":"t","text":"質問"}'])).toBe(0);
});
