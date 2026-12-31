import { MantineProvider } from "@mantine/core";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { MermaidCodeContext } from "../pane-chrome/mermaid-code-context";
import { DiagramImageButtons } from "./diagram-image-buttons";

const copyButton = page.getByRole("button", { name: "Markdown としてコピー" });
let root: Root | undefined;

afterEach(() => {
  root?.unmount();
  root = undefined;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

it("図の Mermaid を、Markdown のコードブロックでコピーする", async () => {
  const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  renderButtons("flowchart TB\n  A --> B");

  await userEvent.click(copyButton);

  await expect.element(page.getByText("Markdown としてコピーしました")).toBeVisible();
  expect(writeText).toHaveBeenCalledExactlyOnceWith("```mermaid\nflowchart TB\n  A --> B\n```");
});

it("クリップボードに書けないときは、コピーできなかったと伝える", async () => {
  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
  renderButtons("flowchart TB");

  await userEvent.click(copyButton);

  await expect.element(page.getByText("コピーできませんでした")).toBeVisible();
});

it("Mermaid のコードを渡していない画面では、ボタンを出さない", async () => {
  renderButtons();

  await expect.element(page.getByRole("button", { name: "図を PNG で保存" })).toBeVisible();
  await expect.element(copyButton).not.toBeInTheDocument();
});

function renderButtons(mermaidCode?: string) {
  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  root.render(
    <MantineProvider>
      <MermaidCodeContext value={mermaidCode}>
        <DiagramImageButtons resolveSource={vi.fn<() => undefined>()} title="注文" />
      </MermaidCodeContext>
    </MantineProvider>,
  );
}
