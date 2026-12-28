import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, onTestFinished } from "vite-plus/test";
import { cdp, page } from "vite-plus/test/browser/context";
import { createAnswerStore } from "../../model/file-sync/answer-store";
import { HtmlDocumentView } from "./html-document-view";
import "@mantine/core/styles.css";
import "../studio-page.css";

type Scheme = "dark" | "light";
type Color = readonly [red: number, green: number, blue: number];

const answers = { fileName: undefined, store: createAnswerStore(() => false) };
const white: Color = [255, 255, 255];
let cleanup = () => {};
let show = (_html: string, _scheme: Scheme) => {};

beforeEach(async () => {
  await page.viewport(800, 600);
  // Playwright が決めた配色は、枠の color-scheme より強い。外して、本物のブラウザと同じにする。
  await cdp().send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-color-scheme", value: "" }],
  });
  const container = document.createElement("div");
  container.style.cssText = "position:fixed;inset:0";
  document.body.append(container);
  const root = createRoot(container);
  show = (html, scheme) => {
    root.render(
      <MantineProvider forceColorScheme={scheme}>
        <HtmlDocumentView
          answers={answers}
          document={{
            createdAt: "",
            id: "html-1",
            text: `<!doctype html>${html}`,
            title: "PR の説明",
            type: "html",
            updatedAt: "",
          }}
          onOpenFile={() => false}
        />
      </MantineProvider>,
    );
  };
  cleanup = () => {
    root.unmount();
    container.remove();
  };
});

afterEach(() => {
  cleanup();
});

function getFrame(): HTMLIFrameElement {
  const frame = document.querySelector<HTMLIFrameElement>(".html-document iframe");
  if (frame === null) throw new Error("枠がありません。");
  return frame;
}

async function readPixel(x: number, y: number): Promise<Color> {
  const shot = await page.screenshot({ base64: true, save: false });
  const image = await createImageBitmap(
    await (await fetch(`data:image/png;base64,${shot}`)).blob(),
  );
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("画像を読めません。");
  context.drawImage(image, 0, 0);
  const place = getFrame().getBoundingClientRect();
  const [red, green, blue] = context.getImageData(place.x + x, place.y + y, 1, 1).data;
  return [red, green, blue];
}

const readBackground = () => readPixel(600, 400);
const isDark = (color: Color) => Math.max(...color) < 80;
const isLight = (color: Color) => Math.min(...color) > 175;

function recordVisibilityAtLoad(): readonly string[] {
  const visibilities: string[] = [];
  const read = ({ target }: Event) => {
    if (target instanceof HTMLIFrameElement) {
      visibilities.push(getComputedStyle(target).visibility);
    }
  };
  document.addEventListener("load", read, true);
  onTestFinished(() => {
    document.removeEventListener("load", read, true);
  });
  return visibilities;
}

function toPng(paint: (context: CanvasRenderingContext2D) => void): string {
  const canvas = document.createElement("canvas");
  canvas.width = 100;
  canvas.height = 100;
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("画像を作れません。");
  paint(context);
  return canvas.toDataURL();
}

it.each([
  ["no colors", "<p>本文</p>"],
  ["a white background", "<style>body { background: #fff; color: #111 }</style>"],
  ["an oklch() background", "<style>html { background: oklch(97% 0.01 250) }</style>"],
  ["a light gradient", "<style>body { background: linear-gradient(#fff, #eef) }</style>"],
])("darkens a light page with %s in the dark theme", async (_name, html) => {
  show(html, "dark");
  await expect.poll(readBackground).toSatisfy(isDark);
});

it("keeps red and green apart on a darkened page", async () => {
  show(
    `<style>body { margin: 0 } div { height: 100px }</style>
<div style="background: #ffd7d5"></div><div style="background: #ccffd8"></div>`,
    "dark",
  );
  await expect.poll(readBackground).toSatisfy(isDark);
  const [removedRed, removedGreen] = await readPixel(50, 50);
  expect(removedRed).toBeGreaterThan(removedGreen);
  const [addedRed, addedGreen] = await readPixel(50, 150);
  expect(addedGreen).toBeGreaterThan(addedRed);
});

it.each([
  [
    "its own dark style",
    `<style>body { background: #fff } @media (prefers-color-scheme: dark) { body { background: rgb(10 20 60) } }</style>`,
    [10, 20, 60],
  ],
  [
    "a dark gradient and light text",
    "<style>body { background: linear-gradient(rgb(10 20 60), rgb(10 20 60)); color: #eee }</style>",
    [10, 20, 60],
  ],
  ["the color-scheme meta tag", '<meta name="color-scheme" content="light dark">', [18, 18, 18]],
] as const)("shows a page with %s in its own colors", async (_name, html, color) => {
  show(html, "dark");
  await expect.poll(readBackground).toEqual(color);
});

it("keeps the colors of photos and inverts SVG images with the page", async () => {
  const photo = toPng((context) => {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, 100, 50);
    context.fillStyle = "#000";
    context.fillRect(0, 50, 100, 50);
  });
  const blackLeftClearRight = toPng((context) => {
    context.fillStyle = "#000";
    context.fillRect(0, 0, 50, 100);
  });
  const svg = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#fff"/></svg>')}`;
  show(
    `<style>body { margin: 0 } img, svg { display: block }</style>
<img src="${photo}"><img src="${blackLeftClearRight}"><img src="${svg}">
<svg width="100" height="100"><image href="${photo}" width="100" height="100" /></svg>`,
    "dark",
  );
  await expect.poll(readBackground).toSatisfy(isDark);
  const shown = {
    photoWhiteHalf: await readPixel(50, 25),
    photoBlackHalf: await readPixel(50, 75),
    blackBesideClear: await readPixel(25, 150),
    clearHalf: await readPixel(75, 150),
    whiteSvg: await readPixel(50, 250),
    photoInsideSvg: await readPixel(50, 325),
  };
  expect(shown.photoWhiteHalf).toSatisfy(isLight);
  expect(shown.photoBlackHalf).toSatisfy(isDark);
  expect(shown.blackBesideClear).toSatisfy(isDark);
  expect(shown.clearHalf).toSatisfy(isLight);
  expect(shown.whiteSvg).toSatisfy(isDark);
  expect(shown.photoInsideSvg).toSatisfy(isLight);
});

it("follows the theme without loading the page again", async () => {
  const html = '<style>body { background: #fff }</style><input aria-label="答え">';
  show(html, "light");
  await expect.poll(readBackground).toEqual(white);
  const shown = getFrame().contentDocument;
  show(html, "dark");
  await expect.poll(readBackground).toSatisfy(isDark);
  show(html, "light");
  await expect.poll(readBackground).toEqual(white);
  expect(getFrame().contentDocument).toBe(shown);
});

it("uses the page's own dark style when its colors change slowly", async () => {
  const html = `<style>* { transition: all 0.3s } body { background: #fff }
@media (prefers-color-scheme: dark) { body { background: rgb(10 20 60) } }</style>`;
  show(html, "light");
  await expect.poll(readBackground).toEqual(white);
  show(html, "dark");
  await expect.poll(readBackground).toEqual([10, 20, 60]);
});

it("does not show a light page before it is darkened", async () => {
  const visibilities = recordVisibilityAtLoad();
  show("<style>body { background: #fff }</style>", "dark");
  await expect.poll(readBackground).toSatisfy(isDark);
  expect(visibilities).toEqual(["hidden"]);
});

it.each([
  ["no colors", "<p>本文</p>", white],
  [
    "its own dark style",
    "<style>body { background: rgb(250 240 230) } @media (prefers-color-scheme: dark) { body { background: #000 } }</style>",
    [250, 240, 230],
  ],
  ["a dark background", "<style>body { background: rgb(10 20 60) }</style>", [10, 20, 60]],
] as const)("leaves a page with %s as it is in the light theme", async (_name, html, color) => {
  show(html, "light");
  await expect.poll(readBackground).toEqual(color);
});
