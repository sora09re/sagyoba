import { MantineProvider } from "@mantine/core";
import type { ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { SubfolderSchema } from "#shared/folders.ts";
import { CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { StudioFileList } from "./studio-file-list";
import "@mantine/core/styles.css";
import "./studio-page.css";

const ignore = () => {};
let cleanup = ignore;
let commentLogs: ComponentProps<typeof StudioFileList>["commentLogs"] = new Map();
let layout: ComponentProps<typeof StudioFileList>["folders"]["layout"];
let studioFiles: ComponentProps<typeof StudioFileList>["studioFiles"] = [];

const toSummary = (id: string, title = id) => ({
  id,
  title,
  type: "flowchart" as const,
  updatedAt: "2026-01-01T00:00:00.000Z",
});

const show = () => {
  const container = document.createElement("div");
  // 色の変数を使えるよう、画面と同じ入れ物にする。
  container.className = "app-shell";
  container.style.width = "240px";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <StudioFileList
        commentLogs={commentLogs}
        studioFiles={studioFiles}
        folders={{
          canChange: false,
          change: ignore,
          directoryKey: undefined,
          layout,
          naming: undefined,
          onCreateFile: ignore,
          onInvalidName: ignore,
          setNaming: ignore,
        }}
        selectedStudioFileId={undefined}
        sideDocumentId={undefined}
        onDeleteFile={ignore}
        onDuplicateFile={ignore}
        onRenameFile={ignore}
        onSelectFile={ignore}
        onToggleSide={ignore}
      />
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
};

beforeEach(() => {
  commentLogs = new Map();
  layout = undefined;
  studioFiles = ["一", "二", "三"].map((id) => toSummary(id));
});

afterEach(() => {
  cleanup();
});

const readTitles = () =>
  [...document.querySelectorAll(".diagram-list-item p")].map((title) => title.textContent);

const toEdges = (selector: string, edge: "left" | "right") =>
  [...document.querySelectorAll(selector)].map((found) => found.getBoundingClientRect()[edge]);

it("keeps pinned diagrams at the top, and puts them back when unpinned", async () => {
  show();
  const pin = page.getByRole("button", { name: "三をピン留め" });
  await expect.element(pin).toHaveAttribute("aria-pressed", "false");
  pin.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.poll(readTitles).toStrictEqual(["三", "一", "二"]);
  await expect.element(pin).toHaveAttribute("aria-pressed", "true");
  await expect.element(pin).toHaveFocus();
  expect(localStorage.getItem("sagyoba.pinned-diagrams")).toBe('["三"]');

  await userEvent.keyboard("{Enter}");
  await expect.poll(readTitles).toStrictEqual(["一", "二", "三"]);
});

it("keeps the focus on the pin button when a file leaves its folder", async () => {
  const name = SyncedFileNameSchema.parse("a.md");
  const work = SubfolderSchema.parse("仕事");
  layout = {
    folders: [{ isEmpty: false, path: work }],
    places: [{ folder: work, name }],
    repeated: [],
  };
  studioFiles = [toSummary("file:dir:b.md", "外"), toSummary("file:dir:a.md", "中")];
  show();
  const pin = page.getByRole("button", { name: "中をピン留め" });
  await expect.element(pin).toHaveAttribute("aria-pressed", "false");
  expect(pin.element().closest('[data-folder="仕事"]')).not.toBeNull();
  pin.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(pin).toHaveAttribute("aria-pressed", "true");
  expect(pin.element().closest("[data-folder]")).toBeNull();
  await expect.element(pin).toHaveFocus();
});

it("shows the extension of a file next to its title", async () => {
  studioFiles = [
    toSummary("file:dir:order.mmd", "注文の流れ"),
    toSummary("file:dir:v1.2 メモ.md", "メモ"),
    toSummary("file:dir:page.html", "資料"),
    toSummary("保存だけの図"),
  ];
  show();
  await expect
    .poll(readTitles)
    .toStrictEqual(["注文の流れ.mmd", "メモ.md", "資料.html", "保存だけの図"]);
});

it("shows a different icon and color for each kind of file", async () => {
  studioFiles = [
    { ...toSummary("file:dir:talk.md", "相談"), isChat: true, type: "markdown" },
    { ...toSummary("file:dir:board.md", "進み具合"), isKanban: true, type: "markdown" },
    { ...toSummary("file:dir:memo.md", "メモ"), type: "markdown" },
    { ...toSummary("file:dir:PR-1.diff", "直し"), type: "diff" },
    { ...toSummary("file:dir:page.html", "資料"), type: "html" },
    toSummary("file:dir:order.mmd", "注文の流れ"),
  ];
  show();
  await expect
    .poll(() =>
      [...document.querySelectorAll(".diagram-list-kind")].map((icon) =>
        icon.getAttribute("aria-label"),
      ),
    )
    .toStrictEqual(["会話", "カンバン", "ノート", "差分", "HTML", "図"]);
  const colors = [...document.querySelectorAll(".diagram-list-kind")].map(
    (icon) => getComputedStyle(icon).color,
  );
  expect(new Set(colors).size).toBe(6);
});

/** Aoi が、このファイルのコメントに対応しているところ。 */
const toWorkingLogs = (name: string): typeof commentLogs => {
  const lines = [
    { by: "user", id: "c-1", text: "直して" },
    { at: new Date().toISOString(), by: "ai", name: "Aoi", read: "c-1" },
  ];
  return new Map([
    [
      SyncedFileNameSchema.parse(name),
      CommentLinesSchema.parse(lines.map((line) => `${JSON.stringify(line)}\n`).join("")),
    ],
  ]);
};

it("marks only the file that AI is working on", async () => {
  studioFiles = [toSummary("file:dir:order.mmd", "注文"), toSummary("file:dir:memo.md", "メモ")];
  commentLogs = toWorkingLogs("order.mmd");
  show();
  const mark = page.getByLabelText("Aoi が対応中です");
  await expect.element(mark).toBeVisible();
  expect(mark.element().closest('[data-file="order.mmd"]')).not.toBeNull();
  expect(document.querySelectorAll(".diagram-list-working")).toHaveLength(1);
});

it("marks a closed folder while AI is working on a file somewhere inside", async () => {
  const name = SyncedFileNameSchema.parse("order.mmd");
  const outer = SubfolderSchema.parse("仕事");
  const inner = SubfolderSchema.parse("仕事/注文");
  layout = {
    folders: [outer, inner].map((path) => ({ isEmpty: false, path })),
    places: [{ folder: inner, name }],
    repeated: [],
  };
  studioFiles = [toSummary("file:dir:order.mmd", "注文の流れ")];
  commentLogs = toWorkingLogs(name);
  show();
  const mark = page.getByLabelText("Aoi が対応中です");
  const toggle = page.getByRole("button", { name: /^仕事/u });
  await expect.element(mark).toBeVisible();
  expect(mark.element().closest('[data-file="order.mmd"]')).not.toBeNull();

  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
  await expect.element(mark).toBeVisible();
  expect(toggle.element().contains(mark.element())).toBe(true);

  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  expect(document.querySelectorAll(".folder-toggle .diagram-list-working")).toHaveLength(0);
});

it("draws a line between files, but not above the first one", async () => {
  show();
  await expect.poll(readTitles).toStrictEqual(["一", "二", "三"]);
  const widths = [...document.querySelectorAll(".diagram-list-row")].map(
    (row) => getComputedStyle(row).borderTopWidth,
  );
  expect(widths).toStrictEqual(["0px", "1px", "1px"]);
});

it("keeps the icon in a column of its own, left of the name and the date", async () => {
  show();
  await expect.poll(readTitles).toStrictEqual(["一", "二", "三"]);
  const iconEnd = Math.max(...toEdges(".diagram-list-kind", "right"));
  const dateStart = Math.min(...toEdges(".diagram-list-item time", "left"));
  expect(dateStart).toBeGreaterThan(iconEnd);
});
