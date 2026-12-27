import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Locator } from "playwright";
import { setTimeout as sleep } from "node:timers/promises";

/** 成り立つまで待つ。10秒で成り立たなければ失敗にする。 */
export async function until(label: string, check: () => Promise<boolean> | boolean): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    // oxlint-disable-next-line no-await-in-loop
    if (await check()) {
      process.stdout.write(`ok: ${label}\n`);
      return;
    }
    // oxlint-disable-next-line no-await-in-loop
    await sleep(25);
  }
  throw new Error(`時間切れ: ${label}`);
}

export { setTimeout as sleep } from "node:timers/promises";

type FileAction = "フォルダの外へ出す" | "削除" | "右に並べて開く" | "複製";

/** 一覧の行の「…」から、ファイルの操作を選ぶ。 */
export async function chooseFileAction(row: Locator, action: FileAction) {
  await row.hover();
  await row.getByRole("button", { name: /の操作$/u }).click();
  await row.page().getByRole("menuitem", { exact: true, name: action }).click();
}

/** 確かめるための、一時フォルダを作る。 */
export function makeFolder(prefix: string): Promise<string> {
  return mkdtemp(path.join(os.tmpdir(), prefix));
}
