/** ファイルをフォルダに分け、動かしてもコメントとリンクが切れないことの確認。 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Locator, Page } from "playwright";
import { openNewFile, readOpenFile } from "./file-sync-e2e-open.ts";
import { chooseFileAction, forEachInOrder, until } from "./file-sync-e2e-until.ts";

export async function checkFolders(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
) {
  const at = (...names: readonly string[]) => path.join(directory, ...names);
  const row = (name: string) =>
    page.locator(".diagram-list-row", { has: page.locator(`[data-file="${name}"]`) });
  const folder = (name: string) => page.locator(`.folder-section[data-folder="${name}"]`);

  await writeFile(at("計画.md"), "# 計画\n\n本文\n");
  await openNewFile(page, "計画.md");
  await writeFile(at("目次.md"), "# 目次\n\n[計画へ](計画.md)\n");
  await row("目次.md").waitFor();
  await writeFile(
    at(".sagyoba/comments/計画.md.jsonl"),
    '{"by":"ai","id":"c-plan","name":"Aoi","text":"移しても残るコメント"}\n',
  );

  await page.getByRole("button", { name: "新しいフォルダ" }).click();
  await page.getByRole("textbox", { name: "フォルダの名前" }).fill("仕事");
  await page.keyboard.press("Enter");
  await folder("仕事").waitFor();
  assert.ok(existsSync(at("仕事")), "本物のフォルダができる");

  await row("計画.md").dragTo(folder("仕事"));
  await until("ドラッグでフォルダへ移る", () => existsSync(at("仕事/計画.md")));
  assert.ok(!existsSync(at("計画.md")));
  await folder("仕事").locator('[data-file="計画.md"]').waitFor();
  assert.deepEqual(await page.getByRole("alert").allTextContents(), [], "なくなったと知らせない");
  await until("AI に、ファイルの場所を知らせる", async () =>
    (await readFile(at(".sagyoba/state.json"), "utf8")).includes('"path": "仕事/計画.md"'),
  );
  await shoot(page, "folders");

  await row("目次.md").locator(".diagram-list-item").click();
  await page.locator(".note-link").click();
  await until("移した後も、リンクで開ける", async () => (await readOpenFile(page)) === "計画.md");
  await page
    .getByRole("button", { name: /コメントの一覧/u })
    .first()
    .click();
  await page.getByText("移しても残るコメント").first().waitFor();
  await page.keyboard.press("Escape");

  await mkdir(at("保管"));
  await rename(at("仕事"), at("保管/仕事"));
  await folder("保管/仕事").locator('[data-file="計画.md"]').waitFor();
  assert.deepEqual(await page.getByRole("alert").allTextContents(), [], "AI が動かしても追いつく");

  await folder("保管/仕事").locator(".folder-row").dragTo(row("目次.md"));
  await until("フォルダもドラッグで外へ出せる", () => existsSync(at("仕事/計画.md")));

  await checkCopyInFolder(page, at("仕事"), row);
  await row("計画.md").hover();
  await shoot(page, "duplicate");

  await chooseFileAction(row("計画.md"), "削除");
  await until("フォルダの中のファイルを消せる", () => !existsSync(at("仕事/計画.md")));
  await page
    .locator(".file-sync-notice", { hasText: "を削除しました" })
    .getByRole("button", { name: "元に戻す" })
    .click();
  await until("元に戻すと、元のフォルダに戻る", () => existsSync(at("仕事/計画.md")));

  await chooseFileAction(row("計画.md"), "フォルダの外へ出す");
  await until("メニューでも外へ出せる", () => existsSync(at("計画.md")));
  await forEachInOrder(["仕事", "保管"], async (name) => {
    // 1つずつ消えるのを待つ。
    await page.getByRole("button", { name: `フォルダ「${name}」の操作` }).click();
    await page.getByRole("menuitem", { name: "削除", exact: true }).click();
    await until("空のフォルダを消せる", () => !existsSync(at(name)));
  });
}

/** 複製は同じフォルダにでき、図の色やコメントの行も残る。確かめたら、フォルダを元に戻す。 */
async function checkCopyInFolder(page: Page, folder: string, row: (name: string) => Locator) {
  const source = "flowchart LR\n  %% 覚え書き\n  a[受付] --> b[発送]\n  style a fill:#fde68a\n";
  await writeFile(path.join(folder, "色の図.mmd"), source);
  await chooseFileAction(row("色の図.mmd"), "複製");
  const copy = path.join(folder, "色の図のコピー.mmd");
  await until("同じフォルダに複製ができる", () => existsSync(copy));
  const text = await readFile(copy, "utf8");
  assert.ok(text.includes("%% 覚え書き") && text.includes("style a fill:#fde68a"), text);
  await until("複製が開く", async () => (await readOpenFile(page)) === "色の図のコピー.mmd");
  assert.equal(await readFile(path.join(folder, "色の図.mmd"), "utf8"), source, "元は変わらない");
  await forEachInOrder(["色の図のコピー.mmd", "色の図.mmd"], async (name) => {
    // 1つずつ消えるのを待つ。
    await chooseFileAction(row(name), "削除");
    await until("複製も消せる", () => !existsSync(path.join(folder, name)));
  });
}
