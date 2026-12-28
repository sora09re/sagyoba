import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../entities/studio-file";
import { chooseFileAction } from "./file-list/file-menu-ui-driver";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

const repository = createIndexedDbFileRepository();
let cleanup = () => {};

beforeEach(async () => {
  localStorage.clear();
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
  renderStudio();
});

function renderStudio() {
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <StudioPage />
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
}

afterEach(() => {
  cleanup();
});

async function createDiagram(type: string, title: string) {
  await page.getByRole("button", { name: "新規作成", exact: true }).click();
  await page.getByRole("radio", { name: type, exact: true }).click();
  await page.getByRole("textbox", { name: "タイトル" }).fill(title);
  await page.getByRole("button", { name: "作成", exact: true }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
}

const readWidth = (name: string) =>
  Math.round(document.querySelector(`[data-pane=${name}]`)?.getBoundingClientRect().width ?? 0);
const readTotal = () =>
  Math.round(document.querySelector(".canvas-panes")?.getBoundingClientRect().width ?? 0);
const edge = () => page.getByRole("button", { name: "左右の幅を変える" });

/** 実際のマウスと同じく、境目をつかんで引く。 */
function drag(distance: number) {
  const element = edge().element();
  if (!(element instanceof HTMLElement)) throw new TypeError("no edge");
  const x = element.getBoundingClientRect().left + 4;
  element.setPointerCapture = () => {};
  for (const [type, clientX] of [
    ["pointerdown", x],
    ["pointermove", x + distance],
    ["pointerup", x + distance],
  ] as const) {
    element.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, clientX }));
  }
}

it("resizes the two sides by dragging the edge between them, and remembers it", async () => {
  await createDiagram("フローチャート", "右の図");
  await createDiagram("カンバン", "左の看板");
  await expect.element(edge()).not.toBeInTheDocument();
  await chooseFileAction("右の図", "右に並べて開く");
  await expect.element(edge()).toBeVisible();
  const total = readTotal();
  const half = Math.round(total / 2);
  await expect.poll(() => readWidth("main")).toBe(half);

  // 右を大きくして、左を縮める。
  drag(-150);
  await expect.poll(() => readWidth("main")).toBe(half - 150);
  expect(readWidth("main") + readWidth("side")).toBe(total);

  // 開き直しても、同じ幅で出る。
  cleanup();
  renderStudio();
  await expect.element(edge()).toBeVisible();
  await expect.poll(() => readWidth("main")).toBe(half - 150);

  // どちらも、読める幅は残す。
  drag(-2000);
  await expect.poll(() => readWidth("main")).toBe(280);
  drag(3000);
  await expect.poll(() => readWidth("side")).toBe(280);

  await edge().dblClick({ position: { x: 6, y: 200 } });
  await expect.poll(() => readWidth("main")).toBe(half);
  edge().element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(() => readWidth("main")).toBe(half + 20);

  await page.getByRole("button", { name: "右の「右の図」を閉じる" }).click();
  await expect.element(edge()).not.toBeInTheDocument();
  await expect.poll(() => readWidth("main")).toBe(readTotal());
});
