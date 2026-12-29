import { describe, expect, it } from "vite-plus/test";
import { importDiffDocument, renameDiffDocument } from "./diff-document";
import { readDiffFiles, readDiffSource } from "#shared/diff-text.ts";

const toDiff = (...lines: readonly string[]) => `${lines.join("\n")}\n`;

describe("readDiffSource", () => {
  it("reads the lines before the first file only", () => {
    const text = toDiff(
      "# title: 検索を速くする",
      "# pr: https://github.com/o/r/pull/12",
      "# repo: /Users/me/my repo",
      "# base: aaa",
      "# head:",
      "diff --git a/x b/x",
      "# head: ccc",
    );
    expect(readDiffSource(text)).toEqual({
      base: "aaa",
      pr: "https://github.com/o/r/pull/12",
      repo: "/Users/me/my repo",
      title: "検索を速くする",
    });
    expect(importDiffDocument(text)).toMatchObject({ text, title: "検索を速くする", type: "diff" });
    expect(importDiffDocument("diff --git a/x b/x").title).toBe("インポートした差分");
  });
});

describe("renameDiffDocument", () => {
  const body = "diff --git a/x b/x\n# title: 中の行\n";
  it.each([
    [`# title: 前\n# pr: url\n${body}`, `# title: $&後\n# pr: url\n${body}`],
    ["# title: 前\r\n--- a/x\r\n", "# title: $&後\r\n--- a/x\r\n"],
    [`# title:\n${body}`, `# title: $&後\n${body}`],
    [`# title: $&後\n${body}`, `# title: $&後\n${body}`],
    [body, `# title: $&後\n${body}`],
  ])("writes the title above the first file of %j", (text, renamed) => {
    expect(renameDiffDocument(importDiffDocument(text), "$&後")).toMatchObject({
      text: renamed,
      title: "$&後",
    });
    expect(importDiffDocument(renamed).title).toBe("$&後");
  });
});

describe("readDiffFiles", () => {
  it("numbers the lines, and keeps lines that look like headers", () => {
    const [file, next] = readDiffFiles(
      toDiff(
        "diff --git a/q.sql b/q.sql",
        "index 1..2 100644",
        "--- a/q.sql",
        "+++ b/q.sql",
        "@@ -3,3 +3,3 @@ select",
        " a",
        "--- old",
        "+++ new",
        "",
        "@@ -20 +20,2 @@",
        "-x\r",
        "+x",
        "+y",
        "\\ No newline at end of file",
        "diff --git a/b.txt b/b.txt",
      ),
    );
    expect(file).toMatchObject({
      addedCount: 3,
      path: "q.sql",
      removedCount: 2,
      status: "modified",
    });
    expect(file.hunks[0]).toEqual({
      heading: "@@ -3,3 +3,3 @@ select",
      lines: [
        { after: 3, before: 3, kind: "context", text: "a" },
        { before: 4, kind: "removed", text: "-- old" },
        { after: 4, kind: "added", text: "++ new" },
        { after: 5, before: 5, kind: "context", text: "" },
      ],
    });
    expect(file.hunks[1].lines).toEqual([
      { before: 20, kind: "removed", text: "x" },
      { after: 20, kind: "added", text: "x" },
      { after: 21, kind: "added", text: "y" },
      { kind: "note", text: "No newline at end of file" },
    ]);
    expect(next).toMatchObject({ hunks: [], path: "b.txt" });
  });

  it.each([
    [["new file mode 100644", "--- /dev/null", "+++ b/x"], { path: "x", status: "added" }],
    [["deleted file mode 100644", "--- a/x", "+++ /dev/null"], { path: "x", status: "removed" }],
    [
      ["rename from old name.ts", "rename to new.ts"],
      { path: "new.ts", previousPath: "old name.ts", status: "renamed" },
    ],
    [["Binary files a/x and b/x differ"], { hidden: "binary", path: "x" }],
    [["@@@ -1,2 -1,2 +1,3 @@@", "++z"], { hidden: "combined", hunks: [] }],
  ])("reads %j", (lines, expected) => {
    expect(readDiffFiles(toDiff("diff --git a/x b/x", ...lines))).toMatchObject([expected]);
  });

  it.each([
    ["diff --git a/my file b/my file", "my file"],
    [String.raw`diff --git "a/\346\263\250.md" "b/\346\263\250.md"`, "注.md"],
    ["diff --git src/x.ts src/x.ts", "src/x.ts"],
  ])("reads the path of %j", (line, path) => {
    expect(readDiffFiles(line)).toMatchObject([{ path }]);
  });

  it("reads diffs without the git lines, and stops at a cut-off hunk", () => {
    const files = readDiffFiles(
      toDiff("--- a.txt\t2026-01-01", "+++ a.txt", "@@ -1 +1 @@", "-a", "+b") +
        toDiff("--- b.txt", "+++ b.txt", "@@ -1,9 +1,9 @@", " a", "diff --git a/c b/c"),
    );
    expect(files.map(({ hunks, path }) => [path, hunks.length])).toEqual([
      ["a.txt", 1],
      ["b.txt", 1],
      ["c", 0],
    ]);
  });
});
