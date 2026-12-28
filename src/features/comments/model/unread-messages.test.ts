import { expect, it } from "vite-plus/test";
import { CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { toUnreadMessages } from "./unread-messages";

const toLog = (name: string, lines: readonly object[]) =>
  [
    SyncedFileNameSchema.parse(name),
    CommentLinesSchema.parse(lines.map((line) => `${JSON.stringify(line)}\n`).join("")),
  ] as const;
const ask = (id: string, at: string) => ({ at, by: "user", id, text: "質問" });
const logs = new Map([
  toLog("old.md", [
    ask("a", "2026-01-01T00:00:00Z"),
    { by: "ai", name: "Aoi", reply: "a", text: "古い返事" },
  ]),
  toLog("new.md", [
    ask("b", "2026-01-02T00:00:00Z"),
    { by: "ai", reply: "b", text: "新しい返事" },
    ask("c", "2026-01-03T00:00:00Z"),
  ]),
  toLog("resolved.md", [
    ask("d", "2026-01-04T00:00:00Z"),
    { by: "ai", reply: "d", text: "済んだ返事" },
    { by: "user", resolve: "d" },
  ]),
]);

it("lists the unread replies of every file, newest first", () => {
  const unread = toUnreadMessages(logs, new Set());
  expect(unread.map(({ fileName, message }) => [fileName, message.text])).toStrictEqual([
    ["new.md", "新しい返事"],
    ["old.md", "古い返事"],
  ]);
});

it("leaves out what was already seen", () => {
  const seen = new Set(toUnreadMessages(logs, new Set()).map(({ key }) => key));
  expect(toUnreadMessages(logs, seen)).toStrictEqual([]);
});
