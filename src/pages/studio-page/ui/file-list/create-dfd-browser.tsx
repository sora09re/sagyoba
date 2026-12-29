import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../../entities/flowchart";
import { StudioPage } from "../studio-page";
import "@mantine/core/styles.css";
import "../studio-page.css";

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
  await page.getByRole("button", { name: "新規作成", exact: true }).click();
  await page.getByRole("radio", { name: "DFD（データフロー図）", exact: true }).click();
  await page.getByRole("button", { name: "作成", exact: true }).click();
});

afterEach(() => {
  cleanup();
});

async function readNewestNode() {
  const [summary] = await repository.list();
  const diagram = summary === undefined ? undefined : await repository.get(summary.id);
  return diagram?.type === "flowchart"
    ? { mode: diagram.mode, shape: diagram.nodes.at(-1)?.shape }
    : undefined;
}

it("offers only processes, external entities, and data stores", async () => {
  await expect.element(page.getByText("配送先・注文商品", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "ノードを追加" }).click();
  await expect.poll(readNewestNode).toEqual({ mode: "dfd", shape: "circle" });

  await page.getByRole("button", { name: "選んだものを編集する" }).click();
  await page.getByRole("combobox", { name: "ノードの種類" }).click();
  await expect
    .poll(() =>
      page
        .getByRole("option")
        .elements()
        .map((option) => option.textContent),
    )
    .toEqual(["処理", "外部の相手", "データの保管場所"]);
  await page.getByRole("option", { name: "データの保管場所" }).click();

  await expect.poll(readNewestNode).toEqual({ mode: "dfd", shape: "database" });
});

it("draws circles large enough for their names", async () => {
  await expect.element(page.getByText("配送先・注文商品", { exact: true })).toBeVisible();
  const circles = [...document.querySelectorAll(".flow-node-shape-circle")];
  const texts = [...document.querySelectorAll(".flow-node-shape-circle > span")];
  const spaces = texts.map((text, index) => {
    const { height, width } = text.getBoundingClientRect();
    return circles[index].getBoundingClientRect().width - Math.hypot(width, height);
  });

  expect(spaces).toHaveLength(2);
  expect(Math.min(...spaces)).toBeGreaterThanOrEqual(0);
});
