import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../features/studio-file";
import { chooseFileAction } from "./file-list/file-menu-ui-driver";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

const repository = createIndexedDbFileRepository();
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <StudioPage />
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
});

afterEach(() => {
  cleanup();
});

async function createDiagram(type: string, title: string) {
  await page.getByRole("button", { name: "新規作成", exact: true }).click();
  await page.getByRole("radio", { name: type, exact: true }).click();
  await page.getByRole("textbox", { name: "タイトル" }).fill(title);
  await page.getByRole("button", { name: "作成", exact: true }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
}

const readPaneTitles = () =>
  [...document.querySelectorAll(".canvas-pane-title")].map((title) => title.textContent);
const swapButton = () => page.getByRole("button", { name: "左右を入れ替える" });

it("swaps the left and right files with one button, and back again", async () => {
  await createDiagram("フローチャート", "右の図");
  await createDiagram("カンバン", "左の看板");
  await expect.element(swapButton()).not.toBeInTheDocument();
  await chooseFileAction("右の図", "右に並べて開く");
  await expect.poll(readPaneTitles).toEqual(["左の看板", "右の図"]);

  await swapButton().click();
  await expect.poll(readPaneTitles).toEqual(["右の図", "左の看板"]);
  await swapButton().click();
  await expect.poll(readPaneTitles).toEqual(["左の看板", "右の図"]);

  await page.getByRole("button", { name: "右の「右の図」を閉じる" }).click();
  await expect.element(swapButton()).not.toBeInTheDocument();
});

it("closes the left file and keeps only the right one open", async () => {
  await createDiagram("フローチャート", "右の図");
  await createDiagram("カンバン", "左の看板");
  await chooseFileAction("右の図", "右に並べて開く");
  await expect.poll(readPaneTitles).toEqual(["左の看板", "右の図"]);

  await page.getByRole("button", { name: "左の「左の看板」を閉じる" }).click();
  await expect.poll(readPaneTitles).toEqual(["右の図"]);
  await expect.element(swapButton()).not.toBeInTheDocument();
  expect(document.querySelector("[data-pane=main] .react-flow")).not.toBeNull();
  // 閉じただけで、一覧には残る。
  expect(await repository.list()).toHaveLength(2);

  // 残ったものは左にあり、閉じたものをまた右に並べられる。
  await chooseFileAction("左の看板", "右に並べて開く");
  await expect.poll(readPaneTitles).toEqual(["右の図", "左の看板"]);
});
