import { expect, it } from "vite-plus/test";
import { toDiffRows } from "#shared/diff-lines.ts";
import { readDiffFiles } from "#shared/diff-text.ts";
import { maxLineLength, readDiffTokens, toCodeLanguage } from "./diff-code-tokens";

function read(path: string, body: string) {
  const [file] = readDiffFiles(
    `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n${body}`,
  );
  const rows = toDiffRows(file);
  return { rows, tokens: readDiffTokens(file.path, rows) };
}

it.each([
  ["src/a.ts", "ts"],
  ["src/a.test.MTS", "ts"],
  ["Dockerfile", "dockerfile"],
  ["docker/Dockerfile.dev", "dockerfile"],
  [".env.local", "env"],
  ["src.d/LICENSE", ""],
])("reads the language of %s", (path, language) => {
  expect(toCodeLanguage(path)).toBe(language);
});

it("reads the code before and after the change apart, and keeps every character", () => {
  const { rows, tokens } = read(
    "a.ts",
    "@@ -1,3 +1,3 @@\n-/* open\n+const a = 1;\n const b = 2;\n-*/\n+const c = 3;\n",
  );
  const classes = tokens.map(
    (line) => line?.find(({ className }) => className !== undefined)?.className,
  );
  expect(classes).toEqual([undefined, "comment", "keyword", "keyword", "comment", "keyword"]);
  expect(tokens.slice(1).map((line) => line?.map(({ value }) => value).join(""))).toEqual(
    rows.slice(1).map(({ text }) => text),
  );
});

it("does not carry an open comment to the next hunk", () => {
  const { tokens } = read("a.ts", "@@ -1 +1 @@\n+/* open\n@@ -9 +9 @@\n+const a = 1;\n");
  expect(tokens[3]?.[0]).toEqual({ className: "keyword", value: "const" });
});

it("leaves long lines and unknown files without colors", () => {
  const long = read("a.ts", `@@ -0,0 +1,2 @@\n+${"1".repeat(maxLineLength + 1)}\n+const a = 1;\n`);
  expect(long.tokens[1]).toBeUndefined();
  expect(long.tokens[2]?.[0]?.className).toBe("keyword");
  const unknown = read("a.unknown", "@@ -0,0 +1 @@\n+const a = 1;\n");
  expect(unknown.tokens[1]).toEqual([{ className: undefined, value: "const a = 1;" }]);
});
