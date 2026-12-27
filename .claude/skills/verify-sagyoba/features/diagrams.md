# Diagrams

A flowchart is a `.mmd` file and a canvas at the same time. A person moves and renames boxes on the canvas, an AI edits the text, and neither loses the work of the other.

## Sub-features

- `diagram-open` shows the file without rewriting it.
- `diagram-move` saves a dragged box as `%% layout` lines and keeps every other line.
- `diagram-rename` saves a new label, and keeps comments and styles.
- `diagram-add` adds a box from the toolbar.
- `diagram-receive` shows a change made in the file, and one undo takes it back in both places.
- `diagram-select` writes the selected box to `.sagyoba/state.json`, where an AI looks up "this".

## How to get to it (user POV)

- Choose the diagram in the list on the left.
- Drag a box, or double-click it to rename it.
- Press the "＋" at the bottom right to add a box.
- Change the `.mmd` file with an editor or an AI.

## Driving it with control-sagyoba

Preconditions:

- The baseline of the [index](./README.md).

- **Open and move.** Only `%% layout` lines are added after the original text.

```js
const node = (id) => page.locator(`.react-flow__node[data-id="${id}"]`);
const before = await read("order.mmd");
await page.locator('.diagram-list-item[data-file="order.mmd"]').click();
await node("web").waitFor();
let last = "";
await until("the first fit of the canvas has settled", async () => {
  const now = JSON.stringify(await node("web").boundingBox());
  const isSettled = now === last;
  last = now;
  return isSettled;
});
assert.equal(await read("order.mmd"), before);
await shoot("opened");
const box = await node("web").boundingBox();
const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
await page.mouse.move(x, y);
await page.mouse.down();
await page.mouse.move(x - 60, y + 90, { steps: 8 });
await page.mouse.up();
await until("the place is in the file", async () =>
  (await read("order.mmd")).includes("%% layout web"),
);
const added = (await read("order.mmd")).slice(before.trimEnd().length).trim().split("\n");
assert.ok((await read("order.mmd")).startsWith(before.trimEnd()));
assert.ok(added.every((line) => line.trim().startsWith("%% layout ")));
await shoot("moved");
```

- **Rename and select.** The label changes in the file. The comment and the color stay.

```js
const api = page.locator('.react-flow__node[data-id="api"]');
await api.dblclick();
await page.getByRole("textbox", { name: "ノードのタイトル" }).fill("注文API v2");
await page.keyboard.press("Enter");
await until("the label is in the file", async () =>
  (await read("order.mmd")).includes("注文API v2"),
);
const text = await read("order.mmd");
assert.ok(text.includes("%% 注文の流れ") && text.includes("style web fill:#fde68a"));
await api.click();
await until("an AI can read the selection", async () => {
  const state = await read(".sagyoba/state.json");
  return state.includes('"file": "order.mmd"') && state.includes('"id": "api"');
});
log(text);
await shoot("renamed");
```

- **Receive a change.** A line added to the file shows as a new box. "元に戻す" on the notice restores the file.

```js
const mail = page.locator('.react-flow__node[data-id="mail"]');
const before = await read("order.mmd");
await writeFile(path.join(dir, "order.mmd"), `${before}  api --> mail[メール送信]\n`);
await mail.waitFor();
await shoot("received");
await page.locator(".file-sync-notice").getByRole("button", { name: "元に戻す" }).click();
await until("one undo restores the file", async () => (await read("order.mmd")) === before);
await mail.waitFor({ state: "detached" });
```

- **Add a box.** The toolbar button adds one box and saves it.

```js
const nodes = page.locator(".react-flow__node[data-id]");
const [count, before] = [await nodes.count(), await read("order.mmd")];
await page.getByRole("button", { exact: true, name: "ノードを追加" }).click();
await until("one more box", async () => (await nodes.count()) === count + 1);
await until("the box is in the file", async () => (await read("order.mmd")) !== before);
log(await read("order.mmd"));
await shoot("added");
```

## Gotchas

- The canvas moves for a moment after a file opens, to fit the diagram. Read the place of a box only once it has settled, or the drag misses.
- The first edit other than a move rewrites the diagram in the style of Sagyoba (`web@{ shape: rect, … }`) and collects comments and styles below. That is intended. Compare meaning, not the whole text.
- A half-written file does not clear the canvas. The old diagram stays and an alert appears.
- Do not write the file while an edit on the page is still being saved. That is a conflict, and the page asks which one to use.
