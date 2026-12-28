import { MantineProvider } from "@mantine/core";
import type { ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, onTestFinished, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { ScheduleRunSchema, type ScheduleRun } from "#shared/schedules.ts";
import { CommentIdSchema, CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { toUnreadMessages } from "@/features/comments";
import { NotificationMenu } from "./notification-menu";
import "@mantine/core/styles.css";

const logs = new Map([
  [
    SyncedFileNameSchema.parse("plan.md"),
    CommentLinesSchema.parse(
      '{"by":"user","id":"a","text":"質問"}\n{"by":"ai","name":"Aoi","reply":"a","text":"直しました"}\n',
    ),
  ],
]);
const messages = toUnreadMessages(logs, new Set()).map((message) =>
  Object.assign({}, message, { title: "計画" }),
);

afterEach(() => {
  localStorage.clear();
});

function render(
  shown: typeof messages,
  held: ComponentProps<typeof NotificationMenu>["held"] = [],
  runs: readonly ScheduleRun[] = [],
) {
  const onOpen = vi.fn<(message: { readonly threadId: string }) => void>();
  const onOpenRuns = vi.fn<() => void>();
  const onReadAll = vi.fn<() => void>();
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  onTestFinished(() => {
    root.unmount();
    container.remove();
  });
  root.render(
    <MantineProvider>
      <NotificationMenu
        held={held}
        messages={shown}
        runs={runs}
        onOpen={onOpen}
        onOpenRuns={onOpenRuns}
        onReadAll={onReadAll}
      />
    </MantineProvider>,
  );
  return { onOpen, onOpenRuns, onReadAll };
}

it("lists the unread replies, and opens the pressed one", async () => {
  const { onOpen, onReadAll } = render(messages);
  const bell = page.getByRole("button", { name: "通知（未読1件）" });
  await bell.click();
  await page.getByRole("button", { name: "すべて既読にする" }).click();
  expect(onReadAll).toHaveBeenCalledOnce();
  const item = page.getByRole("button", { name: /計画.*Aoi: 直しました/u });
  await item.click();
  expect(onOpen).toHaveBeenCalledWith(
    expect.objectContaining({ fileName: "plan.md", threadId: "a" }),
  );
  await expect.element(item).not.toBeInTheDocument();
});

it("says when nothing is unread, and remembers that the sound is off", async () => {
  render([]);
  await page.getByRole("button", { exact: true, name: "通知" }).click();
  await expect.element(page.getByText("未読の返信はありません。")).toBeVisible();
  const sound = page.getByRole("switch", { name: "返信や予定の結果が届いたら音を鳴らす" });
  await expect.element(sound).toBeChecked();
  await sound.click();
  await expect.element(sound).not.toBeChecked();
  expect(localStorage.getItem("sagyoba.reply-alerts")).toBe('["muted"]');
});

it("lists the conversations that wait for the person to check them, and opens one", async () => {
  const place = {
    fileName: SyncedFileNameSchema.parse("plan.md"),
    threadId: CommentIdSchema.parse("a"),
  };
  const { onOpen } = render([], [{ ...place, title: "計画" }]);
  await page.getByRole("button", { name: "通知（確認待ち1件、未読0件）" }).click();
  await page.getByRole("button", { name: /計画.*確かめてほしい/u }).click();
  expect(onOpen).toHaveBeenCalledWith(expect.objectContaining(place));
});

it("lists the schedules that ended, and opens their results", async () => {
  const run = ScheduleRunSchema.parse({
    id: "r-1",
    outcome: {
      endedAt: "2026-12-22T00:03:00Z",
      files: [],
      kind: "finished",
      text: "カンバンを作りました",
    },
    schedule: "morning",
    startedAt: "2026-12-22T00:00:00Z",
    title: "朝のカンバン",
    trigger: "on-time",
  });
  const { onOpenRuns } = render([], [], [run]);
  await page.getByRole("button", { name: "通知（未読1件）" }).click();
  await page.getByRole("button", { name: /朝のカンバン.*完了: カンバンを作りました/u }).click();
  expect(onOpenRuns).toHaveBeenCalledOnce();
});
