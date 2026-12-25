import { MantineProvider } from "@mantine/core";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../entities/flowchart";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

const codeWithUserClearOfGroupEditor = `flowchart TB
  user["利用者"]
  subgraph backend["バックエンド"]
    api["API"]
  end
  user --> api`;

const repository = createIndexedDbFileRepository();

function findPane(container: HTMLElement) {
  const pane = container.querySelector(".react-flow__pane");
  if (pane === null) throw new Error("Missing canvas pane");
  return page.elementLocator(pane);
}

async function removeDiagram(title: string) {
  const summary = (await repository.list()).find((diagram) => diagram.title === title);
  if (summary !== undefined) await repository.delete(summary.id);
}

it("keeps the editor open while the selection moves, and closes it with the selection", async () => {
  await page.viewport(1400, 900);
  const title = `Editor selection ${crypto.randomUUID()}`;
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  const editor = page.getByRole("region", { name: "選んだものの編集" });

  try {
    root.render(
      <StrictMode>
        <MantineProvider>
          <StudioPage />
        </MantineProvider>
      </StrictMode>,
    );
    await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
    await page.getByRole("textbox", { name: "タイトル", exact: true }).fill(title);
    await page
      .getByRole("textbox", { name: "Mermaid コード", exact: true })
      .fill(codeWithUserClearOfGroupEditor);
    await page.getByRole("button", { name: "インポート", exact: true }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

    await page.getByText("利用者", { exact: true }).click();
    await page.getByRole("button", { name: "選んだものを編集する" }).click();
    await expect.element(editor).toBeVisible();

    // 開いたまま、グループ、箱の順に選び直す。一度も閉じずに、選んだものの欄に替わる。
    const opened = editor.element();
    const group = page.getByRole("button", { name: "グループ「バックエンド」", exact: true });
    await group.click();
    await expect.element(group).toHaveAttribute("aria-pressed", "true");
    await expect.element(editor).toHaveAttribute("data-anchor", "backend");
    expect(editor.element()).toBe(opened);

    await page.getByText("利用者", { exact: true }).click();
    await expect.element(editor).toHaveAttribute("data-anchor", "user");
    expect(editor.element()).toBe(opened);

    // 何もない所を押すと閉じ、次に選んだときはボタンから始まる。
    await findPane(container).click({ position: { x: 40, y: 40 } });
    await expect.element(editor).not.toBeInTheDocument();
    await group.click();
    await expect.element(page.getByRole("button", { name: "選んだものを編集する" })).toBeVisible();
    await expect.element(editor).not.toBeInTheDocument();
  } finally {
    root.unmount();
    container.remove();
    await removeDiagram(title);
  }
});
