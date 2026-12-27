import { MantineProvider } from "@mantine/core";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { SyncedFileNameSchema } from "#shared/values.ts";
import {
  editTableDocument,
  tableTemplate,
  type TableDocument,
} from "../../../../entities/flowchart";
import { createAnswerStore } from "../../model/file-sync/answer-store";
import { CardTextForm } from "../kanban/card-text-form";
import { TableView } from "../table/table-view";
import { TestLinkedFiles } from "./test-linked-files";
import "@mantine/core/styles.css";
import "../studio-page.css";

const openFile = vi.fn<(name: string) => boolean>(() => true);
let cleanup = () => {};

afterEach(() => {
  cleanup();
  openFile.mockClear();
});

function mount() {
  const container = document.createElement("div");
  container.style.cssText = "display:grid;height:600px;width:1000px";
  document.body.append(container);
  const root = createRoot(container);
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  return (children: ReactNode) => {
    root.render(
      <MantineProvider>
        <TestLinkedFiles openFile={openFile}>{children}</TestLinkedFiles>
      </MantineProvider>,
    );
  };
}

async function renderTable(text: string) {
  await page.viewport(1200, 800);
  const show = mount();
  const answers = {
    fileName: SyncedFileNameSchema.parse("a.tsv"),
    store: createAnswerStore(() => true),
  };
  let current: TableDocument = { ...tableTemplate, text, title: "一覧" };
  const draw = (next: TableDocument) => {
    current = next;
    show(
      <TableView
        answers={answers}
        document={current}
        onEdit={async (edit) => {
          await Promise.resolve();
          draw(editTableDocument(current, edit));
        }}
      />,
    );
  };
  draw(current);
  await expect.element(page.getByRole("grid")).toBeVisible();
  return () => current.text;
}

it("puts a link into a card, without closing the form", async () => {
  const onClose = vi.fn<() => void>();
  const onSubmit = vi.fn<(text: string) => void>();
  mount()(<CardTextForm submitLabel="保存" text="検索" onClose={onClose} onSubmit={onSubmit} />);
  const input = page.getByRole("textbox", { name: "カードの内容" });
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{End} @使{Escape}");
  expect(onClose).not.toHaveBeenCalled();
  await userEvent.keyboard("{Backspace}");
  await page.getByRole("option", { name: "使い方 guide.md" }).click();
  await expect.element(input).toHaveValue("検索 [使い方](guide.md) ");
  expect(onSubmit).not.toHaveBeenCalled();
  await userEvent.keyboard("{Enter}");
  expect(onSubmit).toHaveBeenCalledWith("検索 [使い方](guide.md) ");
});

it("puts a link into a cell of a table, and opens the file with a press", async () => {
  const readSaved = await renderTable("名前\t資料\n検索\t\n");
  await page.getByRole("gridcell").nth(1).click();
  await userEvent.keyboard("@注{Enter}");
  const input = page.getByRole("textbox", { name: "1行目の「資料」" });
  await expect.element(input).toHaveValue("[注文の流れ](order.mmd) ");
  await userEvent.keyboard("{Enter}");
  await expect.poll(readSaved).toContain("検索\t[注文の流れ](order.mmd)");
  await page.getByRole("link", { name: "注文の流れ" }).click();
  expect(openFile).toHaveBeenCalledWith("order.mmd");
  await expect.element(input).not.toBeInTheDocument();
});

it("puts a link into the details of a row", async () => {
  const readSaved = await renderTable("名前\t資料\n検索\t\n");
  await page.getByRole("button", { name: "「検索」を開く" }).click();
  await page.getByRole("dialog").getByRole("textbox", { name: "資料" }).click();
  await userEvent.keyboard("@{Escape}");
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await userEvent.keyboard("{Backspace}@使{Tab}{Escape}");
  await expect.poll(readSaved).toContain("検索\t[使い方](guide.md)");
});
