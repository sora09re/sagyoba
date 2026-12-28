import { MantineProvider } from "@mantine/core";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { kanbanTemplate } from "../../../../entities/studio-file";
import type { KanbanEdit } from "../../../../entities/kanban";
import { CardPinsContext } from "../../../../shared/ui/comment-ports";
import { KanbanBoard } from "./kanban-board";
import "@mantine/core/styles.css";
import "../studio-page.css";

const longNote = Array.from({ length: 12 }, (_, index) => `  - 手順${index}`).join("\n");
const longBoard = `# 開発\n\n<!-- sagyoba-mode: kanban -->\n\n## 未着手\n\n- [ ] 検索\n${longNote}\n- [ ] 画面\n`;

let cleanup = () => {};
afterEach(() => {
  cleanup();
});

async function render(toPins?: () => ReactNode) {
  await page.viewport(1200, 800);
  const container = document.createElement("div");
  container.style.cssText = "display:grid;height:700px;width:1100px";
  document.body.append(container);
  const root = createRoot(container);
  const onEdit = vi.fn<(edit: KanbanEdit) => Promise<void>>();
  root.render(
    <MantineProvider>
      <CardPinsContext value={toPins}>
        <KanbanBoard
          document={{ ...kanbanTemplate, text: longBoard, title: "開発" }}
          onEdit={onEdit}
          onOpenFile={() => false}
        />
      </CardPinsContext>
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  await expect.element(page.getByRole("region", { name: "未着手" })).toBeVisible();
  return onEdit;
}

const findCard = (title: string) =>
  page.elementLocator(document.querySelector(`[data-card-id="${title}#0"]`) ?? document.body);
const readHeight = (title: string) => findCard(title).element().getBoundingClientRect().height;

it("keeps every card at the same height, and opens one with a click", async () => {
  const onEdit = await render();
  const closed = readHeight("画面");
  expect(readHeight("検索")).toBe(closed);

  await page.getByText("検索").click();
  // 一度に開かず、途中の高さを通る。
  expect(findCard("検索").element().getAnimations()).toHaveLength(1);
  await expect.poll(() => findCard("検索").element().getAnimations()).toEqual([]);
  const body = document.querySelector('[data-card-id="検索#0"] .kanban-card-body');
  expect(readHeight("検索")).toBeGreaterThan(closed * 2);
  expect(body?.scrollHeight).toBe(body?.clientHeight);
  expect(readHeight("画面")).toBe(closed);

  await page.getByText("検索").click();
  await expect.poll(() => readHeight("検索")).toBe(closed);
  // 短いカードは、押しても高さが変わらない。
  await page.getByText("画面").click();
  expect(readHeight("画面")).toBe(closed);
  expect(onEdit).not.toHaveBeenCalled();
});

it("opens and closes a card from its menu", async () => {
  await render();
  const closed = readHeight("検索");
  const menu = page.getByRole("button", { name: "「検索」の操作" });
  await menu.click();
  await page.getByRole("menuitem", { name: "全文を表示" }).click();
  await expect.poll(() => readHeight("検索")).toBeGreaterThan(closed * 2);
  await menu.click();
  await page.getByRole("menuitem", { name: "たたむ" }).click();
  await expect.poll(() => readHeight("検索")).toBe(closed);
});

it("keeps the comment pin visible on a closed card", async () => {
  await render(() => <button type="button">印</button>);
  const pin = page.getByRole("button", { exact: true, name: "印" }).first();
  const { bottom } = pin.element().getBoundingClientRect();
  expect(bottom).toBeLessThanOrEqual(findCard("検索").element().getBoundingClientRect().bottom);
  await expect.element(pin).toBeVisible();
});
