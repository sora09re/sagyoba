import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { defaultAiCallLimit } from "#shared/ai-settings.ts";
import type { AiRequest } from "#shared/sync-protocol.ts";
import { AiNameSchema, FolderPathSchema } from "#shared/values.ts";
import { AiConnection } from "./ai-status";
import "@mantine/core/styles.css";

let cleanup = () => {};
const work = FolderPathSchema.parse("/work");
const onCall = vi.fn<(request: AiRequest) => void>();
const callButton = (label: string) => page.getByRole("button", { name: `${label} を呼ぶ` });

afterEach(() => {
  cleanup();
  onCall.mockClear();
  localStorage.clear();
});

function renderCalled() {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  const show = (called: readonly string[]) => {
    const names = called.map((name) => AiNameSchema.parse(name));
    root.render(
      <MantineProvider>
        <AiConnection
          calls={{
            allowedFolders: [work],
            folder: work,
            kinds: ["claude", "codex", "gemini"],
            limit: defaultAiCallLimit,
            models: { claude: [], codex: [], gemini: [] },
            names,
            settings: [],
          }}
          directory="/work/diagrams"
          presence={names.map((name) => ({ name, state: "waiting" }))}
          onCall={onCall}
          onChangeFolder={() => {}}
          onDismiss={() => {}}
        />
      </MantineProvider>,
    );
  };
  show([]);
  return show;
}

it("keeps the other AI callable while one is being called", async () => {
  const show = renderCalled();
  await callButton("Gemini").click();
  await expect.element(callButton("Gemini")).toBeDisabled();
  await expect.element(callButton("Claude")).toBeEnabled();
  await expect.element(callButton("Codex")).toBeEnabled();

  await callButton("Claude").click();
  expect(onCall.mock.calls.map(([{ kind }]) => kind)).toEqual(["gemini", "claude"]);
  show(["Gemini"]);
  await expect.element(callButton("Gemini")).toBeEnabled();
  await expect.element(callButton("Claude")).toBeDisabled();
});

it("lets the same AI be called again after it is stopped", async () => {
  const show = renderCalled();
  await callButton("Gemini").click();
  show(["Gemini"]);
  await expect.element(callButton("Gemini")).toBeEnabled();
  show([]);
  await expect.element(page.getByText(/^接続中の AI はありません/u)).toBeVisible();
  await expect.element(callButton("Claude")).toBeEnabled();
  await expect.element(callButton("Gemini")).toBeEnabled();
});
