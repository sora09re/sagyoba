import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import type { DiffDocument } from "../../../../entities/studio-file";
import { DiffDocumentView } from "./diff-document-view";
import "@mantine/core/styles.css";
import "../studio-page.css";

let cleanup = () => {};
afterEach(() => {
  cleanup();
});

function render(text: string) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const diff: DiffDocument = {
    createdAt: "",
    id: "a",
    text,
    title: "差分の確認",
    type: "diff",
    updatedAt: "",
  };
  root.render(
    <MantineProvider>
      <div className="app-shell" style={{ display: "grid", height: 600, width: 700 }}>
        <DiffDocumentView document={diff} />
      </div>
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
}

const source = `# pr: https://github.com/o/r/pull/12
# repo: /Users/me/shop
# base: ${"a".repeat(40)}
# head: ${"b".repeat(40)}
`;
const small = `diff --git a/src/a.ts b/src/a.ts
--- a/src/a.ts
+++ b/src/a.ts
@@ -1,2 +1,2 @@
 const kept = 1;
-const old = 1;
+const next = 2;
diff --git a/logo.png b/logo.png
Binary files a/logo.png and b/logo.png differ
`;

const toBig = (size: number) =>
  `diff --git a/big.txt b/big.txt\n--- a/big.txt\n+++ b/big.txt\n@@ -0,0 +1,${size} @@\n${Array.from({ length: size }, (_, index) => `+line ${index + 1}\n`).join("")}`;

it("shows the PR, the numbered lines, and folds each file", async () => {
  render(source + small);
  const link = page.getByRole("link", { name: "PR #12" });
  await expect.element(link).toHaveAttribute("href", "https://github.com/o/r/pull/12");
  await expect.element(page.getByText("aaaaaaa … bbbbbbb")).toBeVisible();
  await expect
    .element(page.getByText("バイナリファイルのため、中身は表示できません。"))
    .toBeVisible();

  await expect.element(page.getByText("const next = 2;")).toBeVisible();
  const rows = [...document.querySelectorAll<HTMLElement>(".diff-row")];
  expect(rows.map((row) => [...row.children].map(({ textContent }) => textContent))).toEqual([
    ["11", " ", "const kept = 1;"],
    ["2", "-", "const old = 1;"],
    ["2", "+", "const next = 2;"],
  ]);

  const file = page.getByRole("button", { name: /src\/a\.ts/u });
  await file.click();
  await expect.element(file).toHaveAttribute("aria-expanded", "false");
  expect(document.querySelectorAll(".diff-row")).toHaveLength(0);
  await page.getByRole("button", { name: "すべて折りたたむ" }).click();
  await page.getByRole("button", { name: "すべて開く" }).click();
  await expect.element(page.getByText("const next = 2;")).toBeVisible();
});

it("colors the code by the extension of the file", async () => {
  render(small);
  await expect.element(page.getByText("const next = 2;")).toBeVisible();
  const words = [...document.querySelectorAll<HTMLElement>(".code-token-keyword")];
  expect(words.map(({ textContent }) => textContent)).toEqual(["const", "const", "const"]);
  const [text] = document.querySelectorAll(".diff-row-text");
  expect(getComputedStyle(text).color).not.toBe(getComputedStyle(words[0]).color);
});

it("does not make a link of a URL that is not on the web", async () => {
  render(`# pr: javascript:alert(1)\n${small}`);
  await expect.element(page.getByText("javascript:alert(1)")).toBeVisible();
  expect(document.querySelectorAll(".diff-document a")).toHaveLength(0);
});

it("draws only the lines near the view, and returns to the file when it is folded", async () => {
  render(toBig(50_000) + small);
  await expect.element(page.getByText("line 1", { exact: true })).toBeVisible();
  expect(document.querySelectorAll(".diff-row").length).toBeLessThan(1000);

  const [files] = document.querySelectorAll(".diff-document-files");
  files.scrollTop = 20 * 30_000;
  await expect.element(page.getByText("line 30010", { exact: true })).toBeInTheDocument();
  expect(document.querySelectorAll(".diff-row").length).toBeLessThan(2000);

  await page.getByRole("button", { name: /big\.txt/u }).click();
  expect(files.scrollTop).toBe(0);
  await expect.element(page.getByText("const next = 2;")).toBeVisible();
});
