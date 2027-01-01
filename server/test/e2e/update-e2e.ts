/**
 * 画面からの更新を、にせの npm の registry と、本物の npm と Chrome で通しで確かめる。
 *
 *   pnpm test:update               # 先に vp build と vp run build:cli
 */
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { cliPath, launchBrowser, readKeyUrl, shoot } from "./e2e-servers.ts";
import { prepareFakeAi } from "./file-sync-e2e-calls.ts";
import { makeFolder, until } from "./file-sync-e2e-until.ts";

const root = path.join(path.dirname(cliPath), "..");
const packages = await makeFolder("update-e2e-packages-");
const directory = await makeFolder("update-e2e-");
await mkdir(path.join(directory, ".sagyoba"));
await writeFile(path.join(directory, "order.mmd"), "flowchart LR\n  here[ここ]\n");

const tarballs = new Map<string, Buffer>();
const manifest = await readFile(path.join(root, "package.json"), "utf8");
const current = /"version": "([^"]+)"/u.exec(manifest)?.[1] ?? "";
let latest = current;

/** 今のビルドを、別の版として配れるようにする。 */
async function pack(version: string, isBroken = false) {
  const folder = path.join(packages, version, "package");
  await mkdir(folder, { recursive: true });
  for (const name of ["dist", "dist-cli"]) {
    // oxlint-disable-next-line no-await-in-loop
    await cp(path.join(root, name), path.join(folder, name), { recursive: true });
  }
  const text = await readFile(path.join(root, "package.json"), "utf8");
  await writeFile(
    path.join(folder, "package.json"),
    text.replace(/"version": "[^"]+"/u, `"version": "${version}"`),
  );
  if (isBroken) await writeFile(path.join(folder, "dist-cli/cli.js"), "process.exit(3);\n");
  const file = path.join(packages, `${version}.tgz`);
  execFileSync("tar", ["-czf", file, "-C", path.dirname(folder), "package"]);
  tarballs.set(version, await readFile(file));
}
await Promise.all([pack(current), pack("99.0.0"), pack("99.1.0"), pack("99.2.0", true)]);

const registry = createServer((request, response) => {
  const url = request.url ?? "";
  const tarball = tarballs.get(/([\d.]+)\.tgz$/u.exec(url)?.[1] ?? "");
  if (tarball !== undefined) {
    response.end(tarball);
    return;
  }
  const versions = Object.fromEntries(
    Array.from(tarballs, ([version, body]) => [
      version,
      {
        dist: {
          integrity: `sha512-${createHash("sha512").update(body).digest("base64")}`,
          tarball: `http://${request.headers.host}/sagyoba/-/${version}.tgz`,
        },
        name: "sagyoba",
        version,
      },
    ]),
  );
  response.setHeader("Content-Type", "application/json");
  response.end(
    JSON.stringify(
      url === "/sagyoba/latest"
        ? versions[latest]
        : { "dist-tags": { latest }, name: "sagyoba", versions },
    ),
  );
}).listen(0, "127.0.0.1");
await once(registry, "listening");
const address = registry.address();
assert.ok(typeof address === "object" && address !== null);

await prepareFakeAi();
process.env.npm_config_registry = `http://127.0.0.1:${address.port}/`;
process.env.npm_config_cache = path.join(packages, "cache");
delete process.env.npm_execpath;
const config = process.env.SAGYOBA_CONFIG_DIR ?? "";
await mkdir(config, { recursive: true });

const cli = spawn(process.execPath, [cliPath, directory, "--port", "0", "--no-open"], {
  cwd: directory,
  stdio: ["ignore", "pipe", "inherit"],
});
let output = "";
cli.stdout.on("data", (chunk) => {
  output += String(chunk);
});
await until("コマンドが起動する", () => readKeyUrl(output) !== undefined);
const url = readKeyUrl(output) ?? "";

const browser = await launchBrowser();
try {
  const context = await browser.newContext({ locale: "ja-JP" });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(url);
  const button = (name: string) => page.getByRole("button", { exact: true, name });
  const shows = (text: string) => () => page.getByText(text).first().isVisible();
  await button("設定").click();
  await button("新しい版を確認").click();
  await until("今の版が最新だと分かる", shows(`今の版 ${current} が最新です`));
  await shoot(page, "update-checked");
  await button("新しい版を確認").click();
  // 前と同じ結果でも届くよう、つながりを確かめる間隔（1秒）より長く待つ。
  await page.waitForTimeout(2500);
  assert.ok(await shows(`今の版 ${current} が最新です`)(), "もう一度確かめても、調べ終える");
  latest = "99.0.0";
  await button("新しい版を確認").click();
  await until("新しい版の知らせが出る", shows("新しい版 99.0.0 があります"));
  await shoot(page, "update-available");
  await page.keyboard.press("Escape");

  await button("AI を接続").click();
  await button("このフォルダで許可する").click();
  await button("許可する").click();
  await button("Claude を呼ぶ").click();
  await until("呼んだ AI が待つ", () => button("Claude が待っています").isVisible());
  await page.keyboard.press("Escape");
  await button("コメント").first().click();
  await page.locator('.react-flow__node[data-id="here"]').click();
  const input = page.getByRole("textbox", { name: "コメントを書く" });
  await input.fill("来てください");
  await page.keyboard.press("Enter");
  await until("AI が応え始める", () => page.locator(".comment-claim").first().isVisible());

  await page.evaluate(() => {
    document.body.dataset.before = "";
  });
  const isReloaded = async () => (await page.locator("body[data-before]").count()) === 0;
  const log = path.join(directory, ".sagyoba/comments/order.mmd.jsonl");
  latest = "99.1.0";
  await button("更新する").click();
  await until("AI の作業が終わるのを待つ", shows("AI の作業が終わったら、99.0.0 に更新します"));
  await shoot(page, "update-waiting");
  const reply = page.getByRole("textbox", { name: "返信する" });
  await reply.fill("書きかけ");
  await until("新しい版で起動し直す", () => output.includes("99.0.0 に更新しました"));
  assert.ok((await readFile(log, "utf8")).includes("呼ばれて来ました。"), "AI の返事を待った");
  await until("同じ画面が、つながり直す", shows("新しい版 99.1.0 があります"));
  assert.ok(!(await isReloaded()), "書きかけのコメントがあるあいだは、読み込み直さない");
  assert.equal(await reply.inputValue(), "書きかけ");
  await reply.fill("");
  await until("画面を読み込み直す", isReloaded);
  await until("呼んだ AI が戻る", () => button("Claude が待っています").isVisible());

  latest = "99.2.0";
  await button("更新する").click();
  await until("更新した版から、もう一度更新する", () => output.includes("99.1.0 に更新しました"));
  await until("起動できない版も、知らせは出る", shows("新しい版 99.2.0 があります"));
  await button("更新する").click();
  await until("起動できなければ、前の版に戻る", shows("99.2.0 に更新できませんでした"));
  assert.ok(output.includes("99.2.0 を起動できなかったので、99.1.0 に戻しました"));
  await shoot(page, "update-failed");

  const exited = once(cli, "exit");
  cli.kill("SIGINT");
  await exited;
  assert.equal(cli.exitCode, 0, "更新した後も、Ctrl+C で正常に終わる");
  await assert.rejects(fetch(new URL(url).origin), "サーバーが残らない");
} finally {
  await browser.close();
  registry.close();
  cli.kill("SIGINT");
}
process.stdout.write("画面からの更新の確認が通りました。\n");
