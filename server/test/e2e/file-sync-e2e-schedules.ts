/** 決まった時刻に AI へ頼む予定の確認。にせの AI（file-sync-e2e-calls.ts）で、作ってから結果を見るまでを確かめる。 */
import type { Page } from "playwright";
import { readOpenFile } from "./file-sync-e2e-open.ts";
import { until } from "./file-sync-e2e-until.ts";

/** フォルダは、もう許可してあること。 */
export async function checkSchedules(
  page: Page,
  shoot: (page: Page, name: string) => Promise<unknown>,
): Promise<void> {
  const button = (name: RegExp | string) => page.getByRole("button", { exact: true, name });
  await button("AI のスケジュール実行").click();
  await button("予定を作成").click();
  await button("朝のカンバン").click();
  await page.getByRole("textbox", { name: "依頼内容" }).fill("予定の頼み");
  await shoot(page, "schedule-form");
  await page.getByText("1回だけ", { exact: true }).click();
  await shoot(page, "schedule-once");
  await page.getByText("くり返す", { exact: true }).click();
  await shoot(page, "schedule-interval");
  await page.getByText("1日に1回", { exact: true }).click();
  await button("保存する").click();
  await page.getByText("09:00", { exact: true }).waitFor();
  await page.getByText(/^次回 /u).waitFor();

  await button("「朝のカンバン」を今すぐ実行").click();
  await button("「朝のカンバン」の実行を止める").waitFor();
  await button("閉じる").click();
  await until("閉じているあいだに終わると、ベルに出る", () =>
    button(/^通知（未読\d+件）$/u).isVisible(),
  );
  await button(/^通知（未読\d+件）$/u).click();
  await page.getByRole("button", { name: /朝のカンバン.*完了/u }).click();
  await page.getByText("AI の報告を読む").click();
  await page.getByText("呼ばれて来ました。").waitFor();
  // 出てくる動きが終わるまで待つ。
  await button("予定の結果.md").hover();
  await shoot(page, "schedule-result");
  await button("予定の結果.md").click();
  await until(
    "結果から、できたファイルを開く",
    async () => (await readOpenFile(page)) === "予定の結果.md",
  );

  await page.reload();
  await button("AI のスケジュール実行").click();
  await button("「朝のカンバン」の操作").click();
  await page.getByRole("menuitem", { name: "削除" }).click();
  await button("「朝のカンバン」を削除").click();
  await page.getByText("09:00", { exact: true }).waitFor({ state: "detached" });
  await page.getByRole("tab", { exact: true, name: "実行結果" }).click();
  await until("消しても、結果は残る", () => page.getByText("AI の報告を読む").isVisible());
  await button("閉じる").click();
}
