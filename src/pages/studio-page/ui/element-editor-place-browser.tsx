import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { sampleFlowchart } from "./flowchart-canvas/sample-flowchart-fixture";
import { readCanvasNodeIds, repository } from "./flowchart-editing-ui-driver";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

let cleanup = () => {};

beforeEach(async () => {
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
});

afterEach(() => {
  cleanup();
});

it.each([900, 640])(
  "keeps the toolbar uncovered by the editor in a height of %ipx",
  async (height) => {
    await page.viewport(1400, height);
    await repository.createFromTemplate({
      template: sampleFlowchart,
      title: "見本のフローチャート",
    });
    const container = document.createElement("div");
    container.style.cssText = `height:${height - 20}px;width:1380px;display:grid`;
    document.body.append(container);
    const root = createRoot(container);
    cleanup = () => {
      root.unmount();
      container.remove();
    };
    root.render(
      <MantineProvider>
        <StudioPage />
      </MantineProvider>,
    );
    await expect.poll(() => readCanvasNodeIds(container)).toHaveLength(4);
    // 吹き出しは箱の左に出るので、箱を右へ寄せて、操作バーの上に来るようにする。
    const pane = page.elementLocator(container.querySelector(".react-flow__pane")!);
    await userEvent.dragAndDrop(pane, pane, {
      sourcePosition: { x: 40, y: 80 },
      targetPosition: { x: 340, y: 80 },
    });
    await page.getByText("見送り", { exact: true }).click();
    await page.getByRole("button", { name: "グループにする", exact: true }).click();
    await page.getByRole("button", { name: "選んだものを編集する" }).click();
    await expect.element(page.getByRole("region", { name: "選んだものの編集" })).toBeVisible();

    const editor = container.querySelector(".element-editor")!;
    const toolbar = container.querySelector(".flow-canvas-toolbar")!;
    await expect
      .poll(() => toolbar.getBoundingClientRect().top - editor.getBoundingClientRect().bottom)
      .toBeGreaterThanOrEqual(0);
    // 吹き出しを開いたまま、続けて元に戻せる。
    await page.getByRole("button", { name: "元に戻す", exact: true }).click();
    await expect.poll(() => container.querySelector(".flow-group-label")).toBeNull();
  },
);
