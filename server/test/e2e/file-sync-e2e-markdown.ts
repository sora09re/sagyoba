/** Markdown のノートの、ファイル同期の確認。 */
import assert from "node:assert/strict";
import { appendFile, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Locator, Page } from "playwright";
import { openNewFile } from "./file-sync-e2e-open.ts";
import { sleep, until } from "./file-sync-e2e-until.ts";

const text = "# 決めること\r\n\r\n[注文の図](order.mmd) を見る。  \r\n\r\n- 一つ目\r\n";

/** ノートは、書いた文をそのまま保ち、画面とファイルの両方から同時に書ける。 */
export async function checkMarkdown(page: Page, directory: string) {
  const file = path.join(directory, "memo.md");
  const read = () => readFile(file, "utf8");
  await writeFile(file, text);
  await openNewFile(page, "memo.md");
  const input = page.getByRole("textbox", { name: "Markdown" });
  await until("一覧からノートを開ける", async () => {
    return (await input.count()) === 1 && (await input.innerText()).includes("決めること");
  });
  await page.locator(".note").getByRole("heading", { name: "決めること" }).waitFor();
  assert.equal(await read(), text, "開いただけでは書き換えない");

  await input.focus();
  await input.press("ControlOrMeta+End");
  await input.pressSequentially("- 二つ目");
  await until("打った文がファイルに書かれる", async () => (await read()) === `${text}- 二つ目`);

  await writeFile(file, `AI が足した行\r\n${await read()}`);
  await until("ファイルに足した文が出る", async () => {
    return (await input.innerText()).startsWith("AI が足した行");
  });
  await input.pressSequentially("!");
  await until("カーソルは同じ所に残る", async () => (await read()).endsWith("- 二つ目!"));

  await checkComposition(page, read);
  await checkQuoteComment(page);
  await checkTouch(page, directory);
  await checkRename(page, read);
  await checkPastedImage(page, directory, read);

  await page.getByRole("link", { name: "注文の図" }).click();
  await until("リンクから図を開ける", async () => {
    const name = page.locator(".diagram-list-item-selected");
    return (await name.evaluate((item: HTMLElement) => item.dataset.file)) === "order.mmd";
  });
}

/** 貼り付けた画像は、フォルダに残り、読み直しても出る。 */
async function checkPastedImage(page: Page, directory: string, read: () => Promise<string>) {
  const picture = await page.screenshot();
  const input = page.getByRole("textbox", { name: "Markdown" });
  await input.focus();
  await input.press("ControlOrMeta+End");
  await input.evaluate((element, content) => {
    const bytes = Uint8Array.from(atob(content), (character) => character.codePointAt(0) ?? 0);
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File([bytes], "貼った画面.png", { type: "image/png" }));
    element.dispatchEvent(
      new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }),
    );
  }, picture.toString("base64"));
  const link = /!\[貼った画面\.png\]\(\.sagyoba\/images\/(?<name>[\w.-]+)\)/u;
  await until("貼った画像の場所が、ノートに書かれる", async () => link.test(await read()));
  const name = link.exec(await read())?.groups?.name ?? "";
  const folder = path.join(directory, ".sagyoba/images");
  assert.ok((await readdir(folder)).includes(name), "画像がフォルダに残る");
  assert.ok(picture.equals(await readFile(path.join(folder, name))), "貼った画像のまま残る");
  await page.reload();
  await page.locator(".note").getByRole("img", { name: "貼った画面.png" }).waitFor();
}

/** 変換中の文字は保存せず、確定の Enter では改行しない。 */
async function checkComposition(page: Page, read: () => Promise<string>) {
  const session = await page.context().newCDPSession(page);
  const before = await read();
  await session.send("Input.imeSetComposition", {
    selectionEnd: 3,
    selectionStart: 3,
    text: "にほん",
  });
  await waitForComposition(page);
  assert.equal(await read(), before, "変換中の文字は書かない");
  await session.send("Input.insertText", { text: "日本" });
  await until("確定した文字が1回だけ書かれる", async () => (await read()) === `${before}日本`);
  await session.detach();
}

async function waitForComposition(page: Page) {
  const input = page.getByRole("textbox", { name: "Markdown" });
  await until("変換中の文字が出る", async () => {
    return (await input.innerText()).trimEnd().endsWith("にほん");
  });
}

/** 指で使う画面を開く。 */
async function openPhone(page: Page) {
  const context = await page
    .context()
    .browser()
    ?.newContext({
      hasTouch: true,
      isMobile: true,
      locale: "ja-JP",
      // 合言葉を知っている画面として開く。
      storageState: await page.context().storageState(),
      viewport: { height: 900, width: 1200 },
    });
  assert.ok(context);
  const phone = await context.newPage();
  await phone.goto(page.url());
  return { context, phone };
}

/** 指で使う画面では、文を押すと書けて、後ろの印を押すと会話が開く。 */
async function checkTouch(page: Page, directory: string) {
  const { context, phone } = await openPhone(page);
  await phone.locator('.diagram-list-item[data-file="memo.md"]').tap();
  const input = phone.getByRole("textbox", { name: "Markdown" });
  const isWriting = () => input.evaluate((element) => element === document.activeElement);
  const card = phone.getByRole("region", { name: "コメント: 「AI が足した行」" });
  await phone.locator(".note-commented").tap();
  await until("指で文を押すと、書ける", isWriting);
  assert.equal(await card.count(), 0, "文を押しても、会話は開かない");
  await phone.getByRole("button", { name: "この文のコメントを開く" }).tap();
  await card.waitFor();
  assert.equal(await isWriting(), false, "印を押すと、キーボードを閉じる");
  await input.getByText("一つ目").tap();
  await until("広い画面では、会話を開いたままノートに書ける", isWriting);
  assert.equal(await card.count(), 1, "広い画面では、外を押しても会話は閉じない");
  await phone.setViewportSize({ height: 800, width: 390 });
  await input.evaluate((element) => {
    element.blur();
  });
  await input.getByText("一つ目").tap();
  await until("スマホでは、外を押すと会話が閉じる", async () => (await card.count()) === 0);
  assert.equal(await isWriting(), false, "閉じるために押しても、キーボードを出さない");

  const id = await phone.locator(".note-commented").getAttribute("data-comment-id");
  const reply = { by: "ai", name: "Aoi", reply: id, text: "はい、よいです" };
  const log = path.join(directory, ".sagyoba/comments/memo.md.jsonl");
  await appendFile(log, `${JSON.stringify(reply)}\n`);
  await phone.getByRole("button", { name: /^AI から返信/u }).tap();
  await card.waitFor();
  const focused = await phone.evaluate(
    () => document.activeElement?.closest("textarea, [contenteditable=true]") ?? undefined,
  );
  assert.equal(focused, undefined, "AI からの返信を開いても、キーボードを出さない");
  await input.getByText("一つ目").tap();
  await until("返信を読んで、閉じる", async () => (await card.count()) === 0);
  await phone.setViewportSize({ height: 900, width: 1200 });

  await appendFile(log, `${JSON.stringify({ ...reply, text: "もう一つ" })}\n`);
  const notice = phone.getByRole("button", { name: /^AI から返信/u });
  await notice.waitFor();
  await swipe(phone, notice, 30);
  assert.equal(await notice.count(), 1, "少し動かしただけでは、知らせは消えない");
  await swipe(phone, notice, 140);
  await until("指で払うと、知らせが消える", async () => (await notice.count()) === 0);
  assert.equal(await card.count(), 0, "払っても、会話は開かない");

  const file = path.join(directory, "memo.md");
  const before = await readFile(file, "utf8");
  await input.getByText("一つ目").tap();
  const todo = phone.getByRole("button", { name: "ToDo にする" });
  await todo.waitFor();
  const tools = phone.locator(".comment-tools");
  assert.equal(await tools.isVisible(), false, "書式のボタンに、コメントのボタンを重ねない");
  await todo.tap();
  await until("押した行が、ボタンで ToDo になる", async () =>
    (await readFile(file, "utf8")).includes("- [ ] 一つ目"),
  );
  assert.equal(await isWriting(), true, "ボタンを押しても、続けて書ける");
  // 届く前に続きを書くと、食い違いの知らせが出る。もう一方の画面に届くまで待つ。
  const shownTodo = page.getByRole("checkbox", { name: "一つ目" });
  await shownTodo.waitFor();
  await phone.getByRole("button", { name: "箇条書きにする" }).tap();
  await until("ボタンで箇条書きに戻る", async () => (await readFile(file, "utf8")) === before);
  await shownTodo.waitFor({ state: "detached" });
  await phone
    .getByRole("toolbar", { name: "ノートの書式" })
    .getByRole("button", { name: "コメントを付ける" })
    .tap();
  await phone.getByRole("region", { name: "コメント: 「一つ目」" }).waitFor();
  assert.equal(await isWriting(), false, "書いている行へのコメントを、上の帯から書き始める");
  await checkPhoneHeader(phone);
  await context.close();
}

/** スマホの幅では、ノートの帯は1本だけで、書き始めても書き終えても、文が動かない。 */
async function checkPhoneHeader(phone: Page) {
  await phone.keyboard.press("Escape");
  await phone.setViewportSize({ height: 800, width: 390 });
  const tools = phone.locator(".comment-tools");
  const input = phone.getByRole("textbox", { name: "Markdown" });
  const line = input.getByText("一つ目");
  await tools.waitFor();
  const before = await line.boundingBox();
  const toolsBox = await tools.boundingBox();
  assert.ok(before && toolsBox);
  assert.ok(toolsBox.y + toolsBox.height <= 60, "コメントのボタンは、ノートの帯の中にある");

  // 1コマごとに文の位置を記録し、途中でも動いていないことを確かめる。
  await line.evaluate((element) => {
    const tops = new Set<number>();
    const record = () => {
      tops.add(element.getBoundingClientRect().top);
      document.body.dataset.lineTops = String(tops.size);
      requestAnimationFrame(record);
    };
    record();
  });
  await line.tap();
  await until("書いているあいだは、書式のボタンに替わる", async () => !(await tools.isVisible()));
  await phone.getByRole("button", { name: "キーボードを閉じる" }).tap();
  await until("書くのをやめると、コメントのボタンが戻る", () => tools.isVisible());
  await sleep(300);
  assert.deepEqual(await line.boundingBox(), before);
  const positions = await phone.evaluate(() => document.body.dataset.lineTops);
  assert.equal(positions, "1", "書き始めても、書き終えても、文が動かない");
}

/** 指でゆっくり右へ動かして離す。 */
async function swipe(page: Page, target: Locator, distance: number) {
  const box = await target.boundingBox();
  assert.ok(box);
  const session = await page.context().newCDPSession(page);
  const x = box.x + 20;
  const y = box.y + box.height / 2;
  const touch = async (type: "touchEnd" | "touchMove" | "touchStart", moved?: number) => {
    const touchPoints = moved === undefined ? [] : [{ x: x + moved, y }];
    await session.send("Input.dispatchTouchEvent", { touchPoints, type });
  };
  await touch("touchStart", 0);
  for (let step = 1; step <= 10; step += 1) {
    // oxlint-disable-next-line no-await-in-loop -- 指の動きは順に送る。
    await touch("touchMove", (distance * step) / 10);
    // oxlint-disable-next-line no-await-in-loop -- 勢いで消えないよう、ゆっくり動かす。
    await sleep(20);
  }
  await touch("touchEnd");
  await session.detach();
}

/** 一覧で名前を変えると、ノートの見出しが変わる。ファイルの名前は変わらない。 */
async function checkRename(page: Page, read: () => Promise<string>) {
  const before = await read();
  const item = page.locator('.diagram-list-item[data-file="memo.md"]');
  const name = page.getByRole("textbox", { name: "名前", exact: true });
  await item.dblclick();
  await name.fill("やめる名前");
  await name.press("Escape");
  await item.press("F2");
  await name.fill("決めたこと");
  await name.press("Enter");
  await until("一覧で変えた名前が、見出しに書かれる", async () => {
    return (await read()) === before.replace("# 決めること", "# 決めたこと");
  });
  await item.getByText("決めたこと").waitFor();
}

/** 選んだ文に付けたコメントは、文に目印が付き、目印を押すと開く。 */
async function checkQuoteComment(page: Page) {
  const input = page.getByRole("textbox", { name: "Markdown" });
  await input.getByText("AI が足した行").selectText();
  await page.getByRole("button", { name: "選んだ文にコメントする" }).click({ delay: 200 });
  const form = page.getByRole("textbox", { name: "コメントを書く" });
  await form.fill("これでよいですか");
  await form.press("Enter");
  const marked = page.locator(".note-commented[data-comment-id]");
  await until("コメントの付いた文に目印が付く", async () => {
    return (await marked.count()) === 1 && (await marked.textContent()) === "AI が足した行";
  });
  const card = page.getByRole("region", { name: "コメント: 「AI が足した行」" });
  await card.getByRole("button", { name: "閉じる" }).click();
  await marked.click();
  await card.getByText("これでよいですか").waitFor();
  assert.equal(
    await input.evaluate((element) => element === document.activeElement),
    true,
    "目印を押しても、続けて文を書ける",
  );
  await card.getByRole("button", { name: "閉じる" }).click();
}
