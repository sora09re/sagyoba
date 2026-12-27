/**
 * ファイル同期を、本物のサーバーと Chrome で通しで確かめる。
 *
 *   pnpm test:file-sync            # 開発サーバー。SCREENSHOT_DIR を渡すと、途中の画面を残す
 *   pnpm test:cli                  # 配布するコマンド（先に vp build と vp run build:cli）
 *
 * 図のフォルダは一時フォルダに作り、確かめられるように残す。サーバーは自分で起動して止める。
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page, Request } from "playwright";
import {
  checkWithoutKey,
  launchBrowser,
  places,
  restartCliServer,
  shoot,
  startCliServer,
  startDevServer,
} from "./e2e-servers.ts";
import { checkDeleteOnOtherDevice, restoreDeleted } from "./file-sync-e2e-devices.ts";
import { checkCalls, prepareFakeAi } from "./file-sync-e2e-calls.ts";
import { checkDiagramTypes, checkNewDiagrams } from "./file-sync-e2e-diagrams.ts";
import { checkTutorial } from "./file-sync-e2e-tutorial.ts";
import { chooseFileAction, makeFolder, sleep, until } from "./file-sync-e2e-until.ts";

const directory = await makeFolder("file-sync-e2e-");
const otherDirectory = await makeFolder("file-sync-e2e-other-");
const isCli = process.argv.includes("--cli");
// 前に使ったフォルダにして、チュートリアルの図が入らないようにする。
await mkdir(path.join(directory, ".sagyoba"));

const source = `flowchart LR
  %% 注文の流れ
  subgraph shop["お店"]
    api[注文API]
    db[(注文DB)]
  end
  web[画面] -->|注文| api
  api --> db
  style web fill:#fde68a
  linkStyle 1 stroke:#f00
  click api "https://example.com/"
`;
const file = path.join(directory, "order.mmd");
const read = () => readFile(file, "utf8");
const hold = { changes: false };

const nodeOf = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);
/** 図を開いた直後は全体表示への調整で動くので、箱の位置が落ち着いてから読む。 */
async function readSettledBox(page: Page, id: string) {
  let box = await nodeOf(page, id).boundingBox();
  await until(`${id} の位置が落ち着く`, async () => {
    const before = JSON.stringify(box);
    await sleep(100);
    box = await nodeOf(page, id).boundingBox();
    return box !== null && JSON.stringify(box) === before;
  });
  assert.ok(box);
  return box;
}

async function drag(page: Page, id: string, x: number, y: number) {
  const box = await readSettledBox(page, id);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + x, box.y + box.height / 2 + y, { steps: 8 });
  await page.mouse.up();
}

async function checkBothWays(page: Page) {
  await writeFile(file, source);
  await until("新しいファイルが自動で開く", async () => (await nodeOf(page, "web").count()) === 1);
  await sleep(300);
  assert.equal(await read(), source, "開いただけではファイルを書き換えない");

  await drag(page, "web", -60, 90);
  await until("動かすと位置の行だけが書かれる", async () =>
    (await read()).includes("%% layout web"),
  );
  const moved = await read();
  assert.ok(moved.startsWith(source.trimEnd()), "ほかの行は元のまま");

  const before = await places(page, ["web", "api", "db"]);
  await writeFile(
    file,
    moved.replace("  api --> db\n", "  api --> db\n  api --> mail[メール送信]\n"),
  );
  await until("ファイルに足した箱が出る", async () => (await nodeOf(page, "mail").count()) === 1);
  assert.deepEqual(await places(page, ["web", "api", "db"]), before, "整えた配置は動かない");
  assert.equal(await nodeOf(page, "mail").locator(".flow-file-changed").count(), 1);
  assert.equal(await nodeOf(page, "web").locator(".flow-file-changed").count(), 0);
  await shoot(page, "1-added");

  await page.locator(".file-sync-notice").getByRole("button", { name: "元に戻す" }).click();
  await until("1回の元に戻すで、ファイルも前の中身に戻る", async () => (await read()) === moved);
}

async function checkSelection(page: Page) {
  await nodeOf(page, "api").click();
  await until("選んだ箱が state.json で読める", async () => {
    const statePath = path.join(directory, ".sagyoba/state.json");
    const text = existsSync(statePath) ? await readFile(statePath, "utf8") : "";
    return text.includes('"file": "order.mmd"') && text.includes('"id": "api"');
  });
}

async function checkLabelRoundTrip(page: Page) {
  await nodeOf(page, "api").dblclick();
  await page.getByRole("textbox", { name: "ノードのタイトル" }).fill('注文 "API" v2');
  await page.keyboard.press("Enter");
  await until("名前の変更が書かれる", async () => (await read()).includes("v2"));
  const text = await read();
  assert.ok(text.includes("%% 注文の流れ") && text.includes("style web"), "コメントと色が残る");
  assert.ok(text.includes("linkStyle 1 stroke:#f00"), "線の色が残る");
  assert.ok(text.includes('click api "https://example.com/"'), "リンクが残る");
  await page.reload();
  await until("書いたファイルを読み直せる", async () => (await nodeOf(page, "api").count()) === 1);
  await sleep(500);
  // 問題が出たときに、その文が分かるように比べる。
  assert.deepEqual(await page.getByRole("alert").allTextContents(), []);
  assert.equal(await nodeOf(page, "api").textContent(), '注文 "API" v2');
  assert.equal(await read(), text);
}

async function checkProblems(page: Page) {
  const valid = await read();
  await writeFile(file, "flowchart LR\n  a[壊れた");
  await until(
    "読めないファイルを知らせる",
    async () => (await page.getByRole("alert").count()) === 1,
  );
  assert.equal(await nodeOf(page, "api").count(), 1, "前の図を残す");
  assert.equal(await page.locator(".react-flow__edge-path").count(), 2, "線も残す");
  await writeFile(file, valid);
  await until("直ると知らせが消える", async () => (await page.getByRole("alert").count()) === 0);

  hold.changes = true;
  const theirs = valid.replace("flowchart LR", "flowchart LR\n  extra[AIが足した箱]");
  await writeFile(file, theirs);
  await drag(page, "web", 40, -30);
  await until("同時の変更を知らせる", async () => (await page.getByRole("alert").count()) === 1);
  assert.equal(await read(), theirs, "ファイルの変更を上書きしない");
  hold.changes = false;
  await shoot(page, "2-conflict");
  await page.getByRole("button", { name: "ファイルの図を使う" }).click();
  await until("ファイルの図を選べる", async () => (await nodeOf(page, "extra").count()) === 1);

  hold.changes = true;
  await rename(file, path.join(otherDirectory, "moved-away.txt"));
  await drag(page, "web", 30, 30);
  await until(
    "書いていない編集があれば、ファイルがなくなったと知らせる",
    async () => (await page.getByRole("alert").count()) === 1,
  );
  hold.changes = false;
  await page.getByRole("button", { name: "ファイルに戻す" }).click();
  await until("ファイルを作り直せる", () => existsSync(file));

  const before = await read();
  await sleep(500);
  await rename(file, path.join(otherDirectory, "moved-again.txt"));
  await until(
    "編集がなければ、確かめずに画面からも消す",
    async () => (await nodeOf(page, "extra").count()) === 0,
  );
  await page.getByText("ほかの場所で削除されたため閉じました").waitFor();
  assert.deepEqual(await page.getByRole("alert").allTextContents(), []);
  await writeFile(file, before);
  await until("作り直すと、また開く", async () => (await nodeOf(page, "extra").count()) === 1);
  assert.equal(await read(), before);
}

/** 消した図を元に戻すと、ファイルも書き方ごと元の中身に戻る。 */
async function checkDeleteAndRestore(page: Page) {
  const before = await read();
  const row = page.locator(".diagram-list-row", { has: page.locator('[data-file="order.mmd"]') });
  await chooseFileAction(row, "削除");
  await until("図を消すと、ファイルもなくなる", () => !existsSync(file));
  await shoot(page, "3-deleted");
  await restoreDeleted(page);
  await until("元に戻すと、ファイルも戻る", () => existsSync(file));
  assert.equal(await read(), before, "コメントや色も含めて元の中身に戻る");
  await until("元の図が開く", async () => (await nodeOf(page, "extra").count()) === 1);
  // 消したときの知らせが遅れて届いても、問題として出さない。
  await sleep(500);
  assert.deepEqual(await page.getByRole("alert").allTextContents(), []);
  assert.equal(await read(), before);
}

/** サーバーが止まっているあいだの編集が、起動し直すと書かれる。 */
async function checkReconnect(page: Page, port: number) {
  await page.locator('.diagram-list-item[data-file="order.mmd"]').click();
  await until("元の図を開ける", async () => (await nodeOf(page, "extra").count()) === 1);
  const before = await read();
  await server.stop();
  await until(
    "切れたことを知らせる",
    async () => (await page.getByRole("alert").textContent())?.includes("切れています") === true,
  );
  await drag(page, "extra", 50, 40);
  await sleep(300);
  assert.equal(await read(), before);
  server = await restartCliServer(page, directory, port);
  await until("つながり直すと、あいだの編集が書かれる", async () => (await read()) !== before);
  await until("知らせが消える", async () => (await page.getByRole("alert").count()) === 0);
}

/** 同じ URL で別のフォルダを開いても、前のフォルダの図が混ざらない。 */
async function checkOtherDirectory(page: Page, port: number) {
  await writeFile(path.join(otherDirectory, "order.mmd"), "flowchart LR\n  other[別の図]\n");
  const before = await read();
  await server.stop();
  server = await restartCliServer(page, otherDirectory, port);
  await until("今のフォルダの図に替わる", async () => (await nodeOf(page, "other").count()) === 1);
  assert.equal(
    await page.locator(".diagram-list-item[data-file]").count(),
    1,
    "一覧は今のフォルダの図だけ",
  );
  assert.equal(await read(), before, "前のフォルダのファイルは変わらない");
}

await prepareFakeAi();
let server = isCli ? await startCliServer(directory, 0) : await startDevServer(directory);
const browser = await launchBrowser();
try {
  const { url } = server;
  const context = await browser.newContext({
    locale: "ja-JP",
    viewport: { height: 900, width: 1500 },
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    // HTML の中のプログラムと、外への読み込みを止めた記録は、予定どおりのもの。
    const isBlocked = /^Blocked script execution in 'about:srcdoc'|The action has been blocked\.$/u;
    if (message.type() === "error" && !isBlocked.test(message.text())) errors.push(message.text());
  });
  // 同時の変更を毎回同じ順で起こせるよう、ファイルの変更の知らせを止められるようにする。
  await page.routeWebSocket(/.*/u, (socket) => {
    const upstream = socket.connectToServer();
    upstream.onMessage((message) => {
      if (!(hold.changes && /"type":"(?:changed|removed)"/u.test(String(message)))) {
        socket.send(message);
      }
    });
  });
  const outsideRequests: string[] = [];
  const checkRequest = (request: Request) => {
    // HTML の中の読み込みは、ブラウザの決まり（CSP）で止まり、外には出ていかない。
    if (request.failure()?.errorText === "csp") return;
    if (
      /^(?:https?|wss?):/u.test(request.url()) &&
      !request.url().startsWith(new URL(url).origin)
    ) {
      outsideRequests.push(request.url());
    }
  };
  page.on("requestfinished", checkRequest);
  page.on("requestfailed", checkRequest);
  await page.goto(url);
  await until("同期につながる", () => existsSync(path.join(directory, ".sagyoba/state.json")));
  await checkWithoutKey(browser, url);
  await checkBothWays(page);
  await checkSelection(page);
  await checkLabelRoundTrip(page);
  await checkProblems(page);
  await checkDeleteAndRestore(page);
  await checkDeleteOnOtherDevice(page, { browser, file, shoot, url });
  await checkNewDiagrams(page, directory);
  await checkDiagramTypes(page, directory, shoot);
  await checkCalls(page, directory, shoot);
  assert.deepEqual(errors, []);
  assert.deepEqual(outsideRequests, [], "外のサイトと通信しない");
  if (isCli) {
    const port = Number(new URL(url).port);
    await checkReconnect(page, port);
    await checkOtherDirectory(page, port);
    await server.stop();
    const firstDirectory = path.join(otherDirectory, "first");
    server = await restartCliServer(page, firstDirectory, port);
    await checkTutorial(page, firstDirectory);
  }
  process.stdout.write("すべて確認できました。\n");
} catch (error) {
  const [page] = browser.contexts()[0]?.pages() ?? [];
  if (page !== undefined) await shoot(page, "failure");
  throw error;
} finally {
  await browser.close();
  await server.stop();
  process.stdout.write(`確認に使ったフォルダ: ${directory} ${otherDirectory}\n`);
}
