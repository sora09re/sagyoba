import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import type { CommentImage } from "#shared/comment-images.ts";
import { ImageContentSchema } from "#shared/values.ts";
import { CommentForm } from "./comment-form";
import { CommentImagesContext } from "../../../../shared/ui/file-links";
import { CommentText } from "./comment-text";
import "@mantine/core/styles.css";
import "./comments.css";

const pixel =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const send = vi.fn<(text: string) => void>();
const save = vi.fn<(image: CommentImage) => Promise<boolean>>();
let cleanup = () => {};

afterEach(() => {
  cleanup();
  send.mockReset();
  save.mockReset();
  vi.restoreAllMocks();
});

function render(text = "", content = pixel) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const load = () =>
    Promise.resolve(text.includes("lost") ? undefined : ImageContentSchema.parse(content));
  root.render(
    <MantineProvider>
      <CommentImagesContext value={{ load, save }}>
        <CommentText aiNames={[]} text={text} />
        <CommentForm
          canSend
          isFocusedWhenShown
          aiNames={[]}
          label="書く"
          suggestion={undefined}
          onSend={send}
          onSendLater={() => {}}
        />
      </CommentImagesContext>
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  return page.getByRole("textbox", { name: "書く" });
}

const toFile = (name: string, type = "image/png") =>
  new File([Uint8Array.from(atob(pixel), (character) => character.codePointAt(0) ?? 0)], name, {
    type,
  });

function paste(target: Element, files: readonly File[], text?: string) {
  const clipboardData = new DataTransfer();
  for (const file of files) clipboardData.items.add(file);
  if (text !== undefined) clipboardData.setData("text/plain", text);
  target.dispatchEvent(
    new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }),
  );
}

const drafts = page.getByRole("list", { name: "添付するファイル" }).getByRole("listitem");

it("sends a pasted image without text, and saves only the images that are left", async () => {
  save.mockResolvedValue(true);
  const input = render();
  await expect.element(input).toHaveFocus();
  await expect.element(page.getByRole("button", { exact: true, name: "送る" })).toBeDisabled();
  paste(input.element(), [toFile("a.png"), toFile("b.png")]);
  await expect.element(drafts).toHaveLength(2);
  await page.getByRole("button", { name: "「a.png」を外す" }).click();
  await page.getByRole("button", { exact: true, name: "送る" }).click();
  await vi.waitFor(() => {
    expect(send).toHaveBeenCalledTimes(1);
  });
  expect(save).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0]?.[0]).toBe(
    `![b.png](.sagyoba/images/${String(save.mock.calls[0]?.[0].name)})`,
  );
  await expect.element(drafts).toHaveLength(0);
});

it("adds a dropped image, and refuses other files", async () => {
  const input = render();
  await expect.element(input).toHaveFocus();
  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(toFile("a.png"));
  dataTransfer.items.add(toFile("a.svg", "image/svg+xml"));
  input
    .element()
    .dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer }));
  await expect.element(drafts).toHaveLength(1);
  await expect.element(page.getByRole("alert").getByText(/PNG、JPEG、GIF、WebP/u)).toBeVisible();
});

it("hides the problem when it is closed, when the person writes on, and when the text is sent", async () => {
  const input = render();
  await expect.element(input).toHaveFocus();
  const problem = page.getByRole("alert");
  const refuse = async () => {
    paste(input.element(), [toFile("a.svg", "image/svg+xml")]);
    await expect.element(problem).toBeVisible();
  };
  await refuse();
  await page.getByRole("button", { name: "閉じる" }).click();
  await expect.element(problem).not.toBeInTheDocument();
  await refuse();
  await input.fill("見て");
  await expect.element(problem).not.toBeInTheDocument();
  await refuse();
  await page.getByRole("button", { exact: true, name: "送る" }).click();
  await expect.element(problem).not.toBeInTheDocument();
  expect(send).toHaveBeenCalledWith("見て");
});

it("leaves a paste that has text to the input", async () => {
  const input = render();
  await expect.element(input).toHaveFocus();
  paste(input.element(), [toFile("cells.png")], "表の文");
  paste(input.element(), [toFile("a.png")]);
  await expect.element(drafts).toHaveLength(1);
});

it("keeps the text and the image when the image cannot be saved", async () => {
  save.mockResolvedValue(false);
  const input = render();
  await input.fill("見て");
  paste(input.element(), [toFile("a.png")]);
  await expect.element(drafts).toHaveLength(1);
  await input.click();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("alert").getByText(/保存できませんでした/u)).toBeVisible();
  await expect.element(input).toHaveValue("見て");
  await expect.element(drafts).toHaveLength(1);
  expect(send).not.toHaveBeenCalled();
});

it("shows an attached image, and a larger one when pressed", async () => {
  render("これ\n\n![画面](.sagyoba/images/a.png)");
  await page.getByRole("button", { name: "画像「画面」を大きく見る" }).click();
  await expect.element(page.getByRole("dialog").getByRole("img", { name: "画面" })).toBeVisible();
});

it("tells when the image file is gone", async () => {
  render("![画面](.sagyoba/images/lost.png)");
  await expect.element(page.getByText("画面（ファイルが見つかりません）")).toBeVisible();
});

it("attaches a text file by its extension, and sends it as a link", async () => {
  save.mockResolvedValue(true);
  const input = render();
  await expect.element(input).toHaveFocus();
  paste(input.element(), [toFile("売上.CSV", "application/vnd.ms-excel"), toFile("a.exe", "")]);
  await expect.element(drafts).toHaveLength(1);
  await expect.element(drafts.getByText("売上.CSV")).toBeVisible();
  await page.getByRole("button", { exact: true, name: "送る" }).click();
  await vi.waitFor(() => {
    expect(send).toHaveBeenCalledTimes(1);
  });
  const name = String(save.mock.calls[0]?.[0].name);
  expect(name).toMatch(/\.csv$/u);
  expect(send).toHaveBeenCalledWith(`[売上.CSV](.sagyoba/images/${name})`);
});

it("shows what is in an attached file when pressed, and offers to download it", async () => {
  render("[data.json](.sagyoba/images/a.json)", btoa('{"a":1}'));
  await page.getByRole("button", { name: "data.json" }).click();
  const dialog = page.getByRole("dialog");
  await expect.element(dialog.getByText('{"a":1}')).toBeVisible();
  await expect
    .element(dialog.getByRole("link", { name: "ダウンロード" }))
    .toHaveAttribute("download", "data.json");
});

it("shows an attached PDF in the viewer of the browser, and offers to download it", async () => {
  vi.spyOn(navigator, "pdfViewerEnabled", "get").mockReturnValue(true);
  render("[資料.pdf](.sagyoba/images/a.pdf)", btoa("%PDF-1.4"));
  await page.getByRole("button", { name: "資料.pdf" }).click();
  const dialog = page.getByRole("dialog");
  await expect
    .element(dialog.getByTitle("資料.pdf"))
    .toHaveAttribute("src", expect.stringMatching(/^blob:/u));
  await expect.element(dialog.getByRole("link", { name: "ダウンロード" })).toBeVisible();
});

it("asks to download a PDF when the browser has no viewer for it", async () => {
  vi.spyOn(navigator, "pdfViewerEnabled", "get").mockReturnValue(false);
  render("[資料.pdf](.sagyoba/images/a.pdf)", btoa("%PDF-1.4"));
  await page.getByRole("button", { name: "資料.pdf" }).click();
  const dialog = page.getByRole("dialog");
  await expect.element(dialog.getByText(/ここでは表示できません/u)).toBeVisible();
  await expect.element(dialog.getByTitle("資料.pdf")).not.toBeInTheDocument();
});
