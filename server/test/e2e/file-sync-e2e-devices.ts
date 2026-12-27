/** ほかの端末で消したファイルが、こちらの端末にも残らないことの確認。 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import type { Browser, Page } from "playwright";
import { chooseFileAction, sleep, until } from "./file-sync-e2e-until.ts";

type DeviceCheck = {
  readonly browser: Browser;
  /** 開いている図のファイル（order.mmd）。 */
  readonly file: string;
  readonly shoot: (page: Page, name: string) => Promise<unknown>;
  readonly url: string;
};

/** ファイルの変更の知らせにも「元に戻す」があるので、消した知らせを文で見分ける。 */
export async function restoreDeleted(page: Page) {
  await page
    .locator(".file-sync-notice", { hasText: "を削除しました" })
    .getByRole("button", { name: "元に戻す" })
    .click();
}

const itemOf = (page: Page) => page.locator('.diagram-list-item[data-file="order.mmd"]');

async function deleteFile(page: Page, file: string) {
  const row = page.locator(".diagram-list-row", { has: page.locator('[data-file="order.mmd"]') });
  await chooseFileAction(row, "削除");
  await until("ファイルがなくなる", () => !existsSync(file));
}

async function checkGone(page: Page) {
  await until("ほかの端末の一覧からも消える", async () => (await itemOf(page).count()) === 0);
  assert.deepEqual(await page.getByRole("alert").allTextContents(), []);
}

/** 開いたままの端末からも、閉じていた端末からも、確かめずに消える。 */
export async function checkDeleteOnOtherDevice(
  page: Page,
  { browser, file, shoot, url }: DeviceCheck,
) {
  const before = await readFile(file, "utf8");
  const device = await browser.newContext({ locale: "ja-JP" });
  const opened = await device.newPage();
  await opened.goto(url);
  await itemOf(opened).click();
  await until(
    "ほかの端末でも開く",
    async () => (await opened.locator('.react-flow__node[data-id="extra"]').count()) === 1,
  );
  await deleteFile(page, file);
  await checkGone(opened);
  await shoot(opened, "3-deleted-elsewhere");
  await restoreDeleted(page);
  await until("元に戻すと、ほかの端末にも戻る", async () => (await itemOf(opened).count()) === 1);
  await opened.close();

  await deleteFile(page, file);
  const reopened = await device.newPage();
  await reopened.goto(url);
  await reopened.getByRole("button", { exact: true, name: "新規作成" }).waitFor();
  await checkGone(reopened);
  await sleep(500);
  await checkGone(reopened);
  assert.equal(existsSync(file), false, "ほかの端末が、ファイルを作り直さない");
  await device.close();
  await restoreDeleted(page);
  await until("元に戻すと、ファイルも戻る", () => existsSync(file));
  assert.equal(await readFile(file, "utf8"), before);
}
