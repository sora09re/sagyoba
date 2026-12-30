# Files

The menu on the left lists the files of the folder. A person creates, finds, duplicates, and deletes files there, and sees files that an AI or an editor adds.

## Sub-features

- `files-create` makes a file on disk from "新規作成".
- `files-search` finds names, text, and comments, and opens the match.
- `files-duplicate` copies a file next to the original.
- `files-delete` moves a file to the trash, and one press brings it back unchanged.
- `files-arrive` marks a file added from outside as new, without leaving the open file.
- `files-unreadable` lists a file that cannot be read as a diagram.

## How to get to it (user POV)

- Press "新規作成", choose a kind, and press "作成".
- Type in the search box above the list.
- Point at a row and open its "…" menu for "複製" and "削除".
- Add a file to the folder with an editor or an AI.

## Driving it with control-sagyoba

Preconditions:

- The baseline of the [index](./README.md).

- **Create.** A flowchart named `配送` becomes `配送.mmd` at once, and opens.

```js
await page.getByRole("button", { exact: true, name: "新規作成" }).click();
await page.getByRole("radio", { exact: true, name: "フローチャート" }).click();
await page.getByRole("textbox", { name: "タイトル" }).fill("配送");
await page.getByRole("dialog").getByRole("button", { exact: true, name: "作成" }).click();
await until("the new file is on disk", () => existsSync(path.join(dir, "配送.mmd")));
await page.locator('.diagram-list-item-selected[data-file="配送.mmd"]').waitFor();
await shoot("created");
```

- **Search.** `速くする` is only in the text of the board. The match opens it. A word that is nowhere shows an empty state.

```js
const search = page.getByRole("textbox", { name: "名前・本文・コメントを検索" });
const found = page.locator(".found-passage");
await search.fill("速くする");
await until("one passage matches", async () => (await found.count()) === 1);
await shoot("found");
await found.click();
await page.locator('.diagram-list-item-selected[data-file="board.md"]').waitFor();
await search.fill("どこにもない言葉");
await page.getByText("一致するものはありません。").waitFor();
await search.fill("");
await page.locator('.diagram-list-item[data-file="order.mmd"]').waitFor();
```

- **Duplicate, delete, restore.** The copy has the same text. The deleted file goes to `.sagyoba/trash/`, and "元に戻す" restores it byte for byte.

```js
const act = async (file, name) => {
  const row = page.locator(".diagram-list-row", { has: page.locator(`[data-file="${file}"]`) });
  await row.hover();
  await row.getByRole("button", { name: /の操作$/u }).click();
  await page.getByRole("menuitem", { exact: true, name }).click();
};
await act("order.mmd", "複製");
await until("the copy is on disk", () => existsSync(path.join(dir, "orderのコピー.mmd")));
const before = await read("memo.md");
await act("memo.md", "削除");
await until("the file is gone", () => !existsSync(path.join(dir, "memo.md")));
log(await readdir(path.join(dir, ".sagyoba/trash")));
await shoot("deleted");
await page
  .locator(".file-sync-notice", { hasText: "を削除しました" })
  .getByRole("button", { name: "元に戻す" })
  .click();
await until("the file is back", () => existsSync(path.join(dir, "memo.md")));
assert.equal(await read("memo.md"), before);
```

- **Arrive.** A readable file gets the mark "新着" and does not take over the page. A broken one is listed apart, with the reason.

```js
const opened = page.locator(".diagram-list-item-selected");
const before = await opened.getAttribute("data-file");
await writeFile(path.join(dir, "from-ai.md"), "# AI が作った\n");
await page
  .locator('.diagram-list-item[data-file="from-ai.md"]')
  .getByText("新着", { exact: true })
  .waitFor();
assert.equal(await opened.getAttribute("data-file"), before);
await writeFile(path.join(dir, "broken.mmd"), "flowchart LR\n  a[壊れた");
await page.getByRole("region", { name: "読めないファイル" }).getByText("broken.mmd").waitFor();
await shoot("arrived");
```

## Gotchas

- The list shows the title, not the file name, for notes and boards: `memo.md` is `決めること`. Use `data-file`.
- The "…" button only shows while the row is hovered.
- "元に戻す" also names the undo button and the notice of a changed file. Take the notice by its text, `を削除しました`.
- When nothing is open, a file from outside opens by itself, without "新着".
