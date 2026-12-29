import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { renderDiagramImage } from "./diagram-image-export";

const fontSize = 13;
const label = "abcdefghijklmnopqrstuvwxyz";
const narrowFontName = "narrow-test-font";

describe("図の画像の文字の折り返し", () => {
  // ブラウザの拡大率が 100% でないと、写した文字の幅が、写した箱の幅をわずかに超える。
  // テストでは拡大率を変えられないので、画像に入らない細いフォントで、同じ状態を作る。
  beforeEach(async () => {
    const style = document.createElement("style");
    style.id = narrowFontName;
    style.textContent = `@font-face {
      font-family: ${narrowFontName};
      size-adjust: 90%;
      src: local("Arial"), local("Liberation Sans"), local("DejaVu Sans");
    }`;
    document.head.append(style);
    const loaded = await document.fonts.load(`${fontSize}px ${narrowFontName}`);
    if (loaded.length === 0) throw new Error("テストのフォントを読み込めませんでした。");
  });

  afterEach(() => {
    document.querySelector(`#${narrowFontName}`)?.remove();
    document.body.innerHTML = "";
  });

  it("画面で1行の文字を、画像の中で折り返さない", async () => {
    const inkHeight = await measureInkHeight(label, "");

    expect(inkHeight).toBeGreaterThan(fontSize * 0.5);
    expect(inkHeight).toBeLessThan(fontSize * 1.6);
  });

  it("画面で折り返している文字は、画像でも折り返す", async () => {
    const inkHeight = await measureInkHeight(label, "width: 60px");

    expect(inkHeight).toBeGreaterThan(fontSize * 2.5);
  });
});

/** 文字を1つだけ置いた図を画像にし、文字の描かれた高さを、拡大する前の大きさで返す。 */
async function measureInkHeight(text: string, style: string): Promise<number> {
  document.body.innerHTML = `
    <div style="position: relative; width: 600px; height: 200px; --app-canvas-bg: #fff">
      <div class="item" style="position: absolute; padding: 40px; color: #000; font: 600 ${fontSize}px / 1.25 ${narrowFontName}, Arial, sans-serif">
        <span style="display: block; overflow-wrap: anywhere; text-align: center; ${style}"></span>
      </div>
    </div>`;
  const layer = document.body.querySelector<HTMLElement>("div");
  const span = document.body.querySelector("span");
  if (layer === null || span === null) throw new Error("図を用意できませんでした。");
  span.textContent = text;

  const image = await createImageBitmap(await renderDiagramImage({ itemSelector: ".item", layer }));
  const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
  if (context === null) throw new Error("画像を読めませんでした。");
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, image.width, image.height);
  const inkRows: number[] = [];

  for (let y = 0; y < image.height; y += 1) {
    const row = data.subarray(y * image.width * 4, (y + 1) * image.width * 4);
    if (row.some((value, index) => index % 4 === 0 && value < 128)) inkRows.push(y);
  }

  const scale = Math.max(2, globalThis.devicePixelRatio);
  return ((inkRows.at(-1) ?? 0) - (inkRows[0] ?? 0)) / scale;
}
