import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { expect, it, onTestFinished, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { UpdateCheckCountSchema, type AppUpdate, type AppUpdateCheck } from "#shared/app-update.ts";
import { AppVersionSchema } from "#shared/values.ts";
import { AppUpdateNotice, AppUpdateSetting } from "./app-update";
import "@mantine/core/styles.css";

const version = AppVersionSchema.parse("0.1.56");

it("offers the update, and comes back when the state changes after it is closed", async () => {
  const onUpdate = vi.fn<() => void>();
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  onTestFinished(() => {
    root.unmount();
    container.remove();
  });
  const render = (state: AppUpdate["state"]) => {
    root.render(
      <MantineProvider>
        <AppUpdateNotice update={{ state, version }} onUpdate={onUpdate} />
      </MantineProvider>,
    );
  };
  render("available");
  const message = page.getByText("新しい版 0.1.56 があります");
  await expect.element(message).toBeVisible();
  await page.getByRole("button", { name: "更新する" }).click();
  expect(onUpdate).toHaveBeenCalledTimes(1);
  await page.getByRole("button", { name: "通知を閉じる" }).click();
  await expect.element(message).not.toBeInTheDocument();

  render("waiting");
  await expect.element(page.getByText("AI の作業が終わったら、0.1.56 に更新します")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "更新する" })).not.toBeInTheDocument();
  render("failed");
  await expect.element(page.getByRole("button", { name: "もう一度更新する" })).toBeVisible();
});

it("checks for a new version from the settings, and says when there is none", async () => {
  const onCheckUpdate = vi.fn<() => void>();
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  onTestFinished(() => {
    root.unmount();
    container.remove();
  });
  const render = (state: AppUpdateCheck["state"], update?: AppUpdate) => {
    root.render(
      <MantineProvider>
        <AppUpdateSetting
          update={update}
          updateCheck={{ count: UpdateCheckCountSchema.parse(1), current: version, state }}
          onCheckUpdate={onCheckUpdate}
          onUpdate={() => {}}
        />
      </MantineProvider>,
    );
  };
  render("idle");
  const button = page.getByRole("button", { name: "新しい版を確認" });
  await expect.element(page.getByText("今の版は 0.1.56 です")).toBeVisible();
  await button.click();
  expect(onCheckUpdate).toHaveBeenCalledTimes(1);
  render("checking");
  await expect.element(button).toBeDisabled();
  render("checked");
  await expect.element(page.getByText("今の版 0.1.56 が最新です")).toBeVisible();
  render("failed");
  await expect.element(page.getByText(/新しい版を調べられませんでした/u)).toBeVisible();
  render("checked", { state: "available", version: AppVersionSchema.parse("0.1.57") });
  await expect.element(page.getByRole("button", { name: "更新する" })).toBeVisible();
  await expect.element(button).not.toBeInTheDocument();
});
