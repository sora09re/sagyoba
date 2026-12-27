/** 表の名前を、ほかのファイルと同じように変えられることの確認。 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { openNewFile } from "./file-sync-e2e-open.ts";
import { chooseFileAction, until } from "./file-sync-e2e-until.ts";

const text = "題名\t状態\n設計の本\t未読\n";

/** 名前は一覧でも上の帯でも変えられ、ファイルの名前と中身は変わらない。 */
export async function checkTableName(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
) {
  const file = path.join(directory, "reading.tsv");
  const answers = path.join(directory, ".sagyoba/answers/reading.tsv.json");
  const hasSaved = async (title: string) =>
    existsSync(answers) && (await readFile(answers, "utf8")).includes(`"title": "${title}"`);
  const item = page.locator('.diagram-list-item[data-file="reading.tsv"]');
  const header = page.locator('[data-pane="main"] .editable-title');
  const input = page.getByRole("textbox", { exact: true, name: "名前" });
  const isShown = async (title: string) =>
    (await header.textContent()) === title && (await item.innerText()).includes(title);

  await writeFile(file, text);
  await openNewFile(page, "reading.tsv");
  await until("はじめは、ファイルの名前を出す", () => isShown("reading"));
  await item.dblclick();
  await input.fill("読書リスト");
  await input.press("Enter");
  await until("一覧で変えた名前が、上の帯にも出る", () => isShown("読書リスト"));
  await until("表の名前が残る", () => hasSaved("読書リスト"));

  await header.dblclick();
  await input.fill("今年の本");
  await input.press("Enter");
  await until("上の帯で変えた名前が、一覧にも出る", () => isShown("今年の本"));
  await until("上の帯で変えた名前が残る", () => hasSaved("今年の本"));
  await shoot(page, "table-renamed");
  await page.getByRole("button", { exact: true, name: "元に戻す" }).last().click();
  await until("名前も元に戻せる", () => isShown("読書リスト"));
  await until("戻した名前が残る", () => hasSaved("読書リスト"));

  await writeFile(file, `${text}運用の本\t未読\n`);
  await page.getByText("運用の本").first().waitFor();
  await until("AI が中身を直しても、名前は残る", () => isShown("読書リスト"));
  await page.reload();
  await until("読み直しても、名前は残る", () => isShown("読書リスト"));
  await writeFile(answers, `${JSON.stringify({ title: "本棚" })}\n`);
  await until("ほかのタブなどで変わった名前が出る", () => isShown("本棚"));
  assert.equal(await readFile(file, "utf8"), `${text}運用の本\t未読\n`, "中身は変えない");

  await chooseFileAction(page.locator(".diagram-list-row", { has: item }), "複製");
  const copy = path.join(directory, "本棚のコピー.tsv");
  await until("複製には、別の名前が付く", () => existsSync(copy));
  await until("複製の名前が出る", async () => (await header.textContent()) === "本棚のコピー");
}
