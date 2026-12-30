# Kanban

A kanban board is a `.md` file with the mark `<!-- sagyoba-mode: kanban -->`. Each `##` heading is a column and each item below it is a card. A person moves cards on the page, and an AI moves lines in the file.

## Sub-features

- `kanban-drag` moves a card with its note to another column.
- `kanban-menu` moves a card without dragging.
- `kanban-add` adds a card, and `kanban-check` marks it done.
- `kanban-receive` shows a card that was added in the file.

## How to get to it (user POV)

- Choose the board in the list on the left.
- Drag a card, or open its "…" menu and choose "次の列へ".
- Press "カードを追加" below a column.
- Change the `.md` file with an editor or an AI.

## Driving it with control-sagyoba

Preconditions:

- The baseline of the [index](./README.md).

- **Drag.** The card `検索` lands under `## 作業中` with its note `速くする`.

```js
const column = (name) => page.getByRole("region", { exact: true, name });
await page.locator('.diagram-list-item[data-file="board.md"]').click();
await column("未着手").waitFor();
await shoot("before");
await page.locator('[data-card-id="検索#0"]').dragTo(column("作業中"));
await until("the card and its note moved", async () =>
  (await read("board.md")).includes("## 作業中\n\n- [ ] 検索\n  速くする\n"),
);
await shoot("dragged");
```

- **Move from the menu.** The card `画面` moves one column to the right.

```js
await page.getByRole("button", { name: "「画面」の操作" }).click();
await page.getByRole("menuitem", { name: "次の列へ" }).click();
await until("the column is empty", async () =>
  (await read("board.md")).includes("## 未着手\n\n## 作業中\n"),
);
await page.getByRole("region", { exact: true, name: "作業中" }).getByText("画面").waitFor();
```

- **Add and check.** The new card is `- [ ] テスト`, then `- [x] テスト`.

```js
await page.getByRole("button", { name: "「作業中」にカードを追加" }).click();
await page.getByRole("textbox", { name: "カードの内容" }).fill("テスト");
await page.keyboard.press("Enter");
await page.keyboard.press("Escape");
await until("the card is saved", async () => (await read("board.md")).includes("- [ ] テスト\n"));
await page.getByRole("checkbox", { name: "「テスト」を完了にする" }).click();
await until("the check is saved", async () => (await read("board.md")).includes("- [x] テスト\n"));
await shoot("checked");
```

- **Receive a change.** A line added under `## 完了` shows as a card there.

```js
await writeFile(path.join(dir, "board.md"), `${await read("board.md")}- [x] AI が足した\n`);
await page.getByRole("region", { exact: true, name: "完了" }).getByText("AI が足した").waitFor();
log(await read("board.md"));
await shoot("received");
```

## Gotchas

- `data-card-id` is the first line of the card and a number for repeated titles, such as `検索#0`.
- After Enter, the form stays open for the next card. Press Escape to close it.
- A comment points at a card by its first line. Renaming the card detaches the comment.
