# Comments

A person presses a box, a sentence, or a card and asks for something. The comment goes to `.sagyoba/comments/<file>.jsonl`, `sagyoba wait` hands it to an AI, and the answer appears in the same place.

## Sub-features

- `comment-box` comments on a box of a diagram.
- `comment-quote` comments on selected text of a note.
- `comment-card` comments on a kanban card.
- `comment-wait` hands the comment to an AI on the command line.
- `comment-answer` shows that the AI read it, and then the answer.
- `comment-resolve` closes the thread and removes its mark.

## How to get to it (user POV)

- In a diagram, press "コメント" at the top (or the C key), then a box.
- In a diagram, press a box, then the "コメント" button next to it.
- In a note, select text, then press the "コメント" button that appears.
- On a board, press the speech bubble of a card.
- An AI agent runs `sagyoba wait <folder>`.

## Driving it with control-sagyoba

Preconditions:

- The baseline of the [index](./README.md).

- **Ask on a box, from the top button.** The comment is one line in the log, the diagram file does not change, and the comment says "未読".

```js
const before = await read("order.mmd");
await page.locator('.diagram-list-item[data-file="order.mmd"]').click();
await page.getByRole("button", { exact: true, name: "コメント" }).first().click();
await page.locator('.react-flow__node[data-id="web"]').click();
await page.getByRole("textbox", { name: "コメントを書く" }).fill("これは何？");
await page.keyboard.press("Enter");
const thread = page.getByRole("region", { name: "コメント: 画面" });
await thread.getByText("未読", { exact: true }).waitFor();
await until("the comment is in the log", async () =>
  (await read(".sagyoba/comments/order.mmd.jsonl")).includes('"on":"web","text":"これは何？"'),
);
assert.equal(await read("order.mmd"), before);
await shoot("asked");
```

- **Receive it as the AI.** Run `$CTL cli <run> wait @dir --timeout 20`. Exit code `0`, and stdout is one JSON line with `"file":"order.mmd"`, `"on":"web"`, and the text.

- **Answer as the AI.** The page shows "既読", then the answer. "解決済みにする" removes the mark from the box.

```js
const file = ".sagyoba/comments/order.mmd.jsonl";
const thread = page.getByRole("region", { name: "コメント: 画面" });
const { id } = JSON.parse((await read(file)).split("\n")[0]);
const answer = (line) => appendFile(path.join(dir, file), `${JSON.stringify(line)}\n`);
await answer({ by: "ai", read: id });
await thread.getByText("既読", { exact: true }).waitFor();
await answer({ by: "ai", reply: id, text: "注文する画面です" });
await thread.getByText("注文する画面です").waitFor();
await shoot("answered");
await thread.getByRole("button", { name: "解決済みにする" }).click();
await until(
  "the mark is gone",
  async () => (await page.getByRole("button", { name: /^画面のコメント/u }).count()) === 0,
);
log(await read(file));
```

- **Ask on a box, from the C key and from the box itself.** Both start the same form.

```js
const ask = async (text) => {
  await page.getByRole("textbox", { name: "コメントを書く" }).fill(text);
  await page.keyboard.press("Enter");
  await until(`${text} is in the log`, async () =>
    (await read(".sagyoba/comments/order.mmd.jsonl")).includes(text),
  );
  await page.keyboard.press("Escape");
};
await page.keyboard.press("c");
await page.locator('.react-flow__node[data-id="api"]').click();
await ask("Cキーから");
await page.locator('.react-flow__node[data-id="db"]').click();
await page.getByRole("button", { name: "選択した場所にコメントする" }).click();
await ask("箱のボタンから");
await shoot("other-entries");
```

- **Ask on a sentence and on a card.** The log keeps the quoted text, or the first line of the card.

```js
await page.locator('.diagram-list-item[data-file="memo.md"]').click();
await page.getByRole("textbox", { name: "Markdown" }).getByText("一つ目").selectText();
await page.getByRole("button", { name: "選んだ文にコメントする" }).click({ delay: 200 });
await page.getByRole("textbox", { name: "コメントを書く" }).fill("詳しく");
await page.keyboard.press("Enter");
await until("the quote is in the log", async () =>
  (await read(".sagyoba/comments/memo.md.jsonl")).includes("一つ目"),
);
await shoot("quote");
await page.locator('.diagram-list-item[data-file="board.md"]').click();
await page.getByRole("button", { name: "「検索」にコメントする" }).click();
await page.getByRole("textbox", { name: "コメントを書く" }).fill("お願い");
await page.keyboard.press("Enter");
await until("the card is in the log", async () =>
  (await read(".sagyoba/comments/board.md.jsonl")).includes('"on":"検索"'),
);
await shoot("card");
```

## Gotchas

- `wait` returns at once when a comment is already waiting. Otherwise it blocks until `--timeout`. Ask first, or run it in the background.
- After `wait` hands over a comment, the page says "AI が対応中です". The comment stays "未読" until the AI adds a `read` line.
- Append whole lines to the log and never rewrite it.
- A comment line with `"by":"user"` that you write into the log yourself is held back until the person confirms it on the page. Ask on the page instead.
- The button next to a selected box says "コメント", but its accessible name is `選択した場所にコメントする`. On a note it is `選んだ文にコメントする`.
