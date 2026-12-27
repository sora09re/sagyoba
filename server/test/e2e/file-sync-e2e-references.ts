/** 開いているファイルを参照している所を、一覧から開く確認。 */
import { appendFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { openNewFile, readOpenFile } from "./file-sync-e2e-open.ts";
import { checkSource } from "./file-sync-e2e-source.ts";
import { checkTableName } from "./file-sync-e2e-table.ts";
import { until } from "./file-sync-e2e-until.ts";

/** ほかのファイルの文からも、コメントからも、参照している所へ移れる。 */
export async function checkReferences(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
) {
  await checkSource(page, directory, shoot);
  await checkTableName(page, directory, shoot);
  const open = (name: string) => page.locator(`.diagram-list-item[data-file="${name}"]`).click();
  const source = path.join(directory, "参照元.md");
  await writeFile(path.join(directory, "参照先.md"), "# 参照先\n\n本文\n");
  await openNewFile(page, "参照先.md");
  const toButton = (count: number) =>
    page.getByRole("button", { name: `このファイルへの参照（${count}件）` });
  await writeFile(source, "# 参照元\n\n- [ ] 結果は「参照先.md」\n");
  await toButton(1).waitFor();
  await appendFile(
    path.join(directory, ".sagyoba/comments/参照元.md.jsonl"),
    '{"by":"ai","id":"c-ref","name":"Aoi","text":"[まとめ](参照先.md)を作りました"}\n',
  );

  await toButton(2).click();
  const list = page.getByRole("dialog", { name: "このファイルへの参照" });
  await list.getByRole("button", { name: /3行目.*結果は「参照先\.md」/u }).waitFor();
  await shoot(page, "references");
  await list.getByRole("button", { name: /Aoiのコメント/u }).click();
  await until(
    "コメントのあるファイルが開く",
    async () => (await readOpenFile(page)) === "参照元.md",
  );
  await page.locator(".comment-card", { hasText: "まとめを作りました" }).waitFor();

  await open("参照先.md");
  await toButton(2).click();
  await list.getByRole("button", { name: /3行目/u }).click();
  await until(
    "参照している文のファイルが開く",
    async () => (await readOpenFile(page)) === "参照元.md",
  );

  await writeFile(source, "# 参照元\n");
  await open("参照先.md");
  await toButton(1).waitFor();
}
