# Call an AI

A person starts Claude, Codex, or Gemini from the page. It waits for comments, answers them, and stops when told to. Someone new meets the same loop in the tutorials of an empty folder.

## Sub-features

- `call-allow` asks once for permission to run an AI in the folder.
- `call-answer` has the called AI answer a comment, with the steps it took.
- `call-stop` ends it.
- `tutorial-start` puts three tutorials into an empty folder.
- `tutorial-reply` hands the answer to the tutorial's question to a waiting AI.

## How to get to it (user POV)

- Press "AI を接続" above the list, allow the folder, then press "Claude を呼ぶ".
- Run `sagyoba` on a folder that has no files yet, and open the first tutorial.

## Driving it with control-sagyoba

Preconditions:

- The baseline of the [index](./README.md) for the first two bullets. The answer comes from the `claude` stub of the run.
- A second run, `$CTL launch <run> --empty`, for the tutorial.

- **Allow and call.** The folder offered is the `project` folder of the run, never the repository. After the call, the button says "Claude が待っています".

```js
const button = (name) => page.getByRole("button", { exact: true, name });
await page.locator('.diagram-list-item[data-file="order.mmd"]').click();
await button("AI を接続").click();
const folder = await page.locator(".ai-status-message").first().textContent();
assert.equal(folder, path.join(dir, "../project"));
await button("このフォルダで許可する").click();
await button("許可する").click();
await button("Claude を呼ぶ").click();
await button("Claude が待っています").waitFor();
await shoot("called");
await page.keyboard.press("Escape");
```

- **Get an answer, then stop.** The answer of the stub arrives in the thread, with one step below it.

```js
const button = (name) => page.getByRole("button", { exact: true, name });
await button("コメント").first().click();
await page.locator('.react-flow__node[data-id="web"]').click();
await page.getByRole("textbox", { name: "コメントを書く" }).fill("来てください");
await page.keyboard.press("Enter");
await page.getByText("にせの AI の返事です。").first().waitFor();
await page.locator(".answer-steps").first().getByText("対応の工程（1件）").click();
await page.getByText("ファイルを読んでいます: 設計.md").first().waitFor();
await shoot("answered");
await button("Claude が待っています").click();
await button("Claude を止める").click();
await button("AI を接続").waitFor();
```

- **Tutorial.** In the `--empty` run, start `$CTL cli <run> wait @dir --timeout 60` in the background first. The page then says "AI が待っています". The reply ends `wait` with exit code `0` and one JSON line with `"thread":"tutorial-question"` and `"text":"直して"`.

```js tutorial
const files = await page
  .locator(".diagram-list-item[data-file]")
  .evaluateAll((items) => items.map((item) => item.dataset.file));
assert.deepEqual(files, [
  "チュートリアル.mmd",
  "チュートリアル-カンバン.md",
  "チュートリアル-まとめ資料.md",
]);
await page.locator('.diagram-list-item[data-file="チュートリアル.mmd"]').click();
await page.getByRole("button", { exact: true, name: "AI が待っています" }).waitFor();
await shoot("waiting");
await page.getByRole("button", { name: /^ない（?.*のコメント/u }).click();
await page.getByRole("textbox", { name: "返信する" }).fill("直して");
await page.keyboard.press("Enter");
await page.getByRole("button", { exact: true, name: "AI が対応中です" }).waitFor();
await shoot("replied");
```

## Gotchas

- Codex and Gemini are stubs that fail. This recipe only covers Claude.
- The stub always answers the same text after 2.5 seconds. It proves the wiring, not the prompt that a real AI gets.
- The tutorials only appear in a folder that has never been used and has no files. They are named in the language of the terminal, which is Japanese here.
- An open dialog hides the canvas. Press Escape before pressing a box.
