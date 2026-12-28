import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../entities/studio-file";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

const code = `flowchart LR
  user["利用者"]
  subgraph backend["バックエンド"]
    api["API"]
  end
  user -->|要求| backend`;

const repository = createIndexedDbFileRepository();

async function findDiagram(title: string) {
  const summary = (await repository.list()).find((diagram) => diagram.title === title);
  return summary === undefined ? undefined : repository.get(summary.id);
}

async function removeDiagram(title: string) {
  const diagram = await findDiagram(title);
  if (diagram !== undefined) await repository.delete(diagram.id);
}

it("edits the line from a node to a group in the same way as the other lines", async () => {
  await page.viewport(1400, 900);
  const title = `Group edge ${crypto.randomUUID()}`;
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  const readDiagram = () => findDiagram(title);

  try {
    root.render(
      <MantineProvider>
        <StudioPage />
      </MantineProvider>,
    );
    await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
    await page.getByRole("textbox", { name: "タイトル", exact: true }).fill(title);
    await page.getByRole("textbox", { name: "Mermaid コード", exact: true }).fill(code);
    await page.getByRole("button", { name: "インポート", exact: true }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

    // 線の名前を押すと線を選び、そばに「編集」が出る。
    await page.getByText("要求", { exact: true }).click();
    await page.getByRole("textbox", { name: "接続ラベル", exact: true }).fill("依頼");
    await userEvent.keyboard("{Enter}");
    await expect.poll(readDiagram).toMatchObject({ edges: [{ label: "依頼" }] });

    await page.getByRole("button", { name: "選んだものを編集する" }).click();
    await expect
      .element(page.getByRole("combobox", { name: "接続先", exact: true }))
      .toBeInTheDocument();

    await page.getByRole("button", { name: "接続を削除", exact: true }).first().click();
    await expect.poll(readDiagram).toMatchObject({ edges: [] });
  } finally {
    root.unmount();
    container.remove();
    await removeDiagram(title);
  }
});
