/** 画面から AI を呼ぶ確認。本物の AI は動かさず、同じ名前のにせのコマンドで確かめる。 */
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, realpath, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Page } from "playwright";
import { checkDelayedComments } from "./file-sync-e2e-delayed-comments.ts";
import { checkSchedules } from "./file-sync-e2e-schedules.ts";
import { chooseFileAction, until } from "./file-sync-e2e-until.ts";

const fakeClaude = `#!/usr/bin/env node
const prompt = require("node:fs").readFileSync(0, "utf8");
const result = prompt.includes("結論から書く") ? "指示を受け取りました。" : "呼ばれて来ました。";
const print = (event) => console.log(JSON.stringify(event));
if (prompt.includes("予定の頼み")) require("node:fs").writeFileSync("予定の結果.md", "# 予定の結果");
const content = [{ type: "tool_use", name: "Read", input: { file_path: "/work/設計.md" } }];
print({ type: "assistant", message: { content } });
setTimeout(() => print({ type: "result", is_error: false, result, session_id: "s-1" }), 2500);
`;

/** サーバーを起動する前に、にせの AI と、試すあいだだけの設定のフォルダを用意する。 */
export async function prepareFakeAi(): Promise<void> {
  const root = await mkdtemp(path.join(os.tmpdir(), "file-sync-e2e-ai-"));
  await mkdir(path.join(root, "bin"));
  await writeFile(path.join(root, "bin/claude"), fakeClaude, { mode: 0o755 });
  process.env.PATH = `${path.join(root, "bin")}${path.delimiter}${process.env.PATH ?? ""}`;
  process.env.SAGYOBA_CONFIG_DIR = path.join(root, "config");
}

export async function checkCalls(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
): Promise<void> {
  await writeFile(path.join(directory, "calls.mmd"), "flowchart LR\n  here[ここ]\n");
  await page.getByRole("button", { name: "開く", exact: true }).click();
  await until("呼ぶための図が開く", () =>
    page.locator('.react-flow__node[data-id="here"]').isVisible(),
  );
  const status = (name: string) => page.getByRole("button", { exact: true, name });
  await status("AI を接続").click();
  const folder = await page.locator(".ai-status-message").first().textContent();
  assert.equal(folder, await realpath(process.cwd()), "はじめは、起動したフォルダで動かす");
  await page.keyboard.press("Escape");
  await status("設定").click();
  await page.getByRole("textbox", { name: "AI が作業するフォルダ" }).fill(directory);
  await status("変更").click();
  await page.getByRole("textbox", { name: "AI への指示" }).fill("結論から書く");
  await status("保存する").click();
  await until("指示が保存される", () => status("保存する").isDisabled());
  await page.getByRole("combobox", { name: "同時に呼べる AI の数" }).selectOption("1");
  await page.keyboard.press("Escape");
  await status("AI を接続").click();
  const chosen = await realpath(directory);
  await until(
    "選んだフォルダが出る",
    async () => (await page.locator(".ai-status-message").first().textContent()) === chosen,
  );
  await status("このフォルダで許可する").click();
  await status("許可する").click();
  await status("Claude を呼ぶ").click();
  await until("呼んだ AI が待つ", () => status("Claude が待っています").isVisible());
  await until("上限に達した理由が出る", () =>
    page.getByText("上限（1）に達しています").isVisible(),
  );
  assert.ok(await status("Claude を呼ぶ").isDisabled(), "上限に達したら、呼べない");
  await shoot(page, "call-limit");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { exact: true, name: "コメント" }).first().click();
  await page.locator('.react-flow__node[data-id="here"]').click();
  await page.getByRole("textbox", { name: "コメントを書く" }).fill("来てください");
  await page.keyboard.press("Enter");
  await until("AI が今していることが出る", () =>
    page
      .locator(".comment-claim + .ai-activity", { hasText: "ファイルを読んでいます: 設計.md" })
      .isVisible(),
  );
  await until("呼んだ AI が返事をする", () =>
    page.getByText("指示を受け取りました。").first().isVisible(),
  );
  const steps = page.locator(".answer-steps").first();
  await steps.getByText("対応の工程（1件）").click();
  await until("返事の後で、AI がしたことを見返せる", () =>
    steps.getByText("ファイルを読んでいます: 設計.md").isVisible(),
  );
  await shoot(page, "answer-steps");
  await steps.getByText("対応の工程（1件）").click();
  await until("工程をたためる", async () => !(await steps.getByRole("list").isVisible()));

  await page.keyboard.press("Escape");
  await checkChat(page, directory, shoot);
  await checkDelayedComments(page, directory, shoot);
  await until("返事の後も、AI が待つ", () => status("Claude が待っています").isVisible());
  await status("Claude が待っています").click();
  await status("Claude を止める").click();
  await until("止めると、いなくなる", () => status("AI を接続").isVisible());
  await page.keyboard.press("Escape");
  // フォルダは許可してあるので、呼んだ AI がいなくても動く。
  await checkSchedules(page, shoot);
}

/** 「新規作成」から会話だけのノートを作り、呼んだ AI と続けて話す。 */
async function checkChat(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
): Promise<void> {
  await page.getByRole("button", { exact: true, name: "新規作成" }).click();
  await page.getByRole("radio", { exact: true, name: "AI との会話" }).click();
  await page.getByRole("textbox", { name: "タイトル" }).fill("相談");
  await page.getByRole("button", { exact: true, name: "作成" }).click();
  const chat = page.getByRole("region", { exact: true, name: "相談" });
  const input = chat.getByRole("textbox", { name: "メッセージを書く" });
  const replies = chat.getByText("指示を受け取りました。");
  await input.fill("はじめの質問");
  await page.keyboard.press("Enter");
  await until("会話だけのノートに返事が付く", async () => (await replies.count()) === 1);
  await input.fill("続きの質問");
  await page.keyboard.press("Enter");
  await until("続けて話せる", async () => (await replies.count()) === 2);
  const lines = await readFile(path.join(directory, ".sagyoba/comments/相談.md.jsonl"), "utf8");
  const started = lines.split("\n").filter((line) => line.includes('"id":"c-'));
  assert.equal(started.length, 1, "同じ会話に書き足す");
  await checkChatRename(page, directory);
  await checkChatCopy(page, directory);
  await checkResume(page, shoot);
  await until("AI が待つ状態に戻る", () =>
    page.getByRole("button", { exact: true, name: "Claude が待っています" }).isVisible(),
  );
}

/** 作業の途中で AI を止めても、ボタンで再開できる。 */
async function checkResume(
  page: Page,
  shoot: (page: Page, name: string) => Promise<unknown>,
): Promise<void> {
  const chat = page.getByRole("region", { exact: true, name: "設計の相談" });
  const replies = chat.getByText("指示を受け取りました。");
  const status = (name: string) => page.getByRole("button", { exact: true, name });
  await until("止める前に、AI が待つ", () => status("Claude が待っています").isVisible());
  await chat.getByRole("textbox", { name: "メッセージを書く" }).fill("止める質問");
  await page.keyboard.press("Enter");
  await until("AI が応え始める", () => status("Claude が対応中です").isVisible());
  await status("Claude が対応中です").click();
  await status("Claude を止める").click();
  // 作業中なので、もう一度確かめられる。
  await status("Claude を止める").click();
  await page.keyboard.press("Escape");
  await until("再開のボタンが出る", () => status("作業を再開").isVisible());
  await shoot(page, "resume-ai");
  await status("作業を再開").click();
  await until("呼び直した AI が、続きを終える", async () => (await replies.count()) === 3);
  assert.equal(await status("作業を再開").count(), 0, "終えたら、ボタンが消える");
}

/** 会話の上に出ている名前をダブルクリックして変える。ファイルの名前と、話したことは変わらない。 */
async function checkChatRename(page: Page, directory: string): Promise<void> {
  const readChat = () => readFile(path.join(directory, "相談.md"), "utf8");
  const title = (name: string) =>
    page.getByRole("heading", { name }).getByRole("button", { exact: true, name });
  const input = page.getByRole("heading").getByRole("textbox", { name: "名前" });
  await title("相談").dblclick();
  await input.fill("やめる名前");
  await page.keyboard.press("Escape");
  await title("相談").dblclick();
  await input.fill("設計の相談");
  await page.keyboard.press("Enter");
  await until("会話の名前がファイルに届く", async () =>
    (await readChat()).startsWith("# 設計の相談\n"),
  );
  assert.match(await readChat(), /sagyoba-mode: chat/u, "名前を変えても会話のまま");
  const chat = page.getByRole("region", { exact: true, name: "設計の相談" });
  assert.equal(await chat.getByText("指示を受け取りました。").count(), 2, "話したことは残る");
}

/** 会話を複製すると、話したことも写り、確かめ直さなくても続きを話せる。元の会話は変わらない。 */
async function checkChatCopy(page: Page, directory: string): Promise<void> {
  const log = path.join(directory, ".sagyoba/comments/相談.md.jsonl");
  const before = await readFile(log, "utf8");
  const row = page.locator(".diagram-list-row", { has: page.locator('[data-file="相談.md"]') });
  await chooseFileAction(row, "複製");
  const chat = page.getByRole("region", { exact: true, name: "設計の相談のコピー" });
  const replies = chat.getByText("指示を受け取りました。");
  await until("話したことも写る", async () => (await replies.count()) === 2);
  await chat.getByRole("textbox", { name: "メッセージを書く" }).fill("枝分かれした質問");
  await page.keyboard.press("Enter");
  await until("複製した会話の続きを話せる", async () => (await replies.count()) === 3);
  assert.equal(await readFile(log, "utf8"), before, "元の会話は変わらない");
  await page.locator('.diagram-list-item[data-file="相談.md"]').click();
  await page.getByRole("region", { exact: true, name: "設計の相談" }).waitFor();
}
