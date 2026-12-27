import { afterEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { cleanUp, render } from "./markdown-editor-test-view";

afterEach(cleanUp);

const option = (name: string) => page.getByRole("option", { name });

it("puts a link to the chosen file into the note", async () => {
  const { placeCaret, readMarked, readSaved } = await render("- これ");
  placeCaret("- これ|");
  await userEvent.keyboard("@");
  await expect.element(option("使い方guide.md")).toBeVisible();
  await userEvent.keyboard("{ArrowDown}{Enter}");
  expect(readMarked()).toBe("- これ[使い方](guide.md) |");
  await expect.poll(readSaved).toBe("- これ[使い方](guide.md) ");
});

it("narrows the files by a part of the name, and keeps the text after Escape", async () => {
  const { placeCaret, readMarked } = await render("");
  placeCaret("|");
  await userEvent.keyboard("@注文");
  await expect.element(option("注文の流れorder.mmd")).toBeVisible();
  await expect.element(option("使い方guide.md")).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}{Enter}");
  expect(readMarked()).toBe("@注文\n|");
});

it.each(["```ts\n|\n```", "mail|"])("shows no files in %s", async (marked) => {
  const { placeCaret, readMarked } = await render(marked.replace("|", ""));
  placeCaret(marked);
  await userEvent.keyboard("@");
  expect(readMarked()).toBe(marked.replace("|", "@|"));
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
});

it("puts a link into a cell of a table in the note", async () => {
  const { readSaved } = await render("| 名前 |\n| --- |\n| りんご |\n");
  await page.getByRole("cell", { name: "りんご" }).click();
  await userEvent.keyboard("{ControlOrMeta>}a{/ControlOrMeta}@使");
  await option("使い方 guide.md").click();
  await expect.poll(readSaved).toContain("| [使い方](guide.md) |");
  await expect.element(page.getByRole("textbox", { name: "セルの中身" })).toHaveFocus();
});
