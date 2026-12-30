import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  editKanbanDocument,
  kanbanTemplate,
  type MarkdownDocument,
} from "../../../../entities/flowchart";
import { parseCommentLog } from "#shared/comment-log.ts";
import { CommentIdSchema, CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import type { Comments } from "../../model/comments/comments";
import { CommentSurfaceHarness } from "../comments/comment-surface-harness";
import { KanbanBoard } from "./kanban-board";
import "@mantine/core/styles.css";
import "../studio-page.css";

const mark = "<!-- sagyoba-mode: kanban -->";
const board = `# 開発\n\n${mark}\n\n## 未着手\n\n- [ ] 検索\n  速くする\n- [ ] 画面\n\n## 作業中\n\n## 完了\n\n- [x] 公開\n`;

let cleanup = () => {};
afterEach(() => {
  cleanup();
});

async function render(text: string, log = "") {
  await page.viewport(1200, 800);
  const container = document.createElement("div");
  container.style.cssText = "display:grid;height:700px;width:1100px";
  document.body.append(container);
  const root = createRoot(container);
  const start = vi.fn<Comments["start"]>(() => CommentIdSchema.parse("new"));
  let current: MarkdownDocument = { ...kanbanTemplate, text, title: "開発" };
  const draw = (next: MarkdownDocument) => {
    current = next;
    root.render(
      <MantineProvider>
        <div className="app-shell" style={{ display: "grid", height: 700 }}>
          <CommentSurfaceHarness
            comments={{
              ...parseCommentLog(CommentLinesSchema.parse(log)),
              ais: [],
              interrupted: [],
              resume: () => {},
              aiNames: [],
              knownAiNames: [],
              canSend: true,
              confirm: () => {},
              fileName: SyncedFileNameSchema.parse("a.md"),
              findFirstToRead: () => 0,
              markSeen: () => {},
              reply: () => {},
              setDeleted: () => {},
              setReaction: () => {},
              setResolved: () => {},
              start,
              unconfirmed: [],
              changeDelayed: () => {},
              delayed: [],
              sendLater: () => {},
              unreadThreads: [],
            }}
            diagram={current}
          >
            <KanbanBoard
              document={current}
              onEdit={async (edit) => {
                await Promise.resolve();
                draw(editKanbanDocument(current, edit));
              }}
              onOpenFile={() => false}
            />
          </CommentSurfaceHarness>
        </div>
      </MantineProvider>,
    );
  };
  draw(current);
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  await expect.element(page.getByRole("region", { name: "未着手" })).toBeVisible();
  /** AI がファイルを書き換えたときのように、画面の外から変える。 */
  const change = (next: string) => {
    draw({ ...current, text: next });
  };
  return { change, readSaved: () => current.text, start };
}

const findCard = (title: string) =>
  page.elementLocator(document.querySelector(`[data-card-id="${title}#0"]`) ?? document.body);

it("moves a card with its note by dragging", async () => {
  const { readSaved } = await render(board);
  await userEvent.dragAndDrop(findCard("検索"), page.getByRole("region", { name: "作業中" }));
  const moved = board
    .replace("- [ ] 検索\n  速くする\n", "")
    .replace("## 作業中\n", "## 作業中\n\n- [ ] 検索\n  速くする\n");
  await expect.poll(readSaved).toBe(moved);
  // カードの上半分で離すと、そのカードの前に入る。
  await userEvent.dragAndDrop(findCard("公開"), findCard("画面"), {
    targetPosition: { x: 40, y: 4 },
  });
  await expect.poll(readSaved).toContain("## 未着手\n\n- [x] 公開\n- [ ] 画面\n");
  expect(document.querySelector("[data-drop=true], [data-dragged=true]")).toBeNull();
});

it("moves a card from its menu with the keyboard, and keeps the focus on it", async () => {
  const { readSaved } = await render(board);
  const menu = page.getByRole("button", { name: "「検索」の操作" });
  menu.element().focus();
  await userEvent.keyboard("{Enter}");
  await page.getByRole("menuitem", { name: "次の列へ" }).click();
  await expect.poll(readSaved).toContain("## 作業中\n\n- [ ] 検索\n  速くする\n");
  await expect.element(menu).toHaveFocus();
  await menu.click();
  await expect.element(page.getByRole("menuitem", { name: "上へ" })).toBeDisabled();
});

const reordered = `# 開発\n\n${mark}\n\n## 作業中\n\n## 完了\n\n- [x] 公開\n\n## 未着手\n\n- [ ] 検索\n  速くする\n- [ ] 画面\n`;
const findColumn = (title: string) => page.getByRole("region", { name: title });
const findTitle = (title: string) => page.getByRole("button", { exact: true, name: title });

it("moves a column with its cards by dragging its header", async () => {
  const { readSaved } = await render(board);
  // 右半分で離すと、その列の後ろに入る。
  await userEvent.dragAndDrop(findTitle("未着手"), findColumn("完了"), {
    targetPosition: { x: 260, y: 40 },
  });
  await expect.poll(readSaved).toBe(reordered);
  // 左半分で離すと、その列の前に入る。
  await userEvent.dragAndDrop(findTitle("未着手"), findColumn("作業中"), {
    targetPosition: { x: 20, y: 40 },
  });
  await expect.poll(readSaved).toBe(board);
  expect(document.querySelector("[data-drop-side], .kanban-column[data-dragged=true]")).toBeNull();
});

it("moves a column from its menu, and keeps the focus on it", async () => {
  const { readSaved } = await render(board);
  const menu = page.getByRole("button", { name: "列「作業中」の操作" });
  const moveRight = page.getByRole("menuitem", { name: "右へ" });
  await menu.click();
  await moveRight.click();
  await expect.poll(readSaved).toContain("- [x] 公開\n\n## 作業中\n");
  await expect.element(menu).toHaveFocus();
  await expect.element(moveRight).not.toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  await expect.element(moveRight).toBeDisabled();
});

it("adds, edits, checks and removes cards", async () => {
  const { readSaved } = await render(board);
  await page.getByRole("button", { name: "「作業中」にカードを追加" }).click();
  await userEvent.keyboard("一つ目{Shift>}{Enter}{/Shift}メモ{Enter}二つ目{Enter}{Escape}");
  await expect
    .poll(readSaved)
    .toContain("## 作業中\n\n- [ ] 一つ目\n  メモ\n- [ ] 二つ目\n\n## 完了");
  await expect.element(page.getByRole("textbox")).not.toBeInTheDocument();

  await userEvent.dblClick(page.getByText("二つ目"));
  await userEvent.keyboard("目{Enter}");
  await expect.poll(readSaved).toContain("- [ ] 二つ目目\n");
  await page.getByRole("checkbox", { name: "「二つ目目」を完了にする" }).click();
  await expect.poll(readSaved).toContain("- [x] 二つ目目\n");

  await page.getByRole("button", { name: "「二つ目目」の操作" }).click();
  await page.getByRole("menuitem", { name: "削除" }).click();
  await expect.poll(readSaved).not.toContain("二つ目");
});

it("adds, renames and removes columns", async () => {
  const { readSaved } = await render(board);
  await page.getByRole("button", { name: "列を追加" }).click();
  await userEvent.keyboard("保留{Enter}");
  await expect.poll(readSaved).toBe(`${board}\n## 保留\n`);
  await userEvent.dblClick(page.getByRole("button", { exact: true, name: "保留" }));
  await userEvent.keyboard("延期{Enter}");
  await expect.poll(readSaved).toBe(`${board}\n## 延期\n`);
  await expect
    .element(page.getByRole("button", { name: "列「未着手」を削除" }))
    .not.toBeInTheDocument();
  await page.getByRole("button", { name: "列「延期」を削除" }).click();
  await expect.poll(readSaved).toBe(board);
});

it("comments on a card, and shows the comment of AI on it", async () => {
  const quoted = '{"by":"ai","on":{"quote":"- [ ] 画面"},"text":"どの画面？"}\n';
  const { start } = await render(board, quoted);
  const pin = page.getByRole("button", { name: /のコメント（1件/u });
  await expect.element(pin).toBeVisible();
  await pin.click();
  await expect.element(page.getByRole("region", { name: /^コメント: /u })).toBeVisible();
  await page.getByRole("button", { name: "「検索」にコメントする" }).click();
  await userEvent.keyboard("お願い{Enter}");
  await expect.poll(() => start.mock.calls).toEqual([["検索", "お願い"]]);
});

const readFlying = () =>
  [...document.querySelectorAll<HTMLElement>("[data-flying-card-id]")].map(
    ({ dataset }) => dataset.flyingCardId,
  );
const countGlows = (id: string) =>
  document
    .querySelector(`[data-card-id="${id}"]`)
    ?.getAnimations()
    .filter(({ effect }) => effect?.getTiming().iterations === 4).length;

it("shows where a card goes when the file changes, and highlights only that card", async () => {
  const { change } = await render(board);
  const from = findCard("検索").element().getBoundingClientRect();
  change(
    board
      .replace("- [ ] 検索\n  速くする\n", "")
      .replace("## 作業中\n", "## 作業中\n\n- [ ] 検索\n  速くする\n"),
  );
  await expect.poll(readFlying).toEqual(["検索#0"]);
  const copy = document.querySelector("[data-flying-card-id]");
  expect(copy?.getBoundingClientRect().x).toBeLessThan(
    findCard("検索").element().getBoundingClientRect().x,
  );
  expect(copy?.getBoundingClientRect().x).toBeGreaterThanOrEqual(from.x - 1);
  expect(countGlows("検索#0")).toBe(1);
  expect(countGlows("画面#0")).toBe(0);
  await expect.poll(readFlying).toEqual([]);
  expect(getComputedStyle(findCard("検索").element()).opacity).toBe("1");
});

it("does not replay a card that the person dropped, nor highlight it", async () => {
  await render(board);
  const flights = vi.fn<() => void>();
  const observer = new MutationObserver(flights);
  for (const layer of document.querySelectorAll(".kanban-flights")) {
    observer.observe(layer, { childList: true });
  }
  await userEvent.dragAndDrop(findCard("検索"), page.getByRole("region", { name: "作業中" }));
  await expect
    .poll(() => document.querySelector('[aria-label="作業中"] [data-card-id="検索#0"]'))
    .not.toBeNull();
  expect(countGlows("検索#0")).toBe(0);
  observer.disconnect();
  expect(flights).not.toHaveBeenCalled();
});

it("fades out a removed card, and leaves nothing behind", async () => {
  const { change } = await render(board);
  change(board.replace("- [ ] 画面\n", ""));
  await expect.poll(() => document.querySelector(".kanban-flights")?.textContent).toBe("画面");
  await expect.poll(() => document.querySelector(".kanban-flights")?.childElementCount).toBe(0);
});

it("scrolls the pin together with its card, without waiting for the next frame", async () => {
  const columns = Array.from({ length: 6 }, (_, index) => `## 列${index}\n`).join("\n");
  await render(`${board}\n${columns}`, '{"by":"ai","id":"t","on":"画面","text":"どの画面？"}\n');
  const pin = page.getByRole("button", { name: /^画面のコメント/u });
  // 会話を開いているあいだは、吹き出しが毎フレーム位置を合わせている。
  await pin.click();
  const readGap = () => {
    const card = findCard("画面").element().getBoundingClientRect();
    const { left, top } = pin.element().getBoundingClientRect();
    return [left - card.left, top - card.top, left];
  };
  const scroller = document.querySelector(".kanban-columns");
  scroller?.scrollTo(0, 0);
  const [x, y, left] = readGap();
  scroller?.scrollBy(120, 0);
  expect(scroller?.scrollLeft).toBe(120);
  expect(readGap()).toEqual([x, y, left - 120]);
});
