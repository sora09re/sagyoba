import { MantineProvider } from "@mantine/core";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { StudioPage } from "../studio-page";
import "@mantine/core/styles.css";

let root: Root | undefined;

beforeEach(() => {
  localStorage.clear();
});

afterEach(async () => {
  vi.restoreAllMocks();
  root?.unmount();
  document.body.replaceChildren();
  await page.viewport(1280, 900);
});

async function openStudio(width: number) {
  await page.viewport(width, 900);
  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  root.render(
    <MantineProvider>
      <StudioPage />
    </MantineProvider>,
  );
  await expect.element(page.getByRole("button", { name: /^メニューを/u })).toBeVisible();
}

const readCanvasLeft = () =>
  document.querySelector(".app-canvas-area")?.getBoundingClientRect().left;
const handle = (name: string) => page.getByRole("button", { name, exact: true });
const list = () => page.getByRole("region", { name: "ファイル", exact: true });

const readWidth = () => list().element().getBoundingClientRect().width;

it("opens and closes a panel from the same handle, and remembers it", async () => {
  await openStudio(1280);
  await expect.element(list()).toBeVisible();
  await handle("メニューを隠す").click();
  await expect.element(list()).not.toBeInTheDocument();
  root?.unmount();
  await openStudio(1280);
  await expect.element(handle("メニューを表示")).toBeVisible();
  await handle("メニューを表示").click();
  await expect.element(list()).toBeVisible();
});

it("slides the list out of the window together with the canvas", async () => {
  await openStudio(1280);
  await expect.element(list()).toBeVisible();
  const before = readCanvasLeft();
  await handle("メニューを隠す").click();
  // 動いているあいだも、一覧は残っていて、キーボードでは入れない。
  const slot = document.querySelector<HTMLElement>(".diagrams-slot");
  expect(slot?.inert).toBe(true);
  await expect.element(list()).not.toBeInTheDocument();
  // すき間を残さず、画面の端まで広がる。
  await expect.poll(readCanvasLeft).toBe(0);
  await handle("メニューを表示").click();
  await expect.poll(readCanvasLeft).toBe(before);
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(1280);
});

it("resizes the menu by dragging its edge, and remembers the width", async () => {
  const edge = page.getByRole("button", { name: "メニューの幅を変える" });
  const drag = async (distance: number) => {
    const element = edge.element();
    const { x, y } = element.getBoundingClientRect();
    element.setPointerCapture = () => {};
    for (const [type, clientX] of [
      ["pointerdown", x],
      ["pointermove", x + distance],
      ["pointerup", x + distance],
    ] as const) {
      element.dispatchEvent(
        new PointerEvent(type, { bubbles: true, button: 0, clientX, clientY: y + 20 }),
      );
    }
    await expect.element(edge).toBeVisible();
  };
  await openStudio(1280);
  await expect.poll(readWidth).toBe(252);
  await drag(120);
  await expect.poll(readWidth).toBe(372);
  await expect.poll(readCanvasLeft).toBe(372);

  root?.unmount();
  await openStudio(1280);
  await expect.poll(readWidth).toBe(372);
  await drag(-2000);
  await expect.poll(readWidth).toBe(200);
  await drag(2000);
  await expect.poll(readWidth).toBe(640);
  await page.viewport(1000, 900);
  await handle("メニューを表示").click();
  await expect.poll(readWidth).toBe(500);
  await page.viewport(1280, 900);
  await edge.dblClick({ position: { x: 6, y: 20 } });
  await expect.poll(readWidth).toBe(252);
  edge.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(readWidth).toBe(272);
  await page.viewport(390, 900);
  await expect.element(edge).not.toBeInTheDocument();
});

it("starts with the menu closed at half of a PC screen", async () => {
  await openStudio(960);
  await expect.element(list()).not.toBeInTheDocument();
  expect(document.querySelector(".panel-handle")).toBeNull();
  // 図を開いていなくても、上の帯の左端に出る。
  const menu = handle("メニューを表示");
  expect(menu.element().closest(".canvas-pane-header")).not.toBeNull();
  await menu.click();
  await expect.element(list()).toBeVisible();
  // 開いても、メニューの隣に残っていて、同じボタンで閉じられる。
  await expect.element(handle("メニューを隠す")).toHaveAttribute("aria-expanded", "true");
  await handle("メニューを隠す").click();
  await expect.element(list()).not.toBeInTheDocument();
});

it("keeps the menu button in the header of an open file", async () => {
  await openStudio(960);
  await handle("メニューを表示").click();
  await handle("新規作成").click();
  await page.getByRole("radio", { name: "フローチャート", exact: true }).click();
  await handle("作成").click();
  await expect.element(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
  const first = document.querySelector(".canvas-pane-header")?.firstElementChild;
  expect(first).toBe(handle("メニューを隠す").element());
  await page.viewport(1280, 900);
  await expect.poll(() => document.querySelector(".panel-handle")).not.toBeNull();
  expect(document.querySelector(".panel-menu-button")).toBeNull();
});

it("lays the panel over the canvas on a phone, and closes it outside or with Escape", async () => {
  await openStudio(390);
  await handle("メニューを表示").click();
  await expect.element(list()).toBeVisible();
  await page
    .getByRole("button", { name: "パネルを閉じる" })
    .click({ position: { x: 360, y: 300 } });
  await expect.element(list()).not.toBeInTheDocument();
  await handle("メニューを表示").click();
  await expect.element(list()).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(list()).not.toBeInTheDocument();
  await handle("メニューを表示").click();
  await list().getByRole("button", { name: "メニューを隠す" }).click();
  await expect.element(list()).not.toBeInTheDocument();
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
});

it("edits the selected node in a sheet opened from the bar on a phone", async () => {
  // 指で触る画面として扱わせる。
  const matchMedia = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query) =>
    matchMedia(query.replace("(pointer: coarse)", "(min-width: 0px)")),
  );
  await openStudio(390);
  const shape = page.getByRole("combobox", { name: "ノードの形状" });
  await handle("メニューを表示").click();
  await handle("新規作成").click();
  await page.getByRole("radio", { name: "フローチャート", exact: true }).click();
  await handle("作成").click();
  await handle("追加").click();
  await expect.element(page.getByRole("toolbar", { name: "選んだものの操作" })).toBeVisible();
  await page.getByRole("button", { name: "ほかの操作" }).click();
  await page.getByRole("menuitem", { name: "形などを編集" }).click();
  await shape.click();
  // 選択肢は吹き出しの外に描かれるが、押しても閉じない。
  await page.getByRole("option", { name: "分岐" }).click();
  await expect.element(shape).toHaveValue("分岐");
  await handle("編集を閉じる").click();
  await expect.element(shape).not.toBeInTheDocument();
});
