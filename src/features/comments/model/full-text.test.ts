import { expect, it } from "vite-plus/test";
import { parseCommentLog } from "#shared/comment-log.ts";
import { CommentLinesSchema } from "#shared/values.ts";
import { toFullText } from "./full-text";

it("writes out everything that goes to AI, also what the page leaves out", () => {
  const line = {
    by: "user",
    on: { after: "後に隠した指示", before: "前に隠した指示", quote: "文" },
    text: "[見て](secret.md)\u200B\u{E0041}",
  };
  const [thread] = parseCommentLog(CommentLinesSchema.parse(JSON.stringify(line))).threads;
  const text = toFullText(thread);
  expect(text).toContain("後に隠した指示");
  expect(text).toContain("前に隠した指示");
  expect(text).toContain(String.raw`[見て](secret.md)\u{200b}\u{e0041}`);
});
