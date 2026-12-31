/** 図やノートを左右に並べて開く確認。 */
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { checkUnconfirmed } from "./file-sync-e2e-unconfirmed.ts";
import { checkNotifications } from "./file-sync-e2e-notifications.ts";
import { checkFolders } from "./file-sync-e2e-folders.ts";
import { checkReferences } from "./file-sync-e2e-references.ts";
import { checkSearch } from "./file-sync-e2e-search.ts";
import { openNewFile, readOpenFile } from "./file-sync-e2e-open.ts";
import { chooseFileAction, forEachInOrder, until } from "./file-sync-e2e-until.ts";

/** 左右のどちらも書けて、それぞれのファイルに保存される。コメントも、触った側に付く。 */
export async function checkSplit(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
) {
  await checkReferences(page, directory, shoot);
  await checkFolders(page, directory, shoot);
  await checkSearch(page, directory, shoot);
  const files = { left: path.join(directory, "left.md"), right: path.join(directory, "right.md") };
  await writeFile(files.left, "# 左のノート\n");
  await openNewFile(page, "left.md");
  await writeFile(files.right, "# 右のノート\n\n右の文\n");
  const row = page.locator(".diagram-list-row", { has: page.locator('[data-file="right.md"]') });
  await chooseFileAction(row, "右に並べて開く");

  const panes = page.locator(".canvas-pane");
  const inputOf = (index: number) => panes.nth(index).getByRole("textbox", { name: "Markdown" });
  await until("左右に並ぶ", async () => {
    return (await panes.count()) === 2 && (await inputOf(1).innerText()).includes("右の文");
  });
  assert.equal(await readOpenFile(page), "left.md", "左は変わらない");

  await forEachInOrder([...(["left", "right"] as const).entries()], async ([index, side]) => {
    // 片方ずつ書いて、混ざらないことを確かめる。
    await inputOf(index).press("ControlOrMeta+End");
    await inputOf(index).pressSequentially(`${side} を書いた`);
    await until(`${side} に書いた文が、そのファイルに書かれる`, async () =>
      (await readFile(files[side], "utf8")).endsWith(`${side} を書いた`),
    );
  });
  assert.ok(!(await readFile(files.left, "utf8")).includes("right"), "左のファイルに混ざらない");
  await until("最後に触った右が state.json で読める", async () =>
    (await readFile(path.join(directory, ".sagyoba/state.json"), "utf8")).includes(
      '"file": "right.md"',
    ),
  );

  await writeFile(files.right, `AI が足した行\n${await readFile(files.right, "utf8")}`);
  await until("右のファイルの変更が出る", async () =>
    (await inputOf(1).innerText()).startsWith("AI が足した行"),
  );
  await panes.nth(1).getByRole("button", { exact: true, name: "元に戻す" }).click();
  await until("右の変更だけを元に戻せる", async () =>
    (await readFile(files.right, "utf8")).startsWith("# 右のノート"),
  );

  await page.keyboard.press("c");
  await until(
    "C キーのコメントは、最後に触った側だけに出る",
    async () => (await panes.nth(1).locator(".comment-card").count()) === 1,
  );
  assert.equal(await panes.nth(0).locator(".comment-card").count(), 0);
  await shoot(page, "split");
  await page.keyboard.press("Escape");

  await page.reload();
  await until("読み直しても並んだまま", async () => (await panes.count()) === 2);
  await page.locator('.diagram-list-item[data-file="right.md"]').click();
  await until("右のノートを左で開くと、入れ替わる", async () => {
    return (
      (await inputOf(0).innerText()).includes("右の文") &&
      (await inputOf(1).innerText()).includes("左のノート")
    );
  });
  await panes
    .nth(1)
    .getByRole("button", { name: /を閉じる$/u })
    .click();
  await until("右を閉じられる", async () => (await panes.count()) === 1);
  await checkSplitDiagrams(page, directory, shoot);
  await checkNotifications(page, directory, shoot);
  await checkUnconfirmed(page, directory, shoot);
}

const read = (file: string) => readFile(file, "utf8");

/** 同じ ID の箱がある2つの図でも、編集の吹き出しとキーは、触ったほうだけに効く。 */
async function checkSplitDiagrams(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
) {
  const left = path.join(directory, "pair-left.mmd");
  const right = path.join(directory, "pair-right.mmd");
  await writeFile(left, "flowchart LR\n  a[左の箱] --> b[左の先]\n");
  await openNewFile(page, "pair-left.mmd");
  await writeFile(right, "flowchart LR\n  a[右の箱] --x b[右の先]\n");
  const row = page.locator(".diagram-list-row", {
    has: page.locator('[data-file="pair-right.mmd"]'),
  });
  await chooseFileAction(row, "右に並べて開く");
  const nodeIn = (pane: "main" | "side", id: string) =>
    page.locator(`[data-pane="${pane}"] .react-flow__node[data-id="${id}"]`);
  await until("2つの図が並ぶ", async () => {
    return (await nodeIn("main", "a").count()) === 1 && (await nodeIn("side", "a").count()) === 1;
  });
  const markers = await page
    .locator(".canvas-pane marker")
    .evaluateAll((all) => all.map(({ id }) => id).filter((id) => id.startsWith("flow-edge-")));
  assert.equal(new Set(markers).size, markers.length, "線の印の ID が左右で重ならない");
  const leftBefore = await read(left);

  await nodeIn("main", "a").click();
  await nodeIn("side", "a").click();
  const titleIn = (pane: "main" | "side") =>
    page
      .locator(`[data-pane="${pane}"] .element-editor`)
      .getByRole("textbox", { name: "ノードのテキスト" });
  const editIn = (pane: "main" | "side") =>
    page.locator(`[data-pane="${pane}"]`).getByRole("button", { name: "選んだものを編集する" });
  await editIn("side").click();
  await until("右の図の箱の欄が、右の図に出る", async () => {
    return (await titleIn("side").inputValue()) === "右の箱";
  });
  assert.equal(await titleIn("main").count(), 0);
  await until("右の図で選んだ箱が state.json で読める", async () => {
    const state = await read(path.join(directory, ".sagyoba/state.json"));
    return state.includes('"file": "pair-right.mmd"') && state.includes("右の箱");
  });
  await titleIn("side").fill("右だけ変える");
  // 欄に書きかけのまま左の図を押しても、右の図に残る。
  await nodeIn("main", "b").click();
  await until("欄の変更が右のファイルだけに書かれる", async () =>
    (await read(right)).includes("右だけ変える"),
  );
  assert.equal(await read(left), leftBefore);
  await editIn("main").click();
  await until("左の図の箱の欄が、左の図に出る", async () => {
    return (await titleIn("main").inputValue()) === "左の先";
  });
  await shoot(page, "split-diagrams");

  await nodeIn("side", "b").click();
  await page.keyboard.press("Delete");
  await until("Delete キーは、右の図だけで箱を消す", async () => {
    return (await nodeIn("side", "b").count()) === 0 && !(await read(right)).includes("右の先");
  });
  assert.equal(await nodeIn("main", "b").count(), 1);
  assert.equal(await read(left), leftBefore);
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ControlOrMeta+z");
  await until("キーの「元に戻す」も、右の図だけに効く", async () => {
    // 箱の位置の行は足されるので、箱の文で比べる。
    const text = await read(right);
    return text.includes("a[右の箱]") && text.includes("b[右の先]");
  });
  assert.equal(await read(left), leftBefore);

  await page
    .locator('[data-pane="side"]')
    .getByRole("button", { name: /を閉じる$/u })
    .click();
  await until("右を閉じる", async () => (await page.locator(".canvas-pane").count()) === 1);
  assert.deepEqual(
    await page.locator(".file-sync-notice", { hasText: "ができました" }).allInnerTexts(),
    [],
    "右で開いたファイルを、新しいファイルとしてまた知らせない",
  );
}
