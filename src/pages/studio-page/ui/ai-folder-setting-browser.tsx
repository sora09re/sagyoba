import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { expect, it, onTestFinished, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { AiCallLimitSchema, defaultAiCallLimit, type AiCallLimit } from "#shared/ai-settings.ts";
import type { AiCalls, AiFolderChange } from "#shared/sync-protocol.ts";
import type { AiInstructions } from "#shared/values.ts";
import {
  AiInstructionsSchema,
  AppVersionSchema,
  FolderPathSchema,
  TypedFolderSchema,
} from "#shared/values.ts";
import { ByteCountSchema, ItemCountSchema, type TrashChange } from "#shared/trash.ts";
import { receiveTrashStatus } from "../model/file-sync/trash-status";
import { SettingsMenu } from "./settings-menu";
import "@mantine/core/styles.css";

const work = FolderPathSchema.parse("/work");
const folderInput = page.getByRole("textbox", { name: "AI が作業するフォルダ" });

/** 設定を開いたところから始める。 */
async function openSettings(
  calls: Partial<AiCalls>,
  onChangeInstructions: (instructions: AiInstructions) => void = () => {},
  onChangeTrash: (change: TrashChange) => void = () => {},
  onChangeLimit: (limit: AiCallLimit) => void = () => {},
) {
  const onChangeFolder = vi.fn<(change: AiFolderChange) => void>();
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  onTestFinished(() => {
    root.unmount();
    container.remove();
  });
  root.render(
    <MantineProvider>
      <SettingsMenu
        ai={{
          app: { canInstall: false, version: AppVersionSchema.parse("0.1.0") },
          calls: {
            allowedFolders: [],
            folder: work,
            kinds: ["claude"],
            limit: defaultAiCallLimit,
            models: { claude: [], codex: [], gemini: [] },
            names: [],
            settings: [],
            ...calls,
          },
          instructions: AiInstructionsSchema.parse("短く"),
          onChangeFolder,
          onChangeInstructions,
          onChangeLimit,
          onChangeTrash,
          onUpdate: () => {},
        }}
      />
    </MantineProvider>,
  );
  await page.getByRole("button", { name: "設定" }).click();
  return onChangeFolder;
}

it("changes the folder where AI runs, and revokes an allowed folder", async () => {
  const onChangeFolder = await openSettings({
    allowedFolders: [work, FolderPathSchema.parse("/other")],
    missingFolder: TypedFolderSchema.parse("/typo"),
  });
  await expect.element(folderInput).toHaveValue("/work");
  await folderInput.fill("/typo");
  await expect.element(page.getByText("このフォルダは見つかりません。")).toBeVisible();
  await page.getByRole("button", { name: "変更" }).click();
  expect(onChangeFolder).toHaveBeenLastCalledWith({ action: "choose", folder: "/typo" });
  await page.getByRole("button", { exact: true, name: "/other" }).click();
  expect(onChangeFolder).toHaveBeenLastCalledWith({ action: "choose", folder: "/other" });
  await page.getByRole("button", { name: "/other の許可を取り消す" }).click();
  expect(onChangeFolder).toHaveBeenLastCalledWith({ action: "revoke", folder: "/other" });
});

it("changes how many AI can be called at the same time", async () => {
  const onChangeLimit = vi.fn<(limit: AiCallLimit) => void>();
  await openSettings({ limit: AiCallLimitSchema.parse(3) }, undefined, undefined, onChangeLimit);
  const input = page.getByRole("combobox", { name: "同時に呼べる AI の数" });
  await expect.element(input).toHaveValue("3");
  await input.selectOptions("8");
  expect(onChangeLimit.mock.calls).toEqual([[8]]);
});

it("stays open while typing, even if the keyboard pushes the button off the screen", async () => {
  await openSettings({});
  await folderInput.click();
  // iPhone では、キーボードが出ると、見えている範囲が下へずれる。
  const offsetTop = vi.spyOn(VisualViewport.prototype, "offsetTop", "get").mockReturnValue(300);
  onTestFinished(() => {
    offsetTop.mockRestore();
  });
  window.dispatchEvent(new Event("resize"));
  await new Promise((resolve) => {
    setTimeout(resolve, 300);
  });
  await expect.element(folderInput).toBeVisible();
  await expect.element(folderInput).toHaveFocus();
});

it("saves the instructions for AI, and keeps the draft when the settings close", async () => {
  const onChangeInstructions = vi.fn<(instructions: AiInstructions) => void>();
  // 呼べる AI がこの PC になくても、ターミナルの AI に渡せる。
  await openSettings({ kinds: [] }, onChangeInstructions);
  const input = page.getByRole("textbox", { name: "AI への指示" });
  const save = page.getByRole("button", { name: "保存する" });
  await expect.element(input).toHaveValue("短く");
  await expect.element(save).toBeDisabled();
  await input.fill("短く\nyomiyasu を使って\n");
  await page.getByRole("button", { name: "設定" }).click();
  await expect.element(input).not.toBeInTheDocument();
  await page.getByRole("button", { name: "設定" }).click();
  await expect.element(input).toHaveValue("短く\nyomiyasu を使って\n");
  await save.click();
  expect(onChangeInstructions).toHaveBeenLastCalledWith("短く\nyomiyasu を使って");
});

const toAmount = (count: number, bytes: number) => ({
  bytes: ByteCountSchema.parse(bytes),
  count: ItemCountSchema.parse(count),
});

it("shows how much the trash holds, and empties it only after asking", async () => {
  const onChangeTrash = vi.fn<(change: TrashChange) => void>();
  await openSettings({}, undefined, onChangeTrash);
  expect(onChangeTrash.mock.calls).toEqual([[{ action: "read" }]]);
  receiveTrashStatus({
    files: toAmount(2, 3000),
    keep: "30",
    unusedImages: toAmount(1, 5 * 1024 * 1024),
  });
  const trash = page.getByRole("region", { name: "ごみ箱" });
  await expect.element(trash.getByText("ファイル 2個（3 KB）")).toBeVisible();
  await expect.element(trash.getByText("使われていない画像 1枚（5 MB）")).toBeVisible();
  await trash.getByRole("combobox").selectOptions("never");
  expect(onChangeTrash).toHaveBeenLastCalledWith({ action: "keep", keep: "never" });

  await trash.getByRole("button", { name: "ごみ箱を空にする" }).click();
  expect(onChangeTrash).toHaveBeenCalledTimes(2);
  await trash.getByRole("button", { name: "ごみ箱を空にする" }).click();
  expect(onChangeTrash).toHaveBeenLastCalledWith({ action: "empty" });
});
