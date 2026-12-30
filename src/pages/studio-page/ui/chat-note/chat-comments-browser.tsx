import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  CommentIdSchema,
  CommentLinesSchema,
  SyncedFileNameSchema,
  type CommentLines,
} from "#shared/values.ts";
import type { StudioFile } from "../../../../entities/flowchart";
import { splitChatComments } from "../../model/comments/chat-comments";
import { toComments, type Comments } from "../../model/comments/comments";
import { CommentSurfaceHarness } from "../comments/comment-surface-harness";
import { ChatNote } from "./chat-note";
import "@mantine/core/styles.css";
import "../studio-page.css";

let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1200, 800);
});

afterEach(() => {
  cleanup();
});

const fileName = SyncedFileNameSchema.parse("相談.md");
const talk = [
  { by: "user", id: "talk", text: "在庫は？" },
  { by: "ai", reply: "talk", text: "在庫は**倉庫**で数えます。\n\n在庫は毎晩そろえます。" },
];
const note = {
  by: "user",
  id: "note",
  on: { before: "数えます。", quote: "在庫" },
  text: "毎晩？",
};

const chat: StudioFile = {
  createdAt: "2026-12-27T00:00:00.000Z",
  id: "file:dir:相談.md",
  text: "# 相談\n\n<!-- sagyoba-mode: chat -->\n",
  title: "相談",
  type: "markdown",
  updatedAt: "2026-12-27T00:00:00.000Z",
};

const toLog = (lines: readonly object[]): CommentLines =>
  CommentLinesSchema.parse(lines.map((line) => `${JSON.stringify(line)}\n`).join(""));

function renderChat(lines: readonly object[]) {
  const container = document.createElement("div");
  container.style.cssText = "display:grid;height:600px;width:1000px";
  document.body.append(container);
  const root = createRoot(container);
  const start = vi.fn<Comments["start"]>(() => CommentIdSchema.parse("new"));
  const update = (shown: readonly object[]) => {
    const comments = splitChatComments({
      ...toComments({
        ais: [],
        interrupted: [],
        canSend: true,
        delayed: [],
        fileName,
        logs: new Map([[fileName, toLog(shown)]]),
        reviewDrafts: [],
        seenMessages: new Set(),
        unconfirmed: [],
      }),
      start,
    });
    root.render(
      <MantineProvider>
        <CommentSurfaceHarness comments={comments.notes} diagram={chat}>
          <ChatNote comments={comments.talk} title="相談" />
        </CommentSurfaceHarness>
      </MantineProvider>,
    );
  };
  update(lines);
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  return { container, start, update };
}

const readMarks = () =>
  [...(CSS.highlights.get("commented") ?? [])].filter((range) => range instanceof Range);
const marked = () => readMarks().map(String);

/** 発言の文を選ぶ。 */
async function select(container: HTMLElement, text: string, nth = 0) {
  await expect.poll(() => container.querySelectorAll(".comment-message-text p").length).toBe(3);
  const found = [...container.querySelectorAll(".comment-message-text p")].flatMap((element) => {
    const node = [...element.childNodes].find((child) => child.nodeValue?.includes(text) === true);
    return node === undefined ? [] : [node];
  });
  const node = found[nth];
  const offset = node.nodeValue?.indexOf(text) ?? 0;
  document.getSelection()?.setBaseAndExtent(node, offset, node, offset + text.length);
}

it("starts a comment on the chosen words of a message", async () => {
  const { container, start } = renderChat(talk);
  await select(container, "在庫", 2);
  await page.getByRole("button", { name: "選んだ文にコメントする" }).click();
  await expect.poll(marked).toEqual(["在庫"]);
  await page.getByRole("textbox", { name: "コメントを書く" }).fill("毎晩？");
  await userEvent.keyboard("{Enter}");
  expect(start).toHaveBeenCalledExactlyOnceWith(
    { after: "は毎晩そろえます。", before: "在庫は？ 在庫は倉庫で数えます。 ", quote: "在庫" },
    "毎晩？",
  );
});

it("does not start a comment on the whole chat", async () => {
  const { container } = renderChat(talk);
  await expect.poll(() => container.querySelectorAll(".comment-message").length).toBe(2);
  expect(container.querySelector(".comment-start-button")).toBeNull();
  // 入力欄の外でキーを押す。
  await userEvent.click(page.getByText("在庫は？"));
  await userEvent.keyboard("c");
  expect(container.querySelector(".comment-card")).toBeNull();
});

it("marks the commented words, and opens the comment beside the chat", async () => {
  const { container, update } = renderChat([...talk, note]);
  await expect.poll(marked).toEqual(["在庫"]);
  const list = container.querySelector(".chat-note .comment-messages");
  expect(list?.textContent).not.toContain("毎晩？");
  // 発言が増えても、目印は残る。
  update([...talk, note, { by: "ai", reply: "talk", text: "続き" }]);
  await expect.element(page.getByText("続き")).toBeVisible();
  await expect.poll(marked).toEqual(["在庫"]);
  const [range] = readMarks();
  expect(range.startContainer.nodeValue).toContain("毎晩そろえます");
  const box = range.getBoundingClientRect();
  const area = container.getBoundingClientRect();
  await userEvent.click(container, {
    position: { x: box.x + box.width / 2 - area.x, y: box.y + box.height / 2 - area.y },
  });
  await expect
    .element(page.getByRole("region", { name: "コメント: 「在庫」" }).getByText("毎晩？"))
    .toBeVisible();
  // 会話の入力欄は、そのまま使える。
  await expect.element(page.getByRole("textbox", { name: "メッセージを書く" })).toBeVisible();
});
