import { createRoot } from "react-dom/client";
import { MantineProvider } from "@mantine/core";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { AiNameSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { toFileLink } from "../../model/comments/linked-files";
import { CommentFilesContext } from "./comment-files-context";
import { CommentText } from "./comment-text";
import "@mantine/core/styles.css";
import "./comments.css";

const aiNames = [AiNameSchema.parse("Claude")];
let cleanup = () => {};
let openedFiles: string[] = [];
const files = [{ name: SyncedFileNameSchema.parse("注文 図.mmd"), title: "注文の流れ" }];
const openFile = (name: string) => openedFiles.push(name) > 0;

afterEach(() => {
  cleanup();
  openedFiles = [];
});

function show(text: string): HTMLElement {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <CommentFilesContext value={{ files, linkable: files, openFile }}>
        <CommentText aiNames={aiNames} text={text} />
      </CommentFilesContext>
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  return container;
}

function find(container: HTMLElement, selector: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`${selector} がありません`);
  return element;
}

async function rendered(text: string): Promise<HTMLElement> {
  const container = show(text);
  await expect.poll(() => container.querySelector(".comment-message-text")).not.toBeNull();
  return container;
}

it("太字、箇条書き、コードを Markdown として出す", async () => {
  const container = await rendered("**太字** と `code`\n\n- 1つ目\n- 2つ目");
  expect(container.querySelector("strong")?.textContent).toBe("太字");
  expect(container.querySelector("code")?.textContent).toBe("code");
  expect(container.querySelectorAll("li")).toHaveLength(2);
});

it("1つの改行も、書いたとおりに改行して見せる", async () => {
  const container = await rendered("1行目\n2行目");
  const line = find(container, ".comment-message-text p");
  expect(line.textContent).toBe("1行目\n2行目");
  // 1行は 14px × 1.6 = 22.4px（comments.css）。
  expect(line.getBoundingClientRect().height).toBeCloseTo(22.4 * 2, 0);
});

it("HTML は文字のまま出す", async () => {
  const container = await rendered("<b>太字にしない</b>");
  expect(container.querySelector("b")).toBeNull();
  expect(container.querySelector(".comment-message-text")?.textContent).toBe("<b>太字にしない</b>");
});

it("外のリンクは新しいタブで開き、画面で開かないファイルは文字にする", async () => {
  const container = await rendered("[外](https://example.com) と [中](src/main.ts)");
  const links = [...container.querySelectorAll("a")].map((link) => [link.href, link.target]);
  expect(links).toEqual([["https://example.com/", "_blank"]]);
  expect(container.querySelector(".comment-message-text")?.textContent).toBe("外 と 中");
});

it("AI を呼ぶ「@名前」だけに色を付け、コードやメールアドレスは文字のまま出す", async () => {
  const container = await rendered(
    "**@Claude** と@claudeさん、`@Claude`、mail@claude.example、@media",
  );
  const calls = [...container.querySelectorAll(".comment-mention")];
  expect(calls.map(({ textContent }) => textContent)).toEqual(["@Claude", "@claude"]);
  expect(container.textContent).toContain(
    "@Claude と@claudeさん、@Claude、mail@claude.example、@media",
  );
});

it("フォルダの中のファイルへのリンクを押すと、画面の中で開く", async () => {
  const container = await rendered(`作りました：${toFileLink(files[0])}`);
  const link = find(container, "a");
  expect(link.textContent).toBe("注文の流れ");
  link.click();
  expect(openedFiles).toEqual(["注文 図.mmd"]);
});

it("リンク先のファイルがなければ、そう分かるようにする", async () => {
  const container = await rendered("[古い図](old.mmd)");
  expect(container.querySelector("a")).toBeNull();
  expect(container.querySelector(".comment-message-text")?.textContent).toBe(
    "古い図（ファイルが見つかりません）",
  );
});

it("外の画像は読み込まず、リンクにする", async () => {
  const container = await rendered("![図](https://example.com/a.png)");
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector("a")?.textContent).toBe("図");
});

it("コードをコピーする。できなければ、そう伝える", async () => {
  await rendered("```sh\nnpm i\n\nnpm t\n```");
  const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  await page.getByRole("button", { name: "コードをコピー" }).click();
  expect(writeText).toHaveBeenCalledWith("npm i\n\nnpm t");
  await expect.element(page.getByRole("button", { name: "コピーしました。" })).toBeVisible();
  cleanup();
  writeText.mockRejectedValue(new Error("だめ"));
  await rendered("```\na\n```");
  await page.getByRole("button", { name: "コードをコピー" }).click();
  await expect.element(page.getByRole("button", { name: "コピーできませんでした" })).toBeVisible();
  writeText.mockRestore();
});

it("コードに言語の色を付ける。言語が分からなければ、文字のまま出す", async () => {
  const code = 'const a = "<b>"; // 説明\nreturn a;';
  const container = await rendered(`\`\`\`ts\n${code}\n\`\`\``);
  const words = [...container.querySelectorAll<HTMLElement>(".code-token-keyword")];
  expect(words.map(({ textContent }) => textContent)).toEqual(["const", "return"]);
  const block = find(container, "pre code");
  expect(block.textContent.trimEnd()).toBe(code);
  expect(getComputedStyle(words[0]).color).not.toBe(getComputedStyle(block).color);
  cleanup();
  const plain = await rendered(`\`\`\`\n${code}\n\`\`\``);
  expect(plain.querySelector("pre span")).toBeNull();
  expect(find(plain, "pre code").textContent.trimEnd()).toBe(code);
});

const longLine = "npm stage approve 69d1225f-520d-409d-9349-3e71234c4153 ".repeat(3);
const wideRow = `|${" とても長い見出しの列 |".repeat(12)}`;

it.each([
  ["pre", `\`\`\`sh\n${longLine}\n\`\`\``],
  ["table", `${wideRow}\n|${" --- |".repeat(12)}\n${wideRow}`],
])("長い %s は、コメント全体ではなく、その中だけを横にスクロールする", async (selector, text) => {
  const container = await rendered(text);
  const body = find(container, ".comment-message-text");
  // 吹き出しと同じ入れ子と幅にする。
  const card = document.createElement("div");
  card.style.cssText = "width: 300px; overflow: auto";
  card.innerHTML = '<ul class="comment-messages"><li class="comment-message"></li></ul>';
  container.append(card);
  find(card, "li").append(body.cloneNode(true));
  const inner = find(card, selector);
  expect(card.scrollWidth).toBe(card.clientWidth);
  expect(inner.scrollWidth).toBeGreaterThan(inner.clientWidth);
});

function toTable(count: number): string {
  return `|${" とても長い見出しの列 |".repeat(count)}\n|${" --- |".repeat(count)}`;
}

it("列の多い表でも、列を細くしすぎない。3列までは吹き出しに収める", async () => {
  const wide = await rendered(toTable(8));
  // 14px × 6em（comments.css）。
  expect(find(wide, "th").getBoundingClientRect().width).toBeGreaterThanOrEqual(84);
  cleanup();
  const narrow = await rendered(toTable(3));
  // 吹き出しの幅 320px から、余白と枠線を引いた幅。
  narrow.style.width = "294px";
  const table = find(narrow, "table");
  expect(table.scrollWidth).toBe(table.clientWidth);
});
