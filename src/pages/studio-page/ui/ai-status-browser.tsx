import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { AiCallLimitSchema, defaultAiCallLimit } from "#shared/ai-settings.ts";
import type { AiCalls, AiFolderChange, AiPresence, AiRequest } from "#shared/sync-protocol.ts";
import { AiActivitySchema } from "#shared/ai-activity.ts";
import {
  AiEffortSchema,
  AiInstructionsSchema,
  AiModelSchema,
  AiNameSchema,
  AppVersionSchema,
  FolderPathSchema,
} from "#shared/values.ts";
import { AiStatus } from "./ai-status";
import { ConnectAiNote } from "./comments/connect-ai-note";
import { StudioShell } from "./studio-shell";
import "@mantine/core/styles.css";
import "./studio-page.css";

let cleanup = () => {};
const work = FolderPathSchema.parse("/work");
const claude = AiNameSchema.parse("Claude");
const toModel = (name: string, efforts: readonly string[]) => ({
  efforts: efforts.map((effort) => AiEffortSchema.parse(effort)),
  name: AiModelSchema.parse(name),
});
const noCalls: AiCalls = {
  allowedFolders: [work],
  folder: work,
  kinds: [],
  limit: defaultAiCallLimit,
  models: { claude: [toModel("opus", ["low", "max"])], codex: [], gemini: [] },
  names: [],
  settings: [],
};
const onChangeFolder = vi.fn<(change: AiFolderChange) => void>();
const onCall = vi.fn<(request: AiRequest) => void>();
const onDismiss = vi.fn<(name: string) => void>();

afterEach(async () => {
  cleanup();
  localStorage.clear();
  await page.viewport(1280, 900);
});

function render(presence: readonly AiPresence[], calls: AiCalls = noCalls) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <AiStatus
        calls={calls}
        directory={FolderPathSchema.parse("/work/diagrams")}
        presence={presence}
        onChangeFolder={onChangeFolder}
        onCall={onCall}
        onDismiss={onDismiss}
      />
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
}

it("says who is waiting before who is working", async () => {
  render([{ name: AiNameSchema.parse("Aoi"), state: "working" }, { state: "waiting" }]);
  const status = page.getByRole("button", { name: "AI が待っています" });
  await status.click();
  const names = page.getByRole("listitem");
  await expect.element(names.nth(0)).toHaveTextContent("AI が待っています");
  await expect.element(names.nth(1)).toHaveTextContent("Aoi が対応中です");
});

it.each<{ label: string; presence: readonly AiPresence[] }>([
  { label: "AI を接続", presence: [] },
  { label: "Claude が待っています", presence: [{ name: claude, state: "waiting" }] },
])("always offers to call AI or connect an open one: $label", async ({ label, presence }) => {
  render(presence, { ...noCalls, kinds: ["claude"] });
  await page.getByRole("button", { name: label }).click();
  await expect.element(page.getByRole("heading", { name: "新しい AI を呼ぶ" })).toBeVisible();
  await expect.element(page.getByRole("heading", { name: "開いている AI を接続" })).toBeVisible();
  await expect
    .element(page.getByText(/^\/work\/diagrams\/\.sagyoba\/README\.md を読んで/u))
    .toBeVisible();
  await expect.element(page.getByRole("button", { name: "コピー" })).toBeVisible();
});

it("calls AI on this computer, and stops only the AI called from here", async () => {
  render(
    [
      { name: AiNameSchema.parse("Haru"), state: "waiting" },
      { name: claude, state: "waiting" },
    ],
    { ...noCalls, kinds: ["claude", "codex"], names: [claude] },
  );
  await page.getByRole("button", { name: "Haru、Claude が待っています" }).click();
  await page.getByRole("button", { name: "Codex を呼ぶ" }).click();
  expect(onCall).toHaveBeenCalledWith({ kind: "codex", settings: {} });
  await expect.element(page.getByRole("button", { name: "Haru を止める" })).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Claude を止める" }).click();
  expect(onDismiss).toHaveBeenCalledWith("Claude");
});

it("calls AI with the chosen model and thinking level, and remembers them", async () => {
  const calls: AiCalls = {
    ...noCalls,
    kinds: ["claude", "codex"],
    names: [claude],
    settings: [
      {
        name: claude,
        settings: { effort: AiEffortSchema.parse("low"), model: AiModelSchema.parse("haiku") },
      },
    ],
  };
  const open = async () => {
    render([{ name: claude, state: "waiting" }], calls);
    await page.getByRole("button", { name: "Claude が待っています" }).click();
  };
  await open();
  await expect.element(page.getByText("haiku・low")).toBeVisible();
  await page.getByRole("combobox", { name: "Claude のモデル" }).selectOptions("opus");
  await page.getByRole("combobox", { name: "Claude の thinking レベル" }).selectOptions("max");
  await page.getByRole("button", { name: "Claude を呼ぶ" }).click();
  expect(onCall).toHaveBeenLastCalledWith({
    kind: "claude",
    settings: { effort: "max", model: "opus" },
  });

  cleanup();
  await open();
  await expect.element(page.getByRole("combobox", { name: "Claude のモデル" })).toHaveValue("opus");
  await expect
    .element(page.getByRole("combobox", { name: "Claude の thinking レベル" }))
    .toHaveValue("max");
  await page.getByRole("combobox", { name: "Codex のモデル" }).selectOptions("名前を入力する");
  const name = page.getByRole("textbox", { name: "Codex のモデルの名前" });
  const call = page.getByRole("button", { name: "Codex を呼ぶ" });
  await name.fill("--bad");
  await expect.element(call).toBeDisabled();
  await name.fill("gpt-new");
  await call.click();
  expect(onCall).toHaveBeenLastCalledWith({ kind: "codex", settings: { model: "gpt-new" } });
});

it("offers only the thinking levels that the chosen model has", async () => {
  render([], {
    ...noCalls,
    kinds: ["codex"],
    models: {
      claude: [],
      gemini: [],
      codex: [toModel("gpt-deep", ["low", "ultra"]), toModel("gpt-light", ["low"])],
    },
  });
  await page.getByRole("button", { name: "AI を接続" }).click();
  const model = page.getByRole("combobox", { name: "Codex のモデル" });
  const effort = page.getByRole("combobox", { name: "Codex の thinking レベル" });
  await expect.element(effort.getByRole("option", { name: "ultra" })).not.toBeInTheDocument();
  await model.selectOptions("gpt-deep");
  await effort.selectOptions("ultra");
  await model.selectOptions("gpt-light");
  await expect.element(effort).toHaveValue("");
  await page.getByRole("button", { name: "Codex を呼ぶ" }).click();
  expect(onCall).toHaveBeenLastCalledWith({ kind: "codex", settings: { model: "gpt-light" } });
});

it("allows the shown folder only after the person confirms", async () => {
  render([], {
    ...noCalls,
    allowedFolders: [FolderPathSchema.parse("/other")],
    kinds: ["claude"],
  });
  await page.getByRole("button", { name: "AI を接続" }).click();
  await expect.element(page.getByText("/work", { exact: true })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Claude を呼ぶ" })).not.toBeInTheDocument();
  await page.getByRole("button", { name: "このフォルダで許可する" }).click();
  await expect.element(page.getByText(/確認なしで/u)).toBeVisible();
  expect(onChangeFolder).not.toHaveBeenCalled();
  await page.getByRole("button", { exact: true, name: "許可する" }).click();
  expect(onChangeFolder).toHaveBeenCalledWith({ action: "allow", folder: "/work" });
});

it("shows what the working AI is doing", async () => {
  const activity = AiActivitySchema.parse({ action: "read", detail: "設計".repeat(90) });
  render([{ activity, name: claude, state: "working" }]);
  await page.getByRole("button", { name: "Claude が対応中です" }).click();
  const note = page.getByText(/^ファイルを読んでいます: 設計/u);
  await expect.element(note).toBeVisible();
  const item = page.getByRole("dialog").getByRole("list").element();
  expect(note.element().getBoundingClientRect().right).toBeLessThanOrEqual(
    item.getBoundingClientRect().right,
  );
  expect(item.getBoundingClientRect().width).toBeLessThan(320);
});

it("says why no more AI can be called at the limit", async () => {
  const calls: AiCalls = { ...noCalls, kinds: ["claude"], names: [claude] };
  render([{ name: claude, state: "waiting" }], { ...calls, limit: AiCallLimitSchema.parse(1) });
  await page.getByRole("button", { name: "Claude が待っています" }).click();
  await expect.element(page.getByText(/上限（1）に達しています/u)).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Claude を呼ぶ" })).toBeDisabled();

  cleanup();
  render([{ name: claude, state: "waiting" }], { ...calls, limit: AiCallLimitSchema.parse(2) });
  await page.getByRole("button", { name: "Claude が待っています" }).click();
  await expect.element(page.getByText(/に達しています/u)).not.toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "Claude を呼ぶ" })).toBeEnabled();
});

it("asks before stopping AI in the middle of its work", async () => {
  onDismiss.mockClear();
  render([{ name: claude, state: "working" }], { ...noCalls, names: [claude] });
  await page.getByRole("button", { name: "Claude が対応中です" }).click();
  const stop = page.getByRole("button", { name: "Claude を止める" });
  await stop.click();
  await expect.element(page.getByText("実行中の作業を中止しますか？")).toBeVisible();
  await page.getByRole("button", { name: "やめる" }).click();
  await stop.click();
  expect(onDismiss).not.toHaveBeenCalled();
  await stop.click();
  expect(onDismiss).toHaveBeenCalledWith("Claude");
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
});

it("stops all the waiting AI called from here at once, and leaves the others", async () => {
  onDismiss.mockClear();
  render(
    [
      { name: AiNameSchema.parse("Haru"), state: "waiting" },
      { name: claude, state: "waiting" },
      { name: AiNameSchema.parse("Claude2"), state: "working" },
      { name: AiNameSchema.parse("Claude3"), state: "waiting" },
    ],
    { ...noCalls, names: [claude, AiNameSchema.parse("Claude2"), AiNameSchema.parse("Claude3")] },
  );
  await page.getByRole("button", { name: "Haru、Claude、Claude3 が待っています" }).click();
  await page.getByRole("button", { name: "Claude、Claude3 をまとめて止める" }).click();
  expect(onDismiss.mock.calls).toEqual([["Claude"], ["Claude3"]]);
});

it("says that a comment has to wait while every AI is busy", async () => {
  render([{ name: claude, state: "working" }]);
  await page.getByRole("button", { name: "Claude が対応中です" }).click();
  await expect.element(page.getByText(/すべての AI が対応中です/u)).toBeVisible();
});

it("guides to connecting AI where a comment is written, until one is there", async () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  const flags = { isNarrow: false, isOpen: false, isOverlay: false };
  const closedPanels = { ...flags, closeOverlay: () => {}, toggle: () => {} };
  const show = (presence: readonly AiPresence[]) => {
    root.render(
      <MantineProvider>
        <StudioShell
          ai={{
            app: { canInstall: false, version: AppVersionSchema.parse("0.1.0") },
            calls: noCalls,
            delayedComments: [],
            directory: FolderPathSchema.parse("/work/diagrams"),
            instructions: AiInstructionsSchema.parse(""),
            onCall,
            onChangeFolder,
            onChangeInstructions: () => {},
            onChangeLimit: () => {},
            onChangeTrash: () => {},
            onDismiss,
            onUpdate: () => {},
            presence,
          }}
          canvas={<ConnectAiNote />}
          diagramsPanel={undefined}
          panels={closedPanels}
        />
      </MantineProvider>,
    );
  };
  show([]);
  const guide = page.getByRole("button", { name: "接続方法を見る" });
  await guide.click();
  const dialog = page.getByRole("dialog", { name: "AI との接続" });
  await expect.element(dialog.getByRole("heading", { name: "開いている AI を接続" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "メニューを表示" })).toBeVisible();
  expect(document.querySelector<HTMLElement>(".panel-handle-ai")?.dataset.state).toBe("none");
  show([{ name: claude, state: "waiting" }]);
  await expect.element(guide).not.toBeInTheDocument();
  expect(document.querySelector<HTMLElement>(".panel-handle-ai")?.dataset.state).toBe("waiting");
});
