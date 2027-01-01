/** 図に付けるコメントの確認。画面と AI が、同じファイルで話せる。 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { appendFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Locator, Page } from "playwright";
import { openNewFile } from "./file-sync-e2e-open.ts";
import { chooseFileAction, until } from "./file-sync-e2e-until.ts";

const text = "flowchart LR\n  ask[質問] --> answer[答え]\n";

export async function checkComments(page: Page, directory: string) {
  const file = path.join(directory, "talk.mmd");
  const log = path.join(directory, ".sagyoba/comments/talk.mmd.jsonl");
  const readLog = () => (existsSync(log) ? readFile(log, "utf8") : Promise.resolve(""));
  const box = page.locator('.react-flow__node[data-id="ask"]');
  const thread = page.getByRole("region", { name: "コメント: 質問" });
  await writeFile(file, text);
  await openNewFile(page, "talk.mmd");
  await until("コメントを付ける図が開く", async () => (await box.count()) === 1);
  await page.reload();
  const start = page.getByRole("button", { name: "コメント", exact: true });
  await until("読み直した後も、コメントを付けられる", async () => (await start.count()) === 1);

  await start.click();
  await box.click();
  await page.getByRole("textbox", { name: "コメントを書く" }).waitFor();
  await page.keyboard.type("これは何？");
  await page.keyboard.press("Enter");
  await until("コメントがファイルに書かれる", async () => {
    return (await readLog()).includes('"on":"ask","text":"これは何？"');
  });
  assert.equal(await readFile(file, "utf8"), text, "図のファイルには書かない");
  const id = /"id":"(?<id>[^"]+)"/u.exec(await readLog())?.groups?.id ?? "";
  await until("開いている会話が state.json で読める", async () => {
    const state = await readFile(path.join(directory, ".sagyoba/state.json"), "utf8");
    return state.includes(`"open": "${id}"`);
  });

  await thread.getByText("未読", { exact: true }).waitFor();
  await appendFile(log, `{"by":"ai","read":"${id}"}\n`);
  await thread.getByText("既読", { exact: true }).waitFor();
  await thread.getByRole("button", { name: "「これは何？」にリアクションを付ける" }).click();
  await page.getByRole("button", { name: "👍" }).click();
  await until("リアクションがファイルに書かれる", async () => {
    return (await readLog()).includes(`"emoji":"👍","react":"${id}"`);
  });

  // AI は最後の改行を書き忘れることがある。
  await appendFile(log, `{"by":"ai","reply":"${id}","text":"質問の箱です"}`);
  await until("AI の返事が会話に出る", async () => {
    return (await thread.innerText()).includes("質問の箱です");
  });
  await thread.getByRole("textbox", { name: "返信する" }).fill("ありがとう");
  await page.keyboard.press("Enter");
  await until("返信も1行ずつ残る", async () => {
    const lines = (await readLog()).trimEnd().split("\n");
    return lines.length === 5 && lines.every((line) => JSON.parse(line) !== undefined);
  });
  await checkDeletion(thread, readLog);
  await appendFile(log, '{"by":"ai","on":{"from":"ask","to":"answer"},"text":"線への質問"}\n');
  const pin = page.getByRole("button", { name: /^質問 → 答えのコメント/u });
  await until("AI から始めた会話の印が出る", async () => (await pin.count()) === 1);
  await thread.getByRole("button", { name: "解決済みにする" }).click();
  await until("解決すると印が消える", async () => {
    return (await page.getByRole("button", { name: /^質問のコメント/u }).count()) === 0;
  });

  await checkDeletedComments(page, { file, log, readLog });
}

/** 返信と会話を消して、それぞれ元に戻す。前の行は書き換えない。 */
async function checkDeletion(thread: Locator, readLog: () => Promise<string>) {
  const before = await readLog();
  const reply = thread.getByText("ありがとう", { exact: true });
  const restore = thread.getByRole("button", { name: "元に戻す" });
  await thread.getByRole("button", { name: "返信「ありがとう」を削除" }).click();
  await until("返信を1件だけ消せる", async () => {
    return (await reply.count()) === 0 && (await thread.innerText()).includes("質問の箱です");
  });
  await restore.click();
  await until("消した返信が戻る", async () => (await reply.count()) === 1);
  await thread.getByRole("button", { name: "会話の操作" }).click();
  await thread.page().getByRole("menuitem", { name: "会話を削除" }).click();
  await until("会話を消せる", async () => {
    return (await thread.innerText()).includes("会話を削除しました。");
  });
  await restore.click();
  await until("消した会話が戻る", async () => (await reply.count()) === 1);
  assert.ok((await readLog()).startsWith(before), "前の行は書き換えない");
}

/** 図を消すとコメントも片付き、元に戻すとコメントも戻る。 */
async function checkDeletedComments(
  page: Page,
  {
    file,
    log,
    readLog,
  }: { readonly file: string; readonly log: string; readonly readLog: () => Promise<string> },
) {
  const before = await readLog();
  const row = page.locator(".diagram-list-row", { has: page.locator('[data-file="talk.mmd"]') });
  await chooseFileAction(row, "削除");
  await until("図を消すと、コメントもなくなる", () => !existsSync(file) && !existsSync(log));
  await page
    .locator(".file-sync-notice", { hasText: "を削除しました" })
    .getByRole("button", { name: "元に戻す" })
    .click();
  await until("元に戻すと、コメントも戻る", async () => (await readLog()) === before);
}
