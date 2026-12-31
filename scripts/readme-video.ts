/**
 * readme.md の先頭に載せる動画を docs/media/ に作り直す。ffmpeg が要る。
 *
 *   pnpm build && pnpm build:cli && node scripts/readme-video.ts
 *
 * - GIF は readme 用、MP4 は記事や SNS に載せる用。
 * - 画面は本物で、AI の返事と図の直しは、AI がするのと同じようにスクリプトがファイルへ書く。
 */
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { appendFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chromium, type Locator, type Page } from "playwright";
import { forEachInOrder } from "../shared/in-order.ts";
import { executablePath, readUrl, root, runCli, waitForThread } from "./readme-cli.ts";
import { samples, type Sample } from "./readme-samples.ts";

const media = path.join(root, "docs/media");

const browser = await chromium.launch({ executablePath });
try {
  await mkdir(media, { recursive: true });
  // 同時に撮るとコマ数が落ちるので、1つずつ撮る。
  await forEachInOrder([...samples.entries()], async ([index, sample]) => {
    await recordSample(sample, 4794 + index);
  });
} finally {
  await browser.close();
}

async function recordSample(sample: Sample, port: number) {
  const home = await mkdtemp(path.join(os.tmpdir(), "sagyoba-video-"));
  const folder = path.join(home, "my-app/diagrams");
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, sample.diagramFile), sample.before);
  await writeFile(path.join(folder, sample.boardFile), sample.board);
  const cli = runCli(home, folder, "--port", String(port), "--no-open");
  const context = await browser.newContext({
    colorScheme: "light",
    deviceScaleFactor: 1.5,
    locale: sample.locale,
    viewport: { height: 680, width: 1200 },
  });
  let waiting: ReturnType<typeof runCli> | undefined;
  try {
    const page = await context.newPage();
    await page.addInitScript(showPointer);
    await page.goto(await readUrl(cli.stdout));
    waiting = runCli(home, "wait", folder, "--name", "Claude");
    await page.locator(`.diagram-list-item[data-file="${sample.diagramFile}"]`).click();
    await page.mouse.move(760, 560);
    await page.waitForTimeout(2000);
    const recording = startRecording(page, home);
    await ask(page, sample);
    await answer(page, folder, sample);
    waiting?.kill("SIGINT");
    waiting = runCli(home, "wait", folder, "--name", "Claude");
    await page.waitForTimeout(4500);
    await encode(await recording.stop(), home, sample.name);
  } finally {
    waiting?.kill("SIGINT");
    await context.close();
    const exited = once(cli, "exit");
    cli.kill("SIGINT");
    await exited;
    await rm(home, { force: true, recursive: true });
  }
}

async function ask(page: Page, sample: Sample) {
  await page.waitForTimeout(1200);
  await press(page, page.getByRole("button", { exact: true, name: sample.commentButton }));
  await press(page, page.locator('.react-flow__node[data-id="pay"]'));
  await page
    .getByRole("textbox", { name: sample.commentBox })
    .pressSequentially(sample.question, { delay: sample.name === "ja" ? 90 : 45 });
  await page.waitForTimeout(700);
  await page.keyboard.press("Enter");
}

async function answer(page: Page, folder: string, sample: Sample) {
  const log = path.join(folder, `.sagyoba/comments/${sample.diagramFile}.jsonl`);
  const thread = await waitForThread(page, log);
  const write = (line: object) =>
    appendFile(
      log,
      `${JSON.stringify({ at: new Date().toISOString(), by: "ai", name: "Claude", ...line })}\n`,
    );
  await page.waitForTimeout(700);
  await write({ read: thread });
  await page.waitForTimeout(2000);
  await writeFile(path.join(folder, sample.diagramFile), sample.after);
  await page.locator('.react-flow__node[data-id="retry"]').waitFor();
  await page.waitForTimeout(1200);
  await write({ reply: thread, text: sample.answer });
  await page.getByText(sample.answer).first().waitFor();
}

/** ポインターが動くのを見せてから押す。 */
async function press(page: Page, target: Locator) {
  const box = await target.boundingBox();
  if (box === null) throw new Error("押す所が見つかりませんでした");
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y, { steps: 40 });
  await page.waitForTimeout(400);
  await page.mouse.click(x, y);
  await page.waitForTimeout(600);
}

/** 画面の写真にはポインターが写らないので、代わりの絵を置く。 */
function showPointer() {
  addEventListener("DOMContentLoaded", () => {
    const pointer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    pointer.setAttribute("viewBox", "0 0 24 24");
    pointer.style.cssText =
      "position:fixed;left:0;top:0;width:28px;height:28px;z-index:99999;pointer-events:none";
    const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
    shape.setAttribute("d", "M3 2l7 18 2.5-7.5L20 10z");
    shape.setAttribute("fill", "#111");
    shape.setAttribute("stroke", "#fff");
    shape.setAttribute("stroke-width", "1.5");
    pointer.append(shape);
    document.documentElement.append(pointer);
    addEventListener(
      "mousemove",
      (event) => {
        pointer.style.transform = `translate(${event.clientX - 3}px, ${event.clientY - 2}px)`;
      },
      true,
    );
  });
}

type Frame = { readonly at: number; readonly file: string };

/** 撮れた時刻といっしょに画面を撮り続ける。 */
function startRecording(page: Page, folder: string) {
  const frames: Frame[] = [];
  let recording = true;
  const capture = async (): Promise<void> => {
    if (!recording) return;
    const file = path.join(folder, `frame-${frames.length}.png`);
    const at = Date.now();
    await page.screenshot({ caret: "initial", path: file });
    frames.push({ at, file });
    return capture();
  };
  const finished = capture();
  return {
    async stop() {
      recording = false;
      await finished;
      return frames;
    },
  };
}

async function encode(frames: readonly Frame[], folder: string, name: string) {
  const list = path.join(folder, "frames.txt");
  const lines = frames.map(({ at, file }, index) => {
    const next = frames[index + 1]?.at ?? at + 100;
    return `file '${file}'\nduration ${(next - at) / 1000}`;
  });
  await writeFile(list, `${lines.join("\n")}\n`);
  const input = ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list];
  const palette = "split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=none";
  execFileSync("ffmpeg", [
    ...input,
    "-vf",
    `fps=12,scale=1200:-1:flags=lanczos,${palette}`,
    path.join(media, `demo-${name}.gif`),
  ]);
  execFileSync("ffmpeg", [
    ...input,
    ..."-vf fps=30,format=yuv420p -c:v libx264 -crf 20 -movflags +faststart".split(" "),
    path.join(media, `demo-${name}.mp4`),
  ]);
  process.stdout.write(`demo-${name}: ${frames.length} コマ\n`);
}
