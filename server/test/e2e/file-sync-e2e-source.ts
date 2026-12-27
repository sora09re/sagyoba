/** 元のファイルの中身を見て、直す確認。どの種類のファイルでも同じように使える。 */
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { openNewFile } from "./file-sync-e2e-open.ts";
import { until } from "./file-sync-e2e-until.ts";

const samples = {
  "source-board.md": "# 看板\n\n<!-- sagyoba-mode: kanban -->\n\n## 未着手\n\n- [ ] 一枚目\n",
  "source-chat.md": "# 相談\n\n<!-- sagyoba-mode: chat -->\n",
  "source-class.mmd": "classDiagram\n  %% 元のコメント\n  class Order\n",
  "source-crlf.md": "# 改行\r\n\r\n元の文\r\n",
  "source-diff.diff":
    "# title: 元の差分\ndiff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n@@ -1 +1 @@\n-old\n+new\n",
  "source-er.mmd": "erDiagram\n  %% 元のコメント\n  USER {\n    string id PK\n  }\n",
  "source-flow.mmd": "flowchart LR\n  %% 元のコメント\n  a[はじめ] --> b[おわり]\n",
  "source-page.html":
    "<!doctype html>\n<html><head><title>元のページ</title></head><body><p>元の文</p></body></html>\n",
  "source-sequence.mmd": "sequenceDiagram\n  %% 元のコメント\n  A->>B: 送る\n",
  "source-state.mmd": "stateDiagram-v2\n  %% 元のコメント\n  [*] --> Idle\n",
  "source-table.tsv": "作業\t状態\n在庫を確かめる\t作業中\n",
} as const;

const editorOf = (page: Page) => page.getByRole("textbox", { name: "元のファイルの中身" });
const saveOf = (page: Page) => page.locator(".source-view").getByRole("button", { name: "保存" });
const alertOf = (page: Page) => page.locator(".source-view").getByRole("alert");
const readLines = async (page: Page) =>
  (await editorOf(page).locator(".cm-line").allInnerTexts()).map((line) =>
    line.replace(/\n$/u, ""),
  );

export async function checkSource(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
) {
  for (const [name, text] of Object.entries(samples)) {
    // 画面は1つなので、順に確かめる。
    // oxlint-disable-next-line no-await-in-loop
    await checkOne(page, directory, { name, text });
  }
  await checkDiagramSource(page, directory, shoot);
}

/** 書いてあるままに見えて、書き足した行だけが増える。 */
async function checkOne(
  page: Page,
  directory: string,
  { name, text }: { readonly name: string; readonly text: string },
) {
  const file = path.join(directory, name);
  await writeFile(file, text);
  await openNewFile(page, name);
  await page.getByRole("button", { name: "元のファイルを見る" }).click();
  await until(`${name} の元の中身が見える`, async () => {
    return (await readLines(page)).join("\n") === text.replaceAll("\r\n", "\n");
  });
  assert.equal(await readFile(file, "utf8"), text, "見ただけでは書き換えない");

  const added = name.endsWith(".mmd") ? "%% 足した行" : "<!-- 足した行 -->";
  await editorOf(page).press("ControlOrMeta+End");
  await editorOf(page).pressSequentially(added);
  assert.equal(await readFile(file, "utf8"), text, "保存を押すまで書かない");
  await editorOf(page).press("ControlOrMeta+s");
  await until(`${name} に、直したところだけが書かれる`, async () => {
    return (await readFile(file, "utf8")) === text + added;
  });
  await until("保存すると、保存のボタンは押せなくなる", () => saveOf(page).isDisabled());
  await page.getByRole("button", { name: "ふつうの表示に戻す" }).click();
  await until("ふつうの表示に戻る", async () => (await editorOf(page).count()) === 0);
}

/** 図に反映され、読めない中身や、ほかで変わったファイルには書かない。 */
async function checkDiagramSource(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
) {
  const file = path.join(directory, "source-flow.mmd");
  const read = () => readFile(file, "utf8");
  await page.locator('.diagram-list-item[data-file="source-flow.mmd"]').click();
  await page.getByRole("button", { name: "元のファイルを見る" }).click();
  const before = await read();
  await editorOf(page).fill("flowchart LR\n  a[壊れた");
  await saveOf(page).click();
  await until("読めない中身は、理由を出して保存しない", async () => {
    return (await alertOf(page).innerText()).includes("保存していません");
  });
  await shoot(page, "source-invalid");
  const size = page.viewportSize();
  assert.ok(size);
  await page.setViewportSize({ height: 800, width: 390 });
  await until("狭い画面でも、保存を押せる", () => saveOf(page).isVisible());
  await shoot(page, "source-phone");
  await page.setViewportSize(size);
  assert.equal(await read(), before);

  await page.locator('.diagram-list-item[data-file="source-page.html"]').click();
  await until("別のファイルは、ふつうの表示で開く", async () => {
    return (await editorOf(page).count()) === 0;
  });
  await page.locator('.diagram-list-item[data-file="source-flow.mmd"]').click();
  await page.getByRole("button", { name: "元のファイルを見る" }).click();
  await until("書きかけは、別のファイルを見て戻っても残る", async () => {
    return (await readLines(page)).join("\n").includes("壊れた");
  });

  const theirs = `${before}\n  b --> c[AIの箱]\n`;
  await writeFile(file, theirs);
  await until("直しているあいだにファイルが変わると知らせる", async () => {
    return (await alertOf(page).innerText()).includes("ファイルが変わりました");
  });
  assert.equal(await saveOf(page).isDisabled(), true);
  await shoot(page, "source-changed");
  await page.getByRole("button", { name: "今のファイルを使う" }).click();
  await until("今のファイルの中身に替わる", async () => {
    return (await readLines(page)).join("\n") === theirs;
  });

  const mine = theirs.replace("はじめ", "書き直した箱");
  await editorOf(page).fill(mine);
  await saveOf(page).click();
  await until("直した中身が書かれる", async () => (await read()) === mine);
  await page.getByRole("button", { name: "ふつうの表示に戻す" }).click();
  await page.locator('.react-flow__node[data-id="a"]', { hasText: "書き直した箱" }).waitFor();
  await shoot(page, "source-back");
  await page.getByRole("button", { exact: true, name: "元に戻す" }).last().click();
  await until("保存した後も、元に戻せる", async () => (await read()).includes("はじめ"));
}
