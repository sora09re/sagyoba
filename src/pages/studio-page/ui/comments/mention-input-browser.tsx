import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { CommentIdSchema, SuggestionSchema, SyncedFileNameSchema } from "#shared/values.ts";
import type { SuggestedMessage } from "../../model/comments/suggested-message";
import { CommentFilesContext } from "../../../../shared/ui/file-links";
import { CommentForm } from "./comment-form";
import "@mantine/core/styles.css";
import "./comments.css";

const files = [
  { name: SyncedFileNameSchema.parse("order.mmd"), title: "注文の流れ" },
  { name: SyncedFileNameSchema.parse("guide.md"), title: "使い方" },
];
const suggested: SuggestedMessage = {
  id: CommentIdSchema.parse("line-2"),
  text: SuggestionSchema.parse("それで進めて"),
};
const send = vi.fn<(text: string) => void>();
const sendLater = vi.fn<(text: string, sendAt: Date) => void>();
let cleanup = () => {};

afterEach(() => {
  cleanup();
  send.mockClear();
  sendLater.mockClear();
});

async function render(suggestion?: SuggestedMessage) {
  const container = document.createElement("div");
  container.style.marginTop = "300px";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <CommentFilesContext value={{ files, linkable: files, openFile: () => true }}>
        <CommentForm
          canSend
          isFocusedWhenShown
          aiNames={["Haru"]}
          label="書く"
          suggestion={suggestion}
          onSend={send}
          onSendLater={sendLater}
        />
      </CommentFilesContext>
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  const input = page.getByRole("textbox", { name: "書く" });
  await expect.element(input).toHaveFocus();
  return input;
}

it("lists the files after the AIs, and puts a link to the chosen file", async () => {
  const input = await render();
  await userEvent.keyboard("これ@");
  await expect.element(page.getByRole("option", { name: "@Haru" })).toBeVisible();
  await expect.element(page.getByRole("option", { name: "使い方 guide.md" })).toBeVisible();
  await userEvent.keyboard("{ArrowDown}{Enter}");
  await expect.element(input).toHaveValue("これ[注文の流れ](order.mmd) ");
  await userEvent.keyboard("を見て{Enter}");
  expect(send).toHaveBeenCalledWith("これ[注文の流れ](order.mmd) を見て");
});

it("finds a file by a part of its title, and chooses it with a press", async () => {
  const input = await render();
  await userEvent.keyboard("@い方");
  await expect.element(page.getByRole("option", { name: "@Haru" })).not.toBeInTheDocument();
  await page.getByRole("option", { name: "使い方 guide.md" }).click();
  await expect.element(input).toHaveValue("[使い方](guide.md) ");
});

it("sends the text after the chosen hours, or at the chosen time", async () => {
  const input = await render();
  const later = page.getByRole("button", { name: "後で送る" });
  await expect.element(later).toBeDisabled();
  await input.fill("進んだか見て");
  await later.click();
  const before = Date.now();
  await page.getByRole("button", { name: "3時間後" }).click();
  await expect.element(input).toHaveValue("");
  expect(sendLater).toHaveBeenCalledWith("進んだか見て", expect.any(Date));
  const delay = Number(sendLater.mock.calls[0]?.[1]) - before;
  expect(Math.round(delay / 60_000)).toBe(180);

  await input.fill("朝に見て");
  await later.click();
  await page.getByLabelText("日時を選ぶ").fill("2099-01-31T09:30");
  await page.getByRole("button", { name: "この日時に送る" }).click();
  expect(sendLater).toHaveBeenLastCalledWith("朝に見て", new Date(2099, 0, 31, 9, 30));
  expect(send).not.toHaveBeenCalled();
});

it("puts in the suggestion with Tab, and sends it only with Enter", async () => {
  const input = await render(suggested);
  await expect.element(input).toHaveAttribute("placeholder", "それで進めて");
  await userEvent.keyboard("{Tab}");
  await expect.element(input).toHaveValue("それで進めて");
  await expect.element(input).toHaveFocus();
  expect(send).not.toHaveBeenCalled();
  await userEvent.keyboard("ください{Enter}");
  expect(send).toHaveBeenCalledWith("それで進めてください");
  await expect.element(input).toHaveValue("");
  await expect.element(input).toHaveAttribute("placeholder", "書く");
});

it("puts in the suggestion with a press", async () => {
  const input = await render(suggested);
  await page.getByRole("button", { name: "候補「それで進めて」を入れる" }).click();
  await expect.element(input).toHaveValue("それで進めて");
  await expect.element(input).toHaveFocus();
});

it("moves the focus with Tab as usual after Escape, or when something is written", async () => {
  const input = await render(suggested);
  await userEvent.keyboard("{Escape}");
  await expect.element(input).toHaveAttribute("placeholder", "書く");
  await userEvent.keyboard("{Tab}");
  await expect.element(input).not.toHaveFocus();
  await expect.element(input).toHaveValue("");

  await input.fill("別のこと");
  await userEvent.keyboard("{Tab}");
  await expect.element(input).not.toHaveFocus();
  await expect.element(input).toHaveValue("別のこと");
});
