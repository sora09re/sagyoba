# Notes

A note is a `.md` file that a person writes in its rendered form. What they type is saved as is, and text that an AI adds meanwhile appears without moving the caret.

## Sub-features

- `note-open` shows the note without rewriting the file.
- `note-write` saves the typed text exactly.
- `note-together` keeps both sides when the page and the file change in turn.
- `note-link` opens another file from a link.

## How to get to it (user POV)

- Choose the note in the list on the left, and type.
- Change the `.md` file with an editor or an AI.
- Press a link such as `[注文の図](order.mmd)`.

## Driving it with control-sagyoba

Preconditions:

- The baseline of the [index](./README.md).

- **Write.** The file is the old text plus what was typed.

```js
const note = page.getByRole("textbox", { name: "Markdown" });
const before = await read("memo.md");
await page.locator('.diagram-list-item[data-file="memo.md"]').click();
await note.getByText("一つ目").waitFor();
assert.equal(await read("memo.md"), before);
await note.focus();
await note.press("ControlOrMeta+End");
await note.pressSequentially("- 二つ目");
await until("the typed text is saved", async () => (await read("memo.md")) === `${before}- 二つ目`);
await shoot("written");
```

- **Write together.** A line added at the top of the file appears, and the next key still goes to the end.

```js
const note = page.getByRole("textbox", { name: "Markdown" });
await writeFile(path.join(dir, "memo.md"), `AI が足した行\n${await read("memo.md")}`);
await note.getByText("AI が足した行").waitFor();
await note.pressSequentially("!");
await until("the caret stayed at the end", async () =>
  (await read("memo.md")).endsWith("- 二つ目!"),
);
assert.ok((await read("memo.md")).startsWith("AI が足した行\n# 決めること\n"));
await shoot("together");
```

- **Follow a link.** The diagram opens in the page.

```js
await page
  .getByRole("textbox", { name: "Markdown" })
  .getByRole("link", { name: "注文の図" })
  .click();
await page.locator('.diagram-list-item-selected[data-file="order.mmd"]').waitFor();
await shoot("linked");
```

## Gotchas

- Marks such as `#` and `**` only show on the line with the caret. The text of the page is not the text of the file. Compare with `read("memo.md")`.
- `fill()` replaces the whole note. Use `press` and `pressSequentially`.
- Text being composed with an input method is not saved until it is confirmed. See `checkComposition` in `server/test/e2e/file-sync-e2e-markdown.ts` for how to drive that.
