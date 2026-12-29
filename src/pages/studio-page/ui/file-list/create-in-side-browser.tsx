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
});

afterEach(() => {
  cleanup();
});

async function createNote(title: string) {
  await page.getByRole("button", { name: "新規作成", exact: true }).click();
  await page.getByRole("radio", { name: "ノート（Markdown）", exact: true }).click();
  await page.getByRole("textbox", { name: "タイトル" }).fill(title);
  await page.getByRole("button", { name: "作成", exact: true }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
}

const readPaneTitles = () =>
  [...document.querySelectorAll(".canvas-pane-title")].map((title) => title.textContent);
const createButton = () => page.getByRole("button", { name: "右に新規作成" });

async function createInSide(kind: string) {
  await createButton().click();
  await page.getByRole("menuitem", { name: kind, exact: true }).click();
}

it("creates a file on the right of the open note, and offers it again only after closing one", async () => {
  await expect.element(createButton()).not.toBeInTheDocument();
  await createNote("読んでいるノート");

  // PR の差分は URL を聞くので、選ぶだけで作るこのメニューには出さない。
  await createButton().click();
  await expect.element(page.getByRole("menuitem", { name: "カンバン", exact: true })).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "PR の差分", exact: true }))
    .not.toBeInTheDocument();
  await page.getByRole("menuitem", { name: "フローチャート", exact: true }).click();
  await expect.poll(readPaneTitles).toEqual(["読んでいるノート", "フローチャート"]);
  await expect
    .poll(() => document.querySelector<HTMLElement>("[data-pane=side]")?.dataset.active)
    .toBe("true");

  // 並べているあいだは、3つ目が開くように見えるので出さない。
  await expect.element(createButton()).not.toBeInTheDocument();

  await page.getByRole("button", { name: "右の「フローチャート」を閉じる" }).click();
  await createInSide("カンバン");
  await expect.poll(readPaneTitles).toEqual(["読んでいるノート", "カンバン"]);
  // 閉じたものも、一覧に残る。
  expect(await repository.list()).toHaveLength(3);
});

it("does not offer to create on the right on a phone", async () => {
  await createNote("読んでいるノート");
  await expect.element(createButton()).toBeInTheDocument();
  await page.viewport(390, 800);
  await expect.element(createButton()).not.toBeInTheDocument();
});
