import { afterEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { parseCommentLog } from "#shared/comment-log.ts";
import { CommentLinesSchema } from "#shared/values.ts";
import { markQuotes, readQuote } from "../quotes/quotes";
import { cleanUp, find, opened, render } from "./markdown-editor-test-view";

afterEach(cleanUp);

async function type(marked: string, keys: string) {
  const note = await render(marked.replace("|", ""));
  note.placeCaret(marked);
  await userEvent.keyboard(keys);
  return note.readMarked();
}

it("shows what is typed at once in one pane, and draws Mermaid as a diagram", async () => {
  const { container, placeCaret, readSaved, replaceOutside } = await render("# 見出し\n");
  expect(container.querySelector(".cm-content")?.textContent).toBe("見出し");
  placeCaret("# 見出し\n|");
  await userEvent.keyboard("**太字** ");
  await expect.poll(readSaved).toBe("# 見出し\n**太字** ");
  expect(container.querySelector(".note-strong")?.textContent).toBe("太字");
  expect(container.querySelector("textarea")).toBeNull();
  replaceOutside("# 見出し\n\n```mermaid\nflowchart LR\n  a --> b\n```\n");
  await expect.poll(() => container.querySelector(".markdown-diagram svg")).not.toBeNull();
});

it.each([
  ["- 一つ目|", "{Enter}a", "- 一つ目\n- a|"],
  ["- [x] 済み|", "{Enter}a", "- [x] 済み\n- [ ] a|"],
  ["- [ ] 一|二", "{Enter}", "- [ ] 一\n- [ ] |二"],
  ["- [ ] 一つ目|", "{Enter}{Enter}a", "- [ ] 一つ目\na|"],
  ["1. 一\n2. 二|\n3. 三", "{Enter}", "1. 一\n2. 二\n3. |\n4. 三"],
  ["- 一\n  - 二|", "{Enter}{Enter}", "- 一\n  - 二\n- |"],
  ["- 一\n- 二|\n  - 三", "{Tab}", "- 一\n  - 二|\n    - 三"],
  ["- 一\n  - 二|", "{Shift>}{Tab}{/Shift}", "- 一\n- 二|"],
  ["1. 一\n2. |二", "{Tab}", "1. 一\n   2. |二"],
  ["- [ ] 一\n- [ ] |二", "{Backspace}", "- [ ] 一\n|二"],
  ["- 一\n  - |二", "{Backspace}", "- 一\n- |二"],
  ["- 一|\n- 二", "{Delete}", "- 一|二"],
  ["一\n- |二", "{ArrowLeft}", "一|\n- 二"],
  ["一\n- 二|", "{Home}", "一\n- |二"],
  ["```\n- 一|\n```", "{Enter}", "```\n- 一\n|\n```"],
  ["ふつうの行|", "{Enter}", "ふつうの行\n|"],
])("edits lists as people expect: %j and %s", async (before, keys, after) => {
  expect(await type(before, keys)).toBe(after);
});

it("shows a to-do as a checkbox only, and toggles it in the file", async () => {
  const { container, readSaved } = await render("- [ ] 牛乳\n- [x] 卵\n");
  expect(container.querySelector(".cm-content")?.textContent).toBe("牛乳卵");
  await page.getByRole("checkbox", { name: "牛乳" }).click();
  await expect.poll(readSaved).toBe("- [x] 牛乳\n- [x] 卵\n");
  await expect.element(page.getByRole("checkbox", { name: "牛乳" })).toBeChecked();
});

it("keeps the caret at the same words when the file changes above it", async () => {
  const { placeCaret, readMarked, replaceOutside } = await render("一行目\n二行目\n");
  placeCaret("一行目\n二|行目\n");
  replaceOutside("足した行\n一行目\n二行目\n");
  await expect.poll(readMarked).toBe("足した行\n一行目\n二|行目\n");
});

it("keeps the caret at the same words when the file changes above and below it", async () => {
  const { placeCaret, readMarked, replaceOutside } = await render("一行目\n二行目\n三行目\n");
  placeCaret("一行目\n二|行目\n三行目\n");
  replaceOutside("直した一行目\n二行目\n直した三行目\n");
  await expect.poll(readMarked).toBe("直した一行目\n二|行目\n直した三行目\n");
});

it("colors code, and shows tables as tables", async () => {
  const { container } = await render(
    "```ts\nconst a = 1; // 説明\n```\n\n| 名前 |\n| --- |\n| 表の中 |\n",
  );
  expect(container.querySelector(".note-token-keyword")?.textContent).toBe("const");
  expect(container.querySelector(".note-token-comment")?.textContent).toBe("// 説明");
  await expect.element(page.getByRole("cell", { name: "表の中" })).toBeVisible();
  await page.getByRole("button", { name: "表を Markdown で編集" }).click();
  await expect.poll(() => container.querySelector(".note-table-source")).not.toBeNull();
});

it.each([
  ["```ts\nconst a = 1;\n\nconst b = 2;\n```\n", "const a = 1;\n\nconst b = 2;"],
  ["- 手順\n\n  ```sh\n  npm i\n    npm t\n  ```\n", "npm i\n  npm t"],
  ["> ```\n> 一\n> 二\n> ```\n", "一\n二"],
  ["文\n\n    字下げ\n    二行目\n", "字下げ\n二行目"],
])("copies only the code of a block: %j", async (text, code) => {
  const { container, readMarked } = await render(text);
  const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  const before = readMarked();
  await page.getByRole("button", { name: "コードをコピー" }).click();
  expect(writeText).toHaveBeenCalledWith(code);
  await expect.element(page.getByRole("button", { name: "コピーしました。" })).toBeVisible();
  expect(readMarked()).toBe(before);
  expect(container.querySelector(".cm-content")?.contains(document.activeElement)).toBe(false);
  writeText.mockRestore();
});

it("copies the code as it is now, and has no button for an empty block", async () => {
  const { container, placeCaret } = await render("```\na\n```\n");
  const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  placeCaret("```\na|\n```\n");
  await userEvent.keyboard("b");
  await page.getByRole("button", { name: "コードをコピー" }).click();
  expect(writeText).toHaveBeenCalledWith("ab");
  await userEvent.keyboard("{Backspace}{Backspace}");
  await expect.poll(() => container.querySelector(".copy-code-button")).toBeNull();
  writeText.mockRestore();
});

it("opens links to files in the folder on the page", async () => {
  await render("[図](./a%20b.mmd)");
  await page.getByRole("link", { name: "図" }).click();
  expect(opened).toHaveBeenCalledWith("a b.mmd");
});

it("puts a button after commented text, which stops writing to show the comment", async () => {
  const { container, placeCaret } = await render("一行目\n二行目\n");
  const { threads } = parseCommentLog(
    CommentLinesSchema.parse(
      JSON.stringify({ by: "user", id: "c-1", on: { quote: "二行目" }, text: "これは？" }),
    ),
  );
  markQuotes(container, threads);
  const button = container.querySelector<HTMLElement>(".note-comment-button");
  expect(button?.dataset.commentId).toBe("c-1");
  expect(button?.checkVisibility()).toBe(false);

  placeCaret("一|行目\n二行目\n");
  expect(document.activeElement).toBe(container.querySelector(".cm-content"));
  button?.click();
  expect(document.activeElement).toBe(document.body);
});

it.each([
  ["牛|乳", ["ToDo にする"], "- [ ] 牛|乳"],
  ["|", ["ToDo にする"], "- [ ] |"],
  ["- [x] 牛乳|", ["ToDo にする"], "牛乳|"],
  ["1. 牛乳|", ["箇条書きにする"], "- 牛乳|"],
  ["牛乳|", ["見出しにする", "見出しにする"], "## 牛乳|"],
  ["### 牛乳|", ["見出しにする"], "牛乳|"],
  ["- 一\n- 二|", ["段を下げる", "ToDo にする"], "- 一\n  - [ ] 二|"],
  ["- 一\n  - 二|", ["段を上げる"], "- 一\n- 二|"],
  ["牛乳|", ["見出しにする", "元に戻す"], "牛乳|"],
])("writes marks with buttons: %j and %j", async (before, labels, after) => {
  const { container, placeCaret, readMarked } = await render(before.replace("|", ""));
  placeCaret(before);
  await expect.poll(() => container.querySelector(".note-toolbar")).not.toBeNull();
  for (const label of labels) {
    container.querySelector<HTMLElement>(`.note-toolbar [aria-label="${label}"]`)?.click();
  }
  expect(readMarked()).toBe(after);
});

/** 指を動かしても、画面が動かないようにしているか。 */
function isDragStopped(target: Element): boolean {
  return !target.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, cancelable: true }));
}

it("fits above the keyboard while writing, so that the bar stays without moving the page", async () => {
  const { container, placeCaret } = await render(`一行目\n${"- 行\n".repeat(60)}`);
  const bar = find(container, ".canvas-pane-header");
  const line = find(container, ".cm-line");
  const editor = find(container, ".markdown-editor");
  const before = editor.getBoundingClientRect();
  const barTop = bar.getBoundingClientRect().top;
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const height = vi
    .spyOn(VisualViewport.prototype, "height", "get")
    .mockReturnValue(window.innerHeight - 300);
  const offset = vi.spyOn(VisualViewport.prototype, "offsetTop", "get").mockReturnValue(120);
  expect(isDragStopped(bar)).toBe(false);

  placeCaret("|一行目");
  await expect
    .poll(() => editor.getBoundingClientRect().height)
    .toBeCloseTo(before.height - 300, 0);
  // iOS がずらした画面を元に戻し、帯は動かさない。
  expect(scrollTo).toHaveBeenCalledWith(0, 0);
  window.visualViewport?.dispatchEvent(new Event("scroll"));
  expect(bar.getBoundingClientRect().top).toBe(barTop);
  expect(isDragStopped(bar)).toBe(true);
  expect(isDragStopped(line)).toBe(false);

  find(container, ".cm-content").blur();
  await expect.poll(() => editor.getBoundingClientRect().height).toBe(before.height);
  expect(isDragStopped(bar)).toBe(false);
  for (const spy of [scrollTo, height, offset]) spy.mockRestore();
});

it("comments on every selected line, however long the selection is", async () => {
  const text = Array.from(
    { length: 12 },
    (_, index) => `- [ ] ${index + 1}つ目の、長めに書いた ToDo の行`,
  ).join("\n");
  const { container, placeCaret } = await render(text);
  placeCaret(`|${text}`);
  await userEvent.keyboard("{ControlOrMeta>}a{/ControlOrMeta}");
  expect(text.length).toBeGreaterThan(200);
  expect(readQuote(container)).toMatchObject({ quote: text });
});

it("marks the selected one of the same words", async () => {
  const { container, placeCaret } = await render("牛乳\n卵\n牛乳\n");
  placeCaret("牛乳\n卵\n|牛乳\n");
  await userEvent.keyboard("{Shift>}{End}{/Shift}");
  const on = readQuote(container);
  expect(on).toEqual({ after: "\n", before: "牛乳\n卵\n", quote: "牛乳" });
  const line = JSON.stringify({ by: "user", id: "c-1", on, text: "これは？" });
  markQuotes(container, parseCommentLog(CommentLinesSchema.parse(line)).threads);
  const lines = [...container.querySelectorAll(".cm-line")];
  expect(lines.map((row) => row.querySelector(".note-commented") !== null)).toEqual([
    false,
    false,
    true,
    false,
  ]);
});
