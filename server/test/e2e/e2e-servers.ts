import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { until } from "./file-sync-e2e-until.ts";

type TestServer = { readonly stop: () => Promise<void>; readonly url: string };

// 端末の文とチュートリアルは、動かすパソコンの設定によらず日本語で確かめる。
process.env.LC_ALL = "ja_JP.UTF-8";

export const cliPath = path.join(import.meta.dirname, "../../../dist-cli/cli.js");

export async function startDevServer(directory: string): Promise<TestServer> {
  process.env.SAGYOBA_DIR = directory;
  // 設定ファイルが環境変数を読むので、後から読み込む。
  const { createLogger, createServer } = await import("vite-plus");
  const customLogger = createLogger("warn");
  let url: string | undefined;
  customLogger.info = (message) => {
    url ??= readKeyUrl(message);
  };
  const server = await createServer({ customLogger, server: { port: 0 } });
  await server.listen();
  // 合言葉の入った URL は、端末に出す文から読む。
  server.printUrls();
  assert.ok(url !== undefined);
  return { stop: () => server.close(), url };
}

export async function startCliServer(directory: string, port: number): Promise<TestServer> {
  const child = spawn(process.execPath, [cliPath, directory, "--port", String(port), "--no-open"], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const url = await readUrl(child.stdout);
  return {
    stop: async () => {
      if (child.exitCode !== null) return;
      const exited = once(child, "exit");
      child.kill("SIGINT");
      await exited;
      assert.equal(child.exitCode, 0, "Ctrl+C で正常に終わる");
    },
    url,
  };
}

export const readKeyUrl = (text: string): string | undefined =>
  /http:\/\/127\.0\.0\.1:\d+\/#key=[\w-]{43}/u.exec(text)?.[0];

async function readUrl(output: NodeJS.ReadableStream): Promise<string> {
  let text = "";
  for await (const chunk of output) {
    text += String(chunk);
    const url = readKeyUrl(text);
    if (url !== undefined) return url;
  }
  throw new Error(`コマンドが起動しませんでした: ${text}`);
}

/** 起動し直して、そのとき開く画面の代わりに URL を開く。新しい合言葉がブラウザに残り、前から開いている画面もつながる。 */
export async function restartCliServer(
  page: Page,
  directory: string,
  port: number,
): Promise<TestServer> {
  const server = await startCliServer(directory, port);
  const opened = await page.context().newPage();
  await opened.goto(server.url);
  await until("新しい画面が、URL の合言葉を消す", () => new URL(opened.url()).hash === "");
  await opened.close();
  return server;
}

/** 合言葉のない URL だけを開いた人には、何も見せず、開き直し方を知らせる。 */
export async function checkWithoutKey(browser: Browser, url: string) {
  const context = await browser.newContext({ locale: "ja-JP" });
  const page = await context.newPage();
  await page.goto(new URL(url).origin);
  await until("合言葉がないと、つながらない", async () =>
    (await page.getByRole("alert").allTextContents()).join("").includes("接続できません"),
  );
  await shoot(page, "0-without-key");
  assert.equal(await page.locator(".diagram-list-item[data-file]").count(), 0);
  await context.close();
}

const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

export function launchBrowser(): Promise<Browser> {
  const executablePath =
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ??
    (existsSync(chromePath) ? chromePath : undefined);
  return chromium.launch(executablePath === undefined ? {} : { executablePath });
}

/** SCREENSHOT_DIR があれば、途中の画面を残す。 */
export async function shoot(page: Page, name: string) {
  const target = process.env.SCREENSHOT_DIR;
  if (target !== undefined) await page.screenshot({ path: path.join(target, `${name}.png`) });
}

/** 箱の置き場所。 */
export const places = (page: Page, ids: readonly string[]) =>
  Promise.all(
    ids.map((id) =>
      page
        .locator(`.react-flow__node[data-id="${id}"]`)
        .evaluate((node: HTMLElement) => node.style.transform),
    ),
  );
