import { expect, it } from "vite-plus/test";
import { parseCommentLog } from "#shared/comment-log.ts";
import { CommentLinesSchema } from "#shared/values.ts";
import { findSuggestedMessage } from "./suggested-message";

const question = { by: "user", id: "c-1", text: "どう思う？" };
const answer = { by: "ai", id: "a-1", reply: "c-1", suggest: "進めて", text: "進めますか？" };

function find(...lines: readonly object[]) {
  const text = lines.map((line) => JSON.stringify(line)).join("\n");
  return findSuggestedMessage(parseCommentLog(CommentLinesSchema.parse(text)).threads[0]);
}

it("finds the suggestion of the last reply by AI", () => {
  expect(find(question, answer)).toEqual({ id: "a-1", text: "進めて" });
  expect(find(question, answer, { ...answer, id: "a-2", suggest: undefined })).toBeUndefined();
});

it("has no suggestion after the person wrote or resolved the thread", () => {
  expect(find(question, answer, { by: "user", reply: "c-1", text: "待って" })).toBeUndefined();
  expect(find(question, answer, { resolve: "c-1" })).toBeUndefined();
  expect(find({ ...question, suggest: "進めて" })).toBeUndefined();
});

it.each(["", "2行\nある", "見えない\u200B文字", "長".repeat(61), 1])(
  "keeps the reply but drops a suggestion that cannot be shown in full: %j",
  (suggest) => {
    expect(find(question, { ...answer, suggest })).toBeUndefined();
    const text = [question, { ...answer, suggest }].map((line) => JSON.stringify(line)).join("\n");
    const { threads } = parseCommentLog(CommentLinesSchema.parse(text));
    expect(threads[0]?.messages).toHaveLength(2);
  },
);
