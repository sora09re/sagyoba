import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { toComments } from "../../model/comments/comments";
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
/** 画面に収まらない長さの会話。 */
const longLog = [
  { by: "user", id: "t", text: "質問" },
  ...Array.from({ length: 30 }, (_, index) => ({ by: "ai", reply: "t", text: `**返事**${index}` })),
]
  .map((line) => `${JSON.stringify(line)}\n`)
  .join("");

function renderChat() {
  const container = document.createElement("div");
  container.style.cssText = "display:grid;height:600px;width:1000px";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <div className="canvas-panes" data-split={false}>
        <div className="canvas-pane">
          <div className="canvas-pane-body">
            <ChatNote
              comments={toComments({
                ais: [],
                interrupted: [],
                canSend: true,
                delayed: [],
                reviewDrafts: [],
                fileName,
                logs: new Map([[fileName, CommentLinesSchema.parse(longLog)]]),
                seenMessages: new Set(),
                unconfirmed: [],
              })}
              title="相談"
            />
          </div>
        </div>
      </div>
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  return container;
}

it("keeps the message form in view below a long chat", async () => {
  const container = renderChat();
  const input = page.getByRole("textbox", { name: "メッセージを書く" });
  await expect.element(input).toBeInTheDocument();
  const { bottom } = container.getBoundingClientRect();
  await expect
    .poll(() => input.element().getBoundingClientRect().bottom)
    .toBeLessThanOrEqual(bottom);
  // 入力欄は下の端に付く。
  const form = container.querySelector(".chat-note-form");
  expect(form?.getBoundingClientRect().bottom).toBeCloseTo(bottom, 0);
});

it("copies one message as it was written", async () => {
  const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  renderChat();
  const message = page.getByRole("listitem").filter({ hasText: "返事29" });
  await message.getByRole("button", { name: "メッセージをコピー" }).click();
  expect(writeText).toHaveBeenCalledExactlyOnceWith("**返事**29");
  await expect.element(message.getByRole("button", { name: "コピーしました。" })).toBeVisible();
  writeText.mockRestore();
});
