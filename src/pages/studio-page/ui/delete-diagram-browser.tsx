import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../entities/studio-file";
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

async function deleteFile(title: string) {
  await chooseFileAction(title, "削除");
  await expect.element(page.getByText(`「${title}」を削除しました`)).toBeVisible();
}

const readTitles = async () => (await repository.list()).map((summary) => summary.title).toSorted();
const countPanes = () => document.querySelectorAll(".canvas-pane").length;
const restoreButton = () => page.getByRole("status").getByRole("button", { name: "元に戻す" });

it("restores deleted diagrams from the newest one, with the same contents", async () => {
  await createDiagram("フローチャート", "消す図A");
  await createDiagram("クラス図", "消す図B");
  const summaries = await repository.list();
  const before = await Promise.all(summaries.map((summary) => repository.get(summary.id)));

  await deleteFile("消す図A");
  await deleteFile("消す図B");
  await expect.poll(readTitles).toEqual([]);

  await restoreButton().click();
  await expect.element(page.getByText("「消す図A」を削除しました")).toBeVisible();
  await expect.poll(readTitles).toEqual(["消す図B"]);
  // 開いていた図を戻したら、また開く。
  await expect
    .poll(() => document.querySelector(".diagram-list-item-selected")?.textContent)
    .toContain("消す図B");

  await restoreButton().click();
  await expect.poll(readTitles).toEqual(["消す図A", "消す図B"]);
  await expect.element(page.getByText(/を削除しました$/u)).not.toBeInTheDocument();
  const after = await Promise.all(summaries.map((summary) => repository.get(summary.id)));
  // 保存し直すので、更新日時だけは新しくなる。
  const withoutTime = (studioFiles: typeof before) =>
    studioFiles.map((diagram) => Object.assign({}, diagram, { updatedAt: "" }));
  expect(withoutTime(after)).toEqual(withoutTime(before));
});

it("closes the notice after a while", { timeout: 20_000 }, async () => {
  await createDiagram("フローチャート", "消す図");
  await deleteFile("消す図");
  await expect
    .element(page.getByText("「消す図」を削除しました"), { timeout: 12_000 })
    .not.toBeInTheDocument();
  await expect.poll(readTitles).toEqual([]);
});

it("closes the notice with its button", async () => {
  await createDiagram("フローチャート", "消す図");
  await deleteFile("消す図");
  await page.getByRole("button", { name: "通知を閉じる" }).click();
  await expect.element(page.getByText("「消す図」を削除しました")).not.toBeInTheDocument();
  await expect.poll(readTitles).toEqual([]);
});

it("closes the diagram on the right when it is deleted, and restores it there", async () => {
  await createDiagram("フローチャート", "右の図");
  await createDiagram("フローチャート", "左の図");
  await chooseFileAction("右の図", "右に並べて開く");
  await expect.poll(countPanes).toBe(2);

  await deleteFile("右の図");
  await expect.poll(countPanes).toBe(1);
  await expect.poll(readTitles).toEqual(["左の図"]);
  expect(document.querySelector(".diagram-list-item-selected")?.textContent).toContain("左の図");

  await restoreButton().click();
  await expect.poll(countPanes).toBe(2);
  await expect.poll(readTitles).toEqual(["右の図", "左の図"].toSorted());
});
