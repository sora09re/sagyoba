/** サーバーとブラウザを起動し、自分で起動したものだけを止める。 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, openSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium, type Browser, type Page } from "playwright";
import { loopInOrder } from "../../../../shared/in-order.ts";
import { toEnvironment, type Places } from "./places.ts";

export async function until<T>(
  label: string,
  check: () => Promise<T | false | undefined> | T | false | undefined,
): Promise<T> {
  const deadline = Date.now() + 10_000;
  const found = await loopInOrder(async () => {
    const value = await check();
    if (value !== undefined && value !== false) return { done: true, value };
    if (Date.now() >= deadline) throw new Error(`Timed out: ${label}`);
    await sleep(50);
    return { done: false };
  });
  return found;
}

/** 番号が使い回されていても、ほかのプロセスを自分のものと間違えないよう、引数のフォルダも見る。 */
export const isOurs = (pid: number, root: string) =>
  spawnSync("ps", ["-ww", "-p", String(pid), "-o", "command="], {
    encoding: "utf8",
  }).stdout.includes(root);

function findBrowser() {
  const found = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/opt/pw-browsers/chromium",
    chromium.executablePath(),
  ].find((file) => file !== undefined && existsSync(file));
  if (found === undefined) {
    throw new Error("No Chromium. Set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH to one.");
  }
  return found;
}

export function startProcess(
  command: string,
  args: readonly string[],
  { log, places }: { readonly log: string; readonly places: Places },
) {
  const output = openSync(path.join(places.evidence, log), "a");
  const child = spawn(command, args, {
    cwd: places.project,
    detached: true,
    env: toEnvironment(places),
    stdio: ["ignore", output, output],
  });
  child.unref();
  if (child.pid === undefined) throw new Error(`Could not start ${command}`);
  return child.pid;
}

export const startBrowser = (places: Places) =>
  startProcess(
    findBrowser(),
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${places.profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--accept-lang=ja-JP",
      "--lang=ja-JP",
      "--window-size=1500,1100",
      ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []),
      "about:blank",
    ],
    { log: "browser.log", places },
  );

export async function stopProcess(pid: number, signal: NodeJS.Signals, root: string) {
  if (!isOurs(pid, root)) return;
  process.kill(pid, signal);
  await until(`process ${pid} stops after ${signal}`, () => !isOurs(pid, root));
}

export async function withPage<T>(debugPort: number, work: (page: Page) => Promise<T>): Promise<T> {
  let browser: Browser | undefined;
  try {
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${debugPort}`);
    const page = browser.contexts()[0]?.pages()[0];
    if (page === undefined) throw new Error("The browser has no open page.");
    return await work(page);
  } finally {
    await browser?.close();
  }
}
