/** 新しく作った図と、フローチャート以外の図の、ファイル同期の確認。 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { Page } from "playwright";
import { checkComments } from "./file-sync-e2e-comments.ts";
import { checkHtml } from "./file-sync-e2e-html.ts";
import { checkMarkdown } from "./file-sync-e2e-markdown.ts";
import { openNewFile, readOpenFile } from "./file-sync-e2e-open.ts";
import { checkSplit } from "./file-sync-e2e-split.ts";
import { sleep, until } from "./file-sync-e2e-until.ts";

type Shoot = (page: Page, name: string) => Promise<void>;

async function importText(page: Page, title: string, text: string) {
  await page.getByRole("button", { name: "Mermaid からインポート" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("タイトル").fill(title);
  await dialog.getByLabel("Mermaid コード").fill(text);
  await dialog.getByRole("button", { name: "インポート", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
}

/** 作った図は、はじめからファイルになる。 */
export async function checkNewDiagrams(page: Page, directory: string) {
  const countFiles = async () =>
    (await readdir(directory)).filter((name) => name.endsWith(".mmd")).length;
  const before = await countFiles();
  await page.getByRole("button", { exact: true, name: "新規作成" }).click();
  await page.getByRole("radio", { exact: true, name: "フローチャート" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /作成/u }).last().click();
  await until("作った図が、すぐファイルになる", async () => (await countFiles()) === before + 1);
  await page.getByRole("dialog").waitFor({ state: "hidden" });

  const text = "sequenceDiagram\n  %% 説明\n  actor A as 利用者\n  A->>B: 注文: 1件";
  await importText(page, "取り込み", text);
  await until("インポートした図が、元のテキストのままファイルになる", async () => {
    const file = path.join(directory, "取り込み.mmd");
    return existsSync(file) && (await readFile(file, "utf8")).trimEnd() === text;
  });
  assert.equal(await readOpenFile(page), "取り込み.mmd");

  await writeFile(path.join(directory, "broken.mmd"), "sequenceDiagram\n  box 青\n  A->>B: x\n");
  const unreadable = page.getByRole("region", { name: "読めないファイル" });
  await until("読めないファイルが一覧に出る", async () => {
    return (
      (await unreadable.count()) === 1 && (await unreadable.innerText()).includes("broken.mmd")
    );
  });
  await writeFile(path.join(directory, "broken.mmd"), "sequenceDiagram\n  A->>B: 直した\n");
  await until("直すと図として出る", async () => {
    const rows = page.locator('.diagram-list-item[data-file="broken.mmd"]');
    return (await unreadable.count()) === 0 && (await rows.count()) === 1;
  });
}

const diagramTypes = [
  {
    addButton: "クラスを追加",
    addition: "  class Added\n",
    changed: '[data-class-id="Added"]',
    selected: { click: '[data-class-id="注文"]', id: "注文" },
    text: 'classDiagram\n  %% 説明\n  class 注文 {\n    +id: string\n  }\n  class Item~T~\n  注文 --> Item : 明細\n  note for 注文 "数量は1以上"\n  namespace 在庫 {\n    class 棚\n  }\n  style Item fill:#fde68a\n',
    type: "class",
  },
  {
    addButton: "状態を追加",
    addition: "  待ち --> 追加\n",
    changed: '[data-state-id="追加"]',
    selected: { click: '[data-state-id="待ち"]', id: "待ち" },
    text: "stateDiagram-v2\n  %% 説明\n  [*] --> 待ち\n  待ち --> 完了 : 送る\n  完了 --> [*]\n",
    type: "state",
  },
  {
    addButton: "エンティティを追加",
    addition: "  USER ||--o{ ADDED : has\n",
    changed: '[data-er-entity-id^="entity-ADDED"]',
    selected: { click: '[data-er-entity-id^="entity-ORDER"]', id: "ORDER" },
    text: "erDiagram\n  %% 説明\n  USER ||--o{ ORDER : places\n  USER {\n    string id PK\n  }\n",
    type: "er",
  },
  {
    addButton: "子のトピックを追加",
    addition: "    追加\n",
    changed: '[data-mindmap-topic-id]:has-text("追加")',
    selected: { click: '[data-mindmap-topic-id]:has-text("準備")', id: "準備" },
    text: "mindmap\n  %% 説明\n  root((旅行))\n    準備\n    観光\n",
    type: "mindmap",
  },
  {
    addButton: "参加者を右端に追加",
    addition: "  B->>C: 追加\n",
    changed: '[data-participant-id="C"]',
    selected: undefined,
    text: "sequenceDiagram\n  %% 説明\n  participant A as 利用者\n  A->>+B: 注文\n  alt あり\n    B-->>A: 完了\n  end\n  deactivate B\n",
    type: "sequence",
  },
] as const;

/** どの種類の図もノートも、ファイルから画面へ、画面からファイルへ伝わる。 */
export async function checkDiagramTypes(page: Page, directory: string, shoot: Shoot) {
  for (const diagram of diagramTypes) {
    // 1つの画面で順に確かめる。
    // oxlint-disable-next-line no-await-in-loop
    await checkDiagramType(page, directory, diagram);
    // oxlint-disable-next-line no-await-in-loop
    await shoot(page, `4-${diagram.type}`);
  }
  await checkMarkdown(page, directory);
  await checkHtml(page, directory);
  await checkComments(page, directory);
  await checkSplit(page, directory, shoot);
}

async function checkDiagramType(
  page: Page,
  directory: string,
  { addButton, addition, changed, selected, text, type }: (typeof diagramTypes)[number],
) {
  const name = `type-${type}.mmd`;
  const file = path.join(directory, name);
  const read = () => readFile(file, "utf8");
  await writeFile(file, text);
  await openNewFile(page, name);
  await until(`${type}: 一覧から開ける`, async () => (await readOpenFile(page)) === name);
  await sleep(300);
  assert.equal(await read(), text, "開いただけでは書き換えない");

  await writeFile(file, text + addition);
  await until(`${type}: ファイルに足すと画面に出る`, async () => {
    return (await page.locator(changed).count()) > 0;
  });
  const animation = await page
    .locator(changed)
    .first()
    .evaluate((element) => getComputedStyle(element).animationName);
  assert.match(animation, /file-changed/u, "変わったところが光る");
  await page.locator(".file-sync-notice").getByRole("button", { name: "元に戻す" }).click();
  await until(`${type}: 元に戻すと、ファイルも戻る`, async () => {
    const current = await read();
    return current.startsWith(text.trimEnd()) && !current.includes(addition.trim());
  });

  const undone = await read();
  await page.getByRole("button", { name: addButton, exact: true }).click();
  await until(`${type}: 画面の編集が書かれる`, async () => (await read()) !== undone);
  assert.ok((await read()).includes("%% 説明"), "コメントが残る");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "元に戻す", exact: true }).last().click();
  await until(`${type}: 編集も元に戻せる`, async () => (await read()) === undone);

  if (selected !== undefined) {
    await page.locator(selected.click).first().click();
    await until(`${type}: 選んだものが state.json で読める`, async () => {
      const state = await readFile(path.join(directory, ".sagyoba/state.json"), "utf8");
      return state.includes(`"file": "${name}"`) && state.includes(`"id": "${selected.id}"`);
    });
  }
  await page.reload();
  await until(`${type}: 読み直しても同じ`, async () => (await readOpenFile(page)) === name);
  await sleep(300);
  assert.deepEqual(await page.getByRole("alert").allTextContents(), []);
  assert.equal(await read(), undone);
}
