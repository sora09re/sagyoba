import { describe, expect, it } from "vite-plus/test";
import {
  toDeleteLine,
  toReactionLine,
  toReplyLine,
  toResolveLine,
  toThreadLine,
} from "./comment-lines";
import {
  isUnreadByAi,
  isWaitingForUser,
  parseCommentLog,
  type CommentedLink,
} from "#shared/comment-log.ts";
import {
  CommentIdSchema,
  CommentLinesSchema,
  ElementNameSchema,
  EmojiSchema,
  LinkLabelSchema,
} from "#shared/values.ts";
import { findCommentedId, toCommentTarget, toTargetTitle } from "./comment-targets";

const api = ElementNameSchema.parse("api");
const first = CommentIdSchema.parse("c-1");
const missing = CommentIdSchema.parse("missing");
const question = CommentIdSchema.parse("q");
const secondLine = CommentIdSchema.parse("line-2");
const thumbsUp = EmojiSchema.parse("👍");

/** api から db への線。 */
function link(label: string): CommentedLink {
  return { from: api, label: LinkLabelSchema.parse(label), to: ElementNameSchema.parse("db") };
}

function parseLog(text: string) {
  return parseCommentLog(CommentLinesSchema.parse(text));
}

function texts(log: string) {
  return parseLog(log).threads.map(({ messages }) => messages.map(({ text }) => text));
}

function isUnread(log: string) {
  return parseLog(log).threads.map((thread) => isUnreadByAi(thread));
}

function take(name: string, minute: number) {
  return `{"at":"2026-01-01T00:${String(minute).padStart(2, "0")}:00Z","by":"ai","name":"${name}","read":"c-1"}\n`;
}

function toOwner(log: string) {
  return parseLog(log).threads[0]?.claim?.name;
}

describe("comment log", () => {
  it("reads a conversation of lines written by the page and by AI", () => {
    const log = parseLog(
      toThreadLine(first, api, "再試行は？") +
        '{"by":"ai","reply":"c-1","text":"足しました"}\n' +
        '{"on":{"from":"a","to":"b"},"text":"ID も by もない行"}',
    );
    expect(log.unreadableLines).toStrictEqual([]);
    expect(log.threads.map(({ id, on }) => ({ id, on }))).toStrictEqual([
      { id: "c-1", on: "api" },
      { id: "line-3", on: { from: "a", to: "b" } },
    ]);
    expect(log.threads[0]?.messages.map(({ by, text }) => [by, text])).toStrictEqual([
      ["user", "再試行は？"],
      ["ai", "足しました"],
    ]);
    expect(log.threads.map((thread) => isWaitingForUser(thread))).toStrictEqual([true, true]);
  });

  it("resolves and reopens, and no longer waits after the user answers", () => {
    const start = '{"id":"q","by":"ai","text":"全体への質問"}\n';
    const answered = parseLog(start + toReplyLine(question, "はい")).threads;
    expect(answered.map((thread) => isWaitingForUser(thread))).toStrictEqual([false]);
    const resolved = start + toResolveLine(question, true);
    expect(parseLog(resolved).threads[0]?.isResolved).toBe(true);
    const reopened = parseLog(resolved + toResolveLine(question, false));
    expect(reopened.threads[0]?.isResolved).toBe(false);
  });

  it("deletes one reply or the whole conversation, and brings them back", () => {
    const written = `${toThreadLine(first, api, "質問")}${toReplyLine(first, "消す返信")}{"reply":"c-1","text":"答え"}\n`;
    const withoutReply = written + toDeleteLine(secondLine, true);
    expect(texts(withoutReply)).toStrictEqual([["質問", "答え"]]);
    expect(texts(withoutReply + toDeleteLine(secondLine, false))).toStrictEqual(texts(written));

    // 消した会話に AI が返事を足しても、会話は戻らない。
    const deleted = `${written}${toDeleteLine(first, true)}{"reply":"c-1","text":"遅れた返事"}\n`;
    expect(parseLog(deleted)).toMatchObject({
      deletedThreads: [{ id: "c-1" }],
      threads: [],
      unreadableLines: [],
    });
    expect(texts(deleted + toDeleteLine(first, false))).toStrictEqual([
      ["質問", "消す返信", "答え", "遅れた返事"],
    ]);
    expect(parseLog(toDeleteLine(missing, true)).unreadableLines).toStrictEqual([1]);
  });

  it("calls a line by its number when its id is already taken", () => {
    const { threads } = parseLog('{"id":"a","text":"1"}\n{"id":"a","reply":"a","text":"2"}');
    expect(threads[0]?.messages.map(({ id }) => id)).toStrictEqual(["a", "line-2"]);
  });

  it("skips lines it cannot read without losing the others", () => {
    const log = parseLog(
      '{"text":"a"}\n{壊れた\n[]\n{"reply":"missing","text":"b"}\n{"on":3,"text":"c"}\n{"text":" "}\n{"text":"d"}\n',
    );
    expect(log.threads.map((thread) => thread.id)).toStrictEqual(["line-1", "line-7"]);
    expect(log.unreadableLines).toStrictEqual([2, 3, 4, 5, 6]);
  });
});

describe("read marks and reactions", () => {
  it("marks what AI has read, up to its last line in the conversation", () => {
    const asked = toThreadLine(first, api, "質問");
    expect(isUnread(asked)).toStrictEqual([true]);
    for (const line of ['{"by":"ai","read":"c-1"}', '{"by":"ai","reply":"c-1","text":"はい"}']) {
      expect(isUnread(`${asked}${line}\n`)).toStrictEqual([false]);
      expect(isUnread(`${asked}${line}\n${toReplyLine(first, "もう1つ")}`)).toStrictEqual([true]);
    }
    expect(parseLog('{"by":"ai","read":"ない"}').unreadableLines).toStrictEqual([1]);
  });

  it("gives a thread to the first AI that takes it, until it replies or stops", () => {
    const taken = toThreadLine(first, api, "質問") + take("Aoi", 0);
    expect(toOwner(taken + take("Ren", 1))).toBe("Aoi");
    expect(toOwner(taken + take("Ren", 11))).toBe("Ren");
    expect(toOwner(taken + take("Aoi", 9) + take("Ren", 11))).toBe("Aoi");
    expect(toOwner(`${taken}{"by":"ai","name":"Aoi","reply":"c-1","text":"はい"}`)).toBeUndefined();
    expect(toOwner(`${taken}{"by":"ai","name":"Aoi","react":"c-1","emoji":"👍"}`)).toBeUndefined();
    expect(toOwner(taken + toReplyLine(first, "もう1つ") + take("Ren", 1))).toBe("Aoi");
  });

  it("adds and removes reactions of both sides without making a reply", () => {
    const log = `${toThreadLine(first, api, "質問")}${toReactionLine(first, thumbsUp, true)}${toReactionLine(first, thumbsUp, true)}{"by":"ai","react":"c-1","emoji":"❤️"}\n`;
    expect(parseLog(log).threads[0]?.messages[0]).toMatchObject({
      isReadByAi: true,
      reactions: [
        { by: "user", emoji: "👍" },
        { by: "ai", emoji: "❤️" },
      ],
    });
    const removed = parseLog(log + toReactionLine(first, thumbsUp, false));
    expect(removed.threads[0]?.messages).toMatchObject([
      { reactions: [{ by: "ai", emoji: "❤️" }] },
    ]);
    expect(
      parseLog(`${log}{"by":"ai","react":"c-1","emoji":"いいね"}`).unreadableLines,
    ).toStrictEqual([5]);
  });
});

describe("comment targets", () => {
  const elements = {
    boxes: [
      { id: "node-1", label: "注文API", name: "api" },
      { id: "node-2", label: "", name: "db" },
    ],
    groups: [{ id: "shop", label: "お店", name: "shop" }],
    links: [
      { from: "api", id: "edge-1", label: "", to: "db" },
      { from: "api", id: "edge-2", label: "保存", to: "db" },
    ],
  };

  it("names an element as it is written in the file, and finds it again", () => {
    for (const id of ["node-1", "node-2", "shop", "edge-1", "edge-2"]) {
      expect(findCommentedId(elements, toCommentTarget(elements, id))).toBe(id);
    }
    expect(toCommentTarget(elements, "ない")).toBeUndefined();
  });

  it("stays on a line whose label changed, and accepts a label from AI", () => {
    expect(findCommentedId(elements, link("前の名前"))).toBe("edge-1");
    expect(findCommentedId(elements, ElementNameSchema.parse("注文API"))).toBe("node-1");
  });

  it("shows what a comment was about even after the element is gone", () => {
    expect(toTargetTitle(elements, parseLog('{"text":"a"}').threads[0]?.on)).toBe("全体");
    expect(toTargetTitle(elements, api)).toBe("注文API");
    expect(toTargetTitle(elements, ElementNameSchema.parse("old"))).toBe("old（見つかりません）");
    expect(toTargetTitle(elements, link("保存"))).toBe("保存（注文API → db）");
  });
});
