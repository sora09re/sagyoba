import { expect, it } from "vite-plus/test";
import { CommentLinesSchema, FileTextSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { toFile } from "../file-sync/file-sync-test-session";
import { toSearchWords } from "./comparable-text";
import { searchFiles } from "./search-files";
import { toSnippet } from "./snippet";

const toName = (name: string) => SyncedFileNameSchema.parse(name);

type Written = {
  readonly comments?: readonly object[];
  readonly text: string;
  readonly title?: string;
};

function search(query: string, written: Readonly<Record<string, Written>>) {
  const entries = Object.entries(written);
  const words = toSearchWords(query);
  const found = searchFiles({
    commentLogs: new Map(
      entries.map(([name, { comments = [] }]) => [
        toName(name),
        CommentLinesSchema.parse(comments.map((line) => JSON.stringify(line)).join("\n")),
      ]),
    ),
    files: entries.map(([name, { title = name }]) => ({
      id: `file:dir:${name}`,
      title,
      kind: "note" as const,
      updatedAt: "2026-01-01T00:00:00.000Z",
    })),
    receivedFiles: new Map(
      entries.map(([name, { text }]) => [
        toName(name),
        toFile("1", FileTextSchema.parse(text), toName(name)),
      ]),
    ),
    words,
  });
  return found.map(({ file, hiddenCount, passages }) => ({
    hiddenCount,
    lines: passages.map((passage) =>
      toSnippet(passage, words)
        .map(({ isMatch, text }) => (isMatch ? `[${text}]` : text))
        .join(""),
    ),
    passages,
    title: file.title,
  }));
}

it("finds the words in names, texts and comments, and lists the names first", () => {
  const found = search("注文", {
    "a.md": { text: "# メモ\n\n- [ ] **注文**を確かめる\n" },
    "b.md": {
      comments: [{ by: "ai", id: "c-1", name: "Aoi", text: "見ました\n注文の件です" }],
      text: "",
    },
    "c.md": { text: "関係ない" },
    "d.md": { text: "# 注文の流れ\n", title: "注文の流れ" },
  });
  expect(found).toMatchObject([
    { lines: [], title: "注文の流れ" },
    { lines: ["[注文]を確かめる"], passages: [{ kind: "text", lineNumber: 3 }], title: "a.md" },
    { lines: ["[注文]の件です"], passages: [{ kind: "comment", threadId: "c-1" }], title: "b.md" },
  ]);
});

it("finds a file only when it has every word, ignoring case and how a voiced mark is written", () => {
  const files = {
    "a.md": { comments: [{ by: "user", id: "c-1", text: "Retry の話" }], text: "ガイド" },
    "b.md": { text: "ガイドだけ" },
  };
  expect(search("ガイド　retry", files)).toMatchObject([
    { lines: ["[ガイド]", "[Retry] の話"], title: "a.md" },
  ]);
  expect(search("ガイド".normalize("NFD"), files)).toHaveLength(2);
});

it("shows a few lines of each file, and counts the others", () => {
  const text = ["語", "語", "語 句", "語", "句"].join("\n");
  expect(search("語 句", { "a.md": { text } })).toMatchObject([
    { hiddenCount: 2, lines: ["[語] [句]", "[語]", "[語]"] },
  ]);
});

it("skips the text that people do not see", () => {
  const files = {
    "a.html": { text: "<style>\n.red { color: red }\n</style>\n<p\n class='red'>A &amp; B</p>" },
    "b.mmd": { text: "flowchart LR\n%% layout red 1 2\n%% red のメモ" },
    "c.mmd": { text: "mindmap\n  %% sagyoba-layout: right\n  red" },
  };
  expect(search("red", files)).toMatchObject([
    { lines: ["%% [red] のメモ"], title: "b.mmd" },
    { lines: ["[red]"] },
  ]);
  expect(search("right", files)).toEqual([]);
  expect(search("a & b", files)).toMatchObject([
    { lines: ["[A] [&] [B]"], passages: [{ lineNumber: 5 }], title: "a.html" },
  ]);
});

it("cuts a long line around the word, and treats symbols as they are", () => {
  const [found] = search("(x.y)", {
    "a.md": { text: `${"あ".repeat(200)}(x.y)${"い".repeat(200)}` },
  });
  expect(found?.lines[0]).toMatch(/^…あ{16}\[\(x\.y\)\]い+…$/u);
  expect(search("example.com", { "a.md": { text: "[ここ](https://example.com)" } })).toMatchObject([
    { lines: ["[ここ](https://[example.com])"] },
  ]);
});
