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

const readTitles = async () => (await repository.list()).map(({ title }) => title).toSorted();

it("duplicates a file with the same contents, numbers the next copy, and opens it", async () => {
  await createDiagram("C4 コンテナ", "注文");
  const [{ id }] = await repository.list();

  await chooseFileAction("注文", "複製");
  await expect.poll(readTitles).toEqual(["注文", "注文のコピー"]);
  await expect
    .poll(() => document.querySelector(".diagram-list-item-selected")?.textContent)
    .toContain("注文のコピー");
  await chooseFileAction("注文", "複製");
  await expect.poll(readTitles).toEqual(["注文", "注文のコピー", "注文のコピー 2"]);

  const files = await Promise.all((await repository.list()).map((file) => repository.get(file.id)));
  const toContents = (file: (typeof files)[number]) =>
    Object.assign({}, file, { createdAt: "", id: "", title: "", updatedAt: "" });
  const original = files.find((file) => file?.id === id);
  expect(files.map((file) => toContents(file))).toEqual(files.map(() => toContents(original)));
});
