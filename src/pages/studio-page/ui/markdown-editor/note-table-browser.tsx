import { afterEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { readQuote, readShownSelection } from "@/features/comments";
import { cleanUp, find, render } from "./markdown-editor-test-view";

afterEach(cleanUp);

const table = "前\n\n| 名前 | 数 |\n| --- | --- |\n| りんご | 1 |\n| みかん |  |\n\n後\n";

/** 書いているセルの中に、カーソルを置く。 */
function selectInput(container: HTMLElement, offset: number) {
  const input = find(container, ".note-cell-input > textarea");
  if (!(input instanceof HTMLTextAreaElement)) throw new TypeError("書く欄ではありません。");
  input.setSelectionRange(offset, offset);
  return input;
}

function readCells(container: HTMLElement) {
  return [...container.querySelectorAll(".note-table :is(th, td)")].map(
    (cell) => cell.querySelector("textarea")?.value ?? cell.textContent,
  );
}

it("edits a cell in place, keeping the table as a table", async () => {
  const { container, readSaved } = await render(table);
  await page.getByRole("cell", { name: "りんご" }).click();
  await expect.element(page.getByRole("textbox", { name: "セルの中身" })).toHaveFocus();
  selectInput(container, 3);
  await userEvent.keyboard(" a|b ");
  await expect.poll(readSaved).toContain(String.raw`| りんご a\|b | 1 |`);
  expect(readCells(container)).toEqual(["名前", "数", "りんご a|b ", "1", "みかん", ""]);
  expect(container.querySelector(".note-table-source")).toBeNull();

  await userEvent.keyboard("{Tab}{ControlOrMeta>}a{/ControlOrMeta}23{Tab}{Tab}5");
  await expect.poll(readSaved).toContain("| 23 |\n| みかん | 5 |\n");
  await userEvent.keyboard("{Tab}x");
  await expect.poll(readSaved).toContain("| みかん | 5 |\nx\n後");
  expect(container.querySelector(".note-cell-input")).toBeNull();
});

it("moves down with Enter, and back with Shift+Tab", async () => {
  const { container, readSaved } = await render(table);
  await page.getByRole("columnheader", { name: "名前" }).click();
  await userEvent.keyboard("{Enter}{Enter}{Shift>}{Tab}{/Shift}9");
  await expect.poll(readSaved).toContain("| りんご | 19 |");
  await userEvent.keyboard("{ControlOrMeta>}z{/ControlOrMeta}");
  await expect.poll(readSaved).toBe(table);
  expect(readCells(container)).toContain("1");
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => container.querySelector(".note-cell-input")).toBeNull();
});

it("keeps writing in the same cell when a row is added above it", async () => {
  const { container, readSaved, replaceOutside } = await render(table);
  await page.getByRole("cell", { name: "みかん" }).click();
  const added = table.replace("| みかん", "| みどり | 3 |\n| みかん");
  replaceOutside(added);
  await expect.poll(() => readCells(container)).toHaveLength(8);
  selectInput(container, 3);
  await userEvent.keyboard("!");
  await expect.poll(readSaved).toBe(added.replace("みかん", "みかん!"));
});

it("writes composed text only when it is decided", async () => {
  const { container, readSaved } = await render(table);
  await page.getByRole("cell", { name: "りんご" }).click();
  const input = selectInput(container, 0);
  const compose = (value: string) => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(
      input,
      value,
    );
    input.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true }));
  };
  input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
  compose("なs");
  await expect.poll(() => readCells(container)).toContain("なs");
  input.dispatchEvent(
    new KeyboardEvent("keydown", { bubbles: true, isComposing: true, key: "Enter" }),
  );
  expect(readSaved()).toBe(table);
  compose("なし");
  input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
  await expect.poll(readSaved).toBe(table.replace("りんご", "なし"));
  expect(document.activeElement).toBe(input);
});

it("comments on the text selected in a cell", async () => {
  const { container } = await render(table);
  await page.getByRole("cell", { name: "みかん" }).click();
  selectInput(container, 0);
  await userEvent.keyboard("{Shift>}{ArrowRight}{ArrowRight}{/Shift}");
  await expect.poll(() => readQuote(container)).toMatchObject({ quote: "みか" });
  expect(readShownSelection(container)?.isCommentedBy(readQuote(container))).toBe(true);
});

it("opens the Markdown only with the button, and leaves selected text alone", async () => {
  const { container, readSaved } = await render(table);
  await page.getByRole("cell", { name: "りんご" }).dblClick();
  expect(container.querySelector(".note-table-source")).toBeNull();
  await userEvent.keyboard("{Escape}");
  await page.getByRole("button", { name: "表を Markdown で編集" }).click();
  await expect.poll(() => container.querySelectorAll(".note-table-source")).toHaveLength(4);
  expect(readSaved()).toBe(table);
});

it("keeps the size of the cell when writing starts", async () => {
  const { container } = await render(table);
  const readWidth = () => find(container, ".note-table tr").getBoundingClientRect().width;
  const before = readWidth();
  await page.getByRole("cell", { name: "りんご" }).click();
  await expect.element(page.getByRole("textbox", { name: "セルの中身" })).toHaveFocus();
  expect(Math.abs(readWidth() - before)).toBeLessThan(2);
});
