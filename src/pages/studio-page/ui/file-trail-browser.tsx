import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../entities/studio-file";
import { chooseFileAction } from "./file-list/file-menu-ui-driver";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

const repository = createIndexedDbFileRepository();
let cleanup = () => {};

function openPage() {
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
}

beforeEach(async () => {
  await page.viewport(1400, 900);
  sessionStorage.clear();
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
  openPage();
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

async function createBoard(title: string) {
  await page.getByRole("button", { name: "新規作成", exact: true }).click();
  await page.getByRole("radio", { name: "カンバン", exact: true }).click();
  await page.getByRole("textbox", { name: "タイトル" }).fill(title);
  await page.getByRole("button", { name: "作成", exact: true }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expectOpened(title);
}

const readOpened = () => document.querySelector("[data-pane=main] .canvas-pane-title")?.textContent;
const expectOpened = (title: string) => expect.poll(readOpened).toContain(title);
const backButton = () => page.getByRole("button", { name: "前のファイルに戻る" });
const forwardButton = () => page.getByRole("button", { name: "次のファイルに進む" });

it("goes back to the files opened before, and forward again", async () => {
  await createBoard("一つ目");
  await expect.element(backButton()).toBeDisabled();
  await createBoard("二つ目");
  await createBoard("三つ目");
  await expect.element(forwardButton()).toBeDisabled();

  await backButton().click();
  await expectOpened("二つ目");
  await backButton().click();
  await expectOpened("一つ目");
  await expect.element(backButton()).toBeDisabled();
  await forwardButton().click();
  await expectOpened("二つ目");

  // 読み直しても、続きから行き来できる。
  cleanup();
  openPage();
  await expectOpened("二つ目");
  await forwardButton().click();
  await expect.poll(readOpened).toContain("三つ目");
});

it("moves with Alt and the arrow keys, but not while writing", async () => {
  await createBoard("一つ目");
  await createBoard("二つ目");
  const search = page.getByRole("textbox", { name: "名前・本文・コメントを検索" });
  await search.click();
  await userEvent.keyboard("{Alt>}{ArrowLeft}{/Alt}");
  await expectOpened("二つ目");

  search.element().blur();
  await userEvent.keyboard("{Alt>}{ArrowLeft}{/Alt}");
  await expectOpened("一つ目");
  await userEvent.keyboard("{Alt>}{ArrowRight}{/Alt}");
  await expect.poll(readOpened).toContain("二つ目");
});

it("skips a deleted file", async () => {
  await createBoard("一つ目");
  await createBoard("二つ目");
  await createBoard("三つ目");
  await chooseFileAction("二つ目", "削除");
  await backButton().click();
  await expect.poll(readOpened).toContain("一つ目");
});
