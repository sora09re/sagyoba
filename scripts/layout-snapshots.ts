/**
 * 「Mermaid からインポート」の自動整列を前後で比べるためのスクショを撮る。
 *
 *   nice -n 10 node scripts/layout-snapshots.ts <ラベル>      # 例: before、after
 *
 * - examples/layout-fixtures/*.mmd を1つずつ、新しいブラウザの文脈（空の IndexedDB）でインポートし、
 *   左右のパネルを隠して「全体を表示」（React Flow の fit view）を押してから、画面を撮る。
 * - fit view は最小の倍率で止まり、大きい図ははみ出す。図の全体も見えるよう、表示の倍率だけを変えた画像も撮る。
 * - 画像と、図の大きさ・矢印の形の数値を examples/layout-fixtures/snapshots/<ラベル>/ に書く。
 * - 開発サーバーは自分で起動し、最後に止める。BASE_URL を渡すと、起動済みのサーバーを使う。
 * - ブラウザの大きさは全題材で同じ（1600×1000）。
 */
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium, type Browser, type Page } from "playwright";
import { forEachInOrder, loopInOrder } from "../shared/in-order.ts";
import { toLayoutMetrics, type LayoutMetrics, type RawLayout } from "./layout-metrics.ts";

type Snapshot = LayoutMetrics & {
  readonly file: string;
  readonly screenshot: string;
  readonly wholeScreenshot: string;
};

const root = path.resolve(import.meta.dirname, "..");
const fixturesDir = path.join(root, "examples/layout-fixtures");
const label = process.argv[2] ?? "before";
const outDir = path.join(fixturesDir, "snapshots", label);
const viewport = { height: 1000, width: 1600 };
const port = Number(process.env.PORT ?? 5199);
const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function main() {
  await mkdir(outDir, { recursive: true });
  const files = (await readdir(fixturesDir)).filter((file) => file.endsWith(".mmd")).toSorted();
  const server = process.env.BASE_URL === undefined ? await startServer() : undefined;
  const baseUrl = process.env.BASE_URL ?? `http://localhost:${String(port)}/`;
  const browser = await chromium.launch({
    executablePath:
      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ??
      (existsSync(chromePath) ? chromePath : undefined),
    headless: true,
  });
  try {
    const snapshots = await captureAll(browser, baseUrl, files);
    await writeFile(
      path.join(outDir, "metrics.json"),
      `${JSON.stringify(snapshots, undefined, 2)}\n`,
    );
    await writeFile(path.join(outDir, "metrics.md"), toMarkdown(snapshots));
    process.stdout.write(toMarkdown(snapshots));
  } finally {
    await browser.close();
    if (server !== undefined) stopServer(server);
  }
}

/** CPU を使い切らないよう、題材を1つずつ順に撮る。 */
async function captureAll(browser: Browser, baseUrl: string, files: readonly string[]) {
  const snapshots: Snapshot[] = [];
  await forEachInOrder(files, async (file) => {
    const source = await readFile(path.join(fixturesDir, file), "utf8");
    snapshots.push(await capture(browser, baseUrl, file, source));
    process.stdout.write(`${file}: 撮影した\n`);
  });
  return snapshots;
}

/** 自分の開発サーバーを起動し、応答するまで待つ。止めるのは呼び出し側。 */
async function startServer(): Promise<ChildProcess> {
  if (await isServerUp()) {
    throw new Error(`ポート ${String(port)} は使われている。PORT か BASE_URL を渡す。`);
  }
  const child = spawn(
    path.join(root, "node_modules/.bin/vp"),
    ["dev", "--port", String(port), "--strictPort"],
    { cwd: root, detached: true, stdio: "ignore" },
  );
  let attempt = 0;
  const started = await loopInOrder(async () => {
    if (attempt >= 120) return { done: true, value: false };
    if (await isServerUp()) return { done: true, value: true };
    await sleep(500);
    attempt += 1;
    return { done: false };
  });
  if (started === true) return child;
  stopServer(child);
  throw new Error("開発サーバーが起動しない");
}

/** vp は子のプロセスで Vite を動かすため、起動したプロセスのグループごと止める。 */
function stopServer(child: ChildProcess) {
  if (child.pid !== undefined) process.kill(-child.pid, "SIGTERM");
}

async function isServerUp(): Promise<boolean> {
  try {
    return (await fetch(`http://localhost:${String(port)}/`)).ok;
  } catch {
    return false;
  }
}

async function capture(
  browser: Browser,
  baseUrl: string,
  file: string,
  source: string,
): Promise<Snapshot> {
  const context = await browser.newContext({ deviceScaleFactor: 1, viewport });
  const page = await context.newPage();
  try {
    await importDiagram(page, baseUrl, source);
    const name = file.replace(/\.mmd$/u, "");
    const screenshot = path.join(outDir, `${name}.png`);
    await page.screenshot({ path: screenshot });
    const metrics = toLayoutMetrics(await page.evaluate(readLayout));
    const wholeScreenshot = path.join(outDir, `${name}-whole.png`);
    await page.evaluate(showWhole);
    await sleep(300);
    await page.screenshot({ path: wholeScreenshot });
    return { file, screenshot, wholeScreenshot, ...metrics };
  } finally {
    await context.close();
  }
}

/** インポートし、左右のパネルを隠して fit view を押す。 */
async function importDiagram(page: Page, baseUrl: string, source: string) {
  await page.goto(baseUrl);
  await page.getByRole("button", { exact: true, name: "Mermaid からインポート" }).click();
  await page.getByRole("textbox", { exact: true, name: "Mermaid コード" }).fill(source);
  await page.getByRole("button", { exact: true, name: "インポート" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await page.locator(".react-flow__node").first().waitFor();
  await page.getByRole("button", { exact: true, name: "図一覧を隠す" }).click();
  await page.getByRole("button", { exact: true, name: "編集パネルを隠す" }).click();
  await sleep(800);
  await page.locator(".react-flow__controls-fitview").click();
  await sleep(800);
  await page.mouse.move(0, 0);
}

/** ブラウザの中で、ノード・枠の箱と、矢印の線の上の点を図の座標で読む。 */
function readLayout(): RawLayout {
  const viewportElement = document.querySelector(".react-flow__viewport");
  if (viewportElement === null) throw new Error("キャンバスが無い");
  const zoom = new DOMMatrixReadOnly(getComputedStyle(viewportElement).transform).a;
  const origin = viewportElement.getBoundingClientRect();
  const toBox = (element: Element) => {
    const rect = element.getBoundingClientRect();
    return {
      height: rect.height / zoom,
      width: rect.width / zoom,
      x: (rect.left - origin.left) / zoom,
      y: (rect.top - origin.top) / zoom,
    };
  };
  const nodes = [...document.querySelectorAll<HTMLElement>(".react-flow__node")]
    .filter((element) => !element.classList.contains("react-flow__node-flow-group-anchor"))
    .map((element) => Object.assign(toBox(element), { id: element.dataset.id ?? "" }));
  const groups = [...document.querySelectorAll("[data-group-id]")].map((element) => toBox(element));
  const edges = [...document.querySelectorAll<SVGGElement>(".react-flow__edge")].flatMap(
    (element) => {
      const pathElement =
        element.querySelector<SVGPathElement>(".react-flow__edge-path") ??
        element.querySelector<SVGPathElement>("path");
      if (pathElement === null) return [];
      const length = pathElement.getTotalLength();
      const steps = Math.max(8, Math.ceil(length / 8));
      const points = Array.from({ length: steps + 1 }, (_, index) => {
        const point = pathElement.getPointAtLength((length * index) / steps);
        return { x: point.x, y: point.y };
      });
      return [{ id: element.dataset.id ?? "", points }];
    },
  );
  return { edges, groups, nodes, zoom };
}

/** 図の全体がキャンバスに入るよう、React Flow の表示の変換だけを書き換える（図のデータは変えない）。 */
function showWhole() {
  const pane = document.querySelector(".react-flow")?.getBoundingClientRect();
  const viewportElement = document.querySelector<HTMLElement>(".react-flow__viewport");
  if (pane === undefined || viewportElement === null) throw new Error("キャンバスが無い");
  const zoom = new DOMMatrixReadOnly(getComputedStyle(viewportElement).transform).a;
  const origin = viewportElement.getBoundingClientRect();
  const rects = [
    ...document.querySelectorAll(".react-flow__node, [data-group-id], .react-flow__edge-path"),
  ].map((element) => element.getBoundingClientRect());
  const left = (Math.min(...rects.map((rect) => rect.left)) - origin.left) / zoom;
  const top = (Math.min(...rects.map((rect) => rect.top)) - origin.top) / zoom;
  const width = (Math.max(...rects.map((rect) => rect.right)) - origin.left) / zoom - left;
  const height = (Math.max(...rects.map((rect) => rect.bottom)) - origin.top) / zoom - top;
  const scale = Math.min((pane.width * 0.94) / width, (pane.height * 0.94) / height);
  const x = (pane.width - width * scale) / 2 - left * scale;
  const y = (pane.height - height * scale) / 2 - top * scale;
  viewportElement.style.transform = `translate(${String(x)}px, ${String(y)}px) scale(${String(scale)})`;
}

function toMarkdown(snapshots: readonly Snapshot[]): string {
  const header =
    "| 題材 | 幅 | 高さ | 縦横比（幅÷高さ） | fit view の倍率 | ノード | 枠 | 矢印 | 交差 | ノードの上を通る | 斜め・曲がった矢印 | 軸からの傾きの平均（度） | 曲がりの平均（px） |\n" +
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |\n";
  const rows = snapshots.map((snapshot) =>
    [
      snapshot.file.replace(/\.mmd$/u, ""),
      snapshot.width,
      snapshot.height,
      snapshot.aspect,
      snapshot.zoom,
      snapshot.nodes,
      snapshot.groups,
      snapshot.edges,
      snapshot.crossings,
      snapshot.edgeThroughNode,
      snapshot.slantedOrCurvedEdges,
      snapshot.meanAxisTilt,
      snapshot.meanDeviation,
    ].join(" | "),
  );
  return `${header}${rows.map((row) => `| ${row} |`).join("\n")}\n`;
}

await main();
