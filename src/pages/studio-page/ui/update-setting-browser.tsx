import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { expect, it, onTestFinished, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import type { UpdateRequest } from "#shared/app-updates.ts";
import { AppVersionSchema } from "#shared/values.ts";
import { createUpdateExchange } from "../model/file-sync/update-status";
import { UpdateSetting } from "./update-setting";
import "@mantine/core/styles.css";

/** サーバーには、頼めたことにする。 */
const updates = createUpdateExchange(() => true);
const available = { kind: "available", version: AppVersionSchema.parse("0.1.10") } as const;
const checkButton = page.getByRole("button", { name: "新しい版を確認" });
const updateButton = page.getByRole("button", { name: "更新" });

function show(canInstall: boolean) {
  const onUpdate = vi.fn<(request: UpdateRequest) => void>(updates.request);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  onTestFinished(() => {
    root.unmount();
    container.remove();
    updates.disconnect();
  });
  root.render(
    <MantineProvider>
      <UpdateSetting
        app={{ canInstall, version: AppVersionSchema.parse("0.1.9") }}
        onUpdate={onUpdate}
      />
    </MantineProvider>,
  );
  return onUpdate;
}

it("checks only when asked, and tells the result", async () => {
  const onUpdate = show(true);
  await expect.element(page.getByText("0.1.9")).toBeVisible();
  expect(onUpdate).not.toHaveBeenCalled();
  await checkButton.click();
  expect(onUpdate.mock.calls).toEqual([[{ action: "check" }]]);
  await expect.element(checkButton).toBeDisabled();
  updates.receive({ kind: "check-failed" });
  await expect.element(page.getByText(/^確認できませんでした。/u)).toBeVisible();
  await checkButton.click();
  updates.receive({ kind: "latest" });
  await expect.element(page.getByText("最新の版です")).toBeVisible();
  await expect.element(checkButton).toBeEnabled();
});

it("updates only after asking, and lets the person try again when it fails", async () => {
  const onUpdate = show(true);
  updates.receive(available);
  await expect.element(page.getByText("新しい版 0.1.10 があります")).toBeVisible();
  await updateButton.click();
  await expect.element(page.getByRole("alert")).toMatchTextContent(/^Sagyoba を起動し直します。/u);
  expect(onUpdate).not.toHaveBeenCalled();
  await updateButton.click();
  expect(onUpdate.mock.calls).toEqual([[{ action: "install" }]]);
  await expect.element(page.getByText(/^更新しています。/u)).toBeVisible();
  expect(page.getByRole("button").elements()).toHaveLength(0);
  updates.receive({ kind: "install-failed" });
  await expect.element(page.getByText(/^更新できませんでした。/u)).toBeVisible();
  await expect.element(checkButton).toBeEnabled();
});

it("tells how to update when it was not started with npx", async () => {
  show(false);
  updates.receive(available);
  await expect.element(page.getByText(/npx sagyoba で起動したときだけです。$/u)).toBeVisible();
  await expect.element(updateButton).not.toBeInTheDocument();
});

it("stops waiting when the connection is lost", async () => {
  show(true);
  await checkButton.click();
  await expect.element(checkButton).toBeDisabled();
  updates.disconnect();
  await expect.element(checkButton).toBeEnabled();
});
