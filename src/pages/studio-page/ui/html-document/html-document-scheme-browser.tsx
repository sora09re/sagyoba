import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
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

const light: Color = [250, 240, 230];
const dark: Color = [10, 20, 60];
const twoSchemes = `<style>:root { color-scheme: light dark } body { background: rgb(250 240 230) }
@media (prefers-color-scheme: dark) { body { background: rgb(10 20 60) } }</style>`;

it("shows a page in its own scheme for the theme, without loading it again", async () => {
  show(twoSchemes, "light");
  await expect.poll(readBackground).toEqual(light);
  const shown = getFrame().contentDocument;
  show(twoSchemes, "dark");
  await expect.poll(readBackground).toEqual(dark);
  show(twoSchemes, "light");
  await expect.poll(readBackground).toEqual(light);
  expect(getFrame().contentDocument).toBe(shown);
});

it("puts a page that only declares both schemes on a dark background", async () => {
  show('<meta name="color-scheme" content="light dark"><p>本文</p>', "dark");
  await expect.poll(readBackground).toEqual([18, 18, 18]);
});

it("keeps a page without a dark scheme on white in the dark theme", async () => {
  show("<p>本文</p>", "dark");
  await expect
    .poll(() => document.querySelector("iframe")?.contentDocument?.body.textContent)
    .toBe("本文");
  await expect.poll(readBackground).toEqual(white);
});
