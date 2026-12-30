import { expect, it } from "vite-plus/test";
import { DelayedCommentSchema } from "#shared/delayed-comments.ts";
import { CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { splitChatComments } from "./chat-comments";
import { toComments } from "./comments";
import { findCurrentThread } from "./current-thread";

const fileName = SyncedFileNameSchema.parse("相談.md");
const log = [
  { by: "user", id: "talk", text: "質問" },
  { by: "ai", reply: "talk", text: "答え" },
  { by: "user", id: "note", on: { quote: "答え" }, text: "これは？" },
  { by: "ai", reply: "note", text: "説明" },
]
  .map((line) => JSON.stringify(line))
  .join("\n");

const delayed = (id: string, place: object) =>
  DelayedCommentSchema.parse({
    id,
    name: fileName,
    place,
    sendAt: "2026-12-27T00:00:00.000Z",
    text: "後で",
  });

const toIds = (items: readonly { readonly id: string }[]) => items.map(({ id }) => id);

it("keeps comments on words of a chat out of the conversation", () => {
  const comments = toComments({
    ais: [],
    interrupted: [],
    canSend: true,
    delayed: [
      delayed("a", { kind: "reply", thread: "talk" }),
      delayed("b", { kind: "reply", thread: "note" }),
      delayed("c", { kind: "start", on: { quote: "質問" } }),
      delayed("d", { kind: "start" }),
    ],
    fileName,
    logs: new Map([[fileName, CommentLinesSchema.parse(log)]]),
    reviewDrafts: [],
    seenMessages: new Set(),
    unconfirmed: [],
  });
  const { notes, talk } = splitChatComments(comments);
  expect([toIds(talk.threads), toIds(notes.threads)]).toEqual([["talk"], ["note"]]);
  expect([toIds(talk.unreadThreads), toIds(notes.unreadThreads)]).toEqual([["talk"], ["note"]]);
  expect([toIds(talk.delayed), toIds(notes.delayed)]).toEqual([
    ["a", "d"],
    ["b", "c"],
  ]);
  // 後から付けたコメントに、会話の続きを書き足さない。
  expect(findCurrentThread(comments.threads)?.id).toBe("talk");
});
