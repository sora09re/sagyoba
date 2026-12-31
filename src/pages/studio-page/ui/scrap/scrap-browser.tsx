import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  editNoteDocument,
  scrapTemplate,
  type MarkdownDocument,
} from "../../../../entities/flowchart";
import { parseCommentLog } from "#shared/comment-log.ts";
import { CommentIdSchema, CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import type { Comments } from "../../model/comments/comments";
import { CommentSurfaceHarness } from "../comments/comment-surface-harness";
import { KeepInScrapProvider } from "./keep-in-scrap-provider";
import { ScrapView } from "./scrap-view";
import "@mantine/core/styles.css";
import "../studio-page.css";

const head = "# ぬか漬け\n\n<!-- sagyoba-mode: scrap -->\n";
const scrap = `${head}\n## 2026-01-10 19:20\n\nきゅうりを入れた。\n\n## 2026-01-11 07:45\n\nしょっぱい。\n`;

let cleanup = () => {};
afterEach(() => {
  cleanup();
});

async function render(text: string, log = "") {
  await page.viewport(1200, 800);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const start = vi.fn<Comments["start"]>(() => CommentIdSchema.parse("new"));
  let current: MarkdownDocument = { ...scrapTemplate, text, title: "ぬか漬け" };
  const onEdit = async (edit: (text: string) => string) => {
    await Promise.resolve();
    draw(editNoteDocument(current, edit));
  };
  const draw = (next: MarkdownDocument) => {
    current = next;
    root.render(
      <MantineProvider>
        <div className="app-shell" style={{ display: "grid", height: 700 }}>
          <KeepInScrapProvider file={current} onEdit={onEdit}>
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
              <ScrapView document={current} onEdit={onEdit} onOpenFile={() => false} />
            </CommentSurfaceHarness>
          </KeepInScrapProvider>
        </div>
      </MantineProvider>,
    );
  };
  draw(current);
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  await expect.element(page.getByRole("region", { name: "ぬか漬け" })).toBeVisible();
  return { readSaved: () => current.text, start };
}

const input = () => page.getByRole("textbox", { name: "気づいたことを書く" });

it("adds a post with the time at the end, without calling AI", async () => {
  const { readSaved, start } = await render(head);
  await expect
    .element(page.getByText("まだ投稿がありません。短い一言から始められます。"))
    .toBeVisible();
  await expect.element(page.getByRole("button", { name: "投稿" })).toBeDisabled();
  await input().fill("一行目");
  await userEvent.keyboard("{Shift>}{Enter}{/Shift}二行目{Enter}");
  await expect
    .poll(readSaved)
    .toMatch(/scrap -->\n\n## \d{4}-\d{2}-\d{2} \d{2}:\d{2}\n\n一行目\n二行目\n$/u);
  await expect.element(input()).toHaveValue("");
  expect(start).not.toHaveBeenCalled();
});

const countLines = (element: Element) => {
  const range = document.createRange();
  range.selectNodeContents(element);
  return new Set(Array.from(range.getClientRects(), ({ top }) => Math.round(top))).size;
};

it("shows a single line break as it was written", async () => {
  const body = "一行目\n二行目\n\n- 項目\n  - 中の項目\n- 次の項目\n";
  await render(`${head}\n## 2026-01-10 19:20\n\n${body}`);
  const [text] = document.querySelectorAll(".scrap .markdown-body p");
  expect(countLines(text)).toBe(2);
  // 項目のあいだに、空の行は増やさない。
  const [list] = document.querySelectorAll(".scrap .markdown-body ul");
  expect(list.getBoundingClientRect().height).toBeLessThan(120);
});

it("shows the newest post when it opens and after adding one", async () => {
  const many = Array.from({ length: 40 }, (_, index) => `## 2026-01-10 10:${index + 10}\n\n文\n`);
  await render(`${head}\n${many.join("\n")}`);
  const list = page.elementLocator(document.querySelectorAll(".scrap-posts")[0]).element();
  const readRest = () => list.scrollHeight - list.clientHeight - list.scrollTop;
  await expect.poll(readRest).toBeLessThan(2);
  list.scrollTo(0, 0);
  await input().fill("新しい");
  await page.getByRole("button", { name: "投稿" }).click();
  await expect.element(page.getByText("新しい")).toBeVisible();
  await expect.poll(readRest).toBeLessThan(2);
});

it("edits and removes a post from its menu", async () => {
  const { readSaved } = await render(scrap);
  const menu = page.getByRole("button", { name: "「2026-01-11 07:45」の操作" });
  await menu.click();
  await page.getByRole("menuitem", { name: "編集" }).click();
  await page.getByRole("textbox", { name: "投稿の内容" }).fill("やめる");
  await userEvent.keyboard("{Escape}");
  expect(readSaved()).toBe(scrap);
  await menu.click();
  await page.getByRole("menuitem", { name: "編集" }).click();
  await page.getByRole("textbox", { name: "投稿の内容" }).fill("とても塩からい。");
  await page.getByRole("button", { name: "保存" }).click();
  await expect.poll(readSaved).toBe(scrap.replace("しょっぱい。", "とても塩からい。"));
  await menu.click();
  await page.getByRole("menuitem", { name: "削除" }).click();
  await expect.poll(readSaved).toBe(`${head}\n## 2026-01-10 19:20\n\nきゅうりを入れた。\n`);
});

it("comments on a post by its heading", async () => {
  const { start } = await render(scrap);
  await page.getByRole("button", { name: "「2026-01-11 07:45」にコメントする" }).click();
  await userEvent.keyboard("なぜ？{Enter}");
  await expect.poll(() => start.mock.calls.at(0)).toStrictEqual(["2026-01-11 07:45", "なぜ？"]);
});

it("keeps an answer of AI as a post", async () => {
  const log = [
    { by: "user", id: "c", on: "2026-01-11 07:45", text: "次は？" },
    { by: "ai", name: "Aoi", reply: "c", text: "半分の時間で試します。" },
  ];
  const { readSaved } = await render(scrap, log.map((line) => JSON.stringify(line)).join("\n"));
  const post = page.getByRole("listitem", { name: "2026-01-11 07:45" });
  await post.getByRole("button", { name: /のコメント（2件/u }).click();
  await page.getByRole("button", { name: "投稿に残す" }).click();
  await expect.poll(readSaved).toMatch(/\n\n\*\*Aoi\*\*\n\n半分の時間で試します。\n$/u);
  await expect.element(page.getByRole("button", { name: "投稿に残しました" })).toBeDisabled();
});
