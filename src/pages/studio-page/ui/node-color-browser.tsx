import { MantineProvider } from "@mantine/core";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../features/studio-file";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

const repository = createIndexedDbFileRepository();

async function findDiagram(title: string) {
  const summary = (await repository.list()).find((diagram) => diagram.title === title);
  return summary === undefined ? undefined : repository.get(summary.id);
}

async function readColor(title: string) {
  const diagram = await findDiagram(title);
  return diagram?.type === "flowchart" ? diagram.nodes[0].color : "missing";
}

async function removeDiagram(title: string) {
  const diagram = await findDiagram(title);
  if (diagram !== undefined) await repository.delete(diagram.id);
}

function readFill(container: HTMLElement) {
  const outline = container.querySelector(
    '.react-flow__node[data-id="user"] .flow-node-frame-outline',
  );
  return outline === null ? undefined : getComputedStyle(outline).fill;
}

it("paints a node in the chosen color, saves it, and clears it again", async () => {
  await page.viewport(1400, 900);
  const title = `Node color ${crypto.randomUUID()}`;
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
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
      .fill("flowchart LR\n  user[利用者] --> api[API]");
    await page.getByRole("button", { name: "インポート", exact: true }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    const plainFill = readFill(container);

    await page.getByText("利用者", { exact: true }).click();
    await page.getByRole("button", { name: "選んだものを編集する" }).click();
    await expect.element(page.getByRole("radio", { name: "色なし" })).toBeChecked();
    await page.getByRole("radio", { name: "緑", exact: true }).click();
    await expect.element(page.getByRole("radio", { name: "緑", exact: true })).toBeChecked();
    await expect.poll(() => readFill(container)).toBe("rgb(187, 247, 208)");
    await expect.poll(() => readColor(title)).toBe("green");

    await page.getByRole("radio", { name: "色なし" }).click();
    await expect.poll(() => readFill(container)).toBe(plainFill);
    await expect.poll(() => readColor(title)).toBeUndefined();
  } finally {
    root.unmount();
    container.remove();
    await removeDiagram(title);
  }
});
