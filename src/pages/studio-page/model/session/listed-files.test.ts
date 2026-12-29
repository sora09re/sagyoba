import { expect, it } from "vite-plus/test";
import {
  CommentLinesSchema,
  FolderKeySchema,
  SyncedFileNameSchema,
  WrittenAtSchema,
} from "#shared/values.ts";
import { toFile } from "../file-sync/file-sync-test-session";
import { toListedFiles } from "./listed-files";

const directoryKey = FolderKeySchema.parse("dir");
const toName = (name: string) => SyncedFileNameSchema.parse(name);
const toTime = (day: number) =>
  WrittenAtSchema.parse(`2026-01-${String(day).padStart(2, "0")}T00:00:00.000Z`);
const toSummary = (name: string, day: number, directory = "dir") => ({
  id: `file:${directory}:${name}`,
  title: name,
  kind: "note" as const,
  updatedAt: toTime(day),
});
const toLines = (...lines: readonly object[]) =>
  CommentLinesSchema.parse(lines.map((line) => JSON.stringify(line)).join("\n"));

it("lists the files of the folder by when they were last written, not when they were read", () => {
  const files = [toSummary("a.md", 9), toSummary("b.md", 8), toSummary("c.md", 10, "other")];
  const receivedFiles = new Map([
    [toName("a.md"), { ...toFile("1", "", toName("a.md")), writtenAt: toTime(1) }],
    [toName("b.md"), { ...toFile("1", "", toName("b.md")), writtenAt: toTime(2) }],
  ]);
  const listed = toListedFiles(files, { commentLogs: new Map(), directoryKey, receivedFiles });
  expect(listed).toMatchObject([
    { title: "b.md", updatedAt: toTime(2) },
    { title: "a.md", updatedAt: toTime(1) },
  ]);
});

it("counts a comment as an update, but not a mark that an AI has read it", () => {
  const files = [toSummary("a.md", 1), toSummary("b.md", 2), toSummary("c.md", 3)];
  const commentLogs = new Map([
    [toName("a.md"), toLines({ at: toTime(5), by: "user", id: "c-1", text: "x" })],
    [
      toName("b.md"),
      toLines(
        { at: toTime(1), by: "user", id: "c-2", text: "x" },
        { at: toTime(9), by: "ai", name: "Aoi", read: "c-2" },
      ),
    ],
  ]);
  const listed = toListedFiles(files, { commentLogs, directoryKey, receivedFiles: new Map() });
  expect(listed.map(({ title }) => title)).toEqual(["a.md", "c.md", "b.md"]);
});
