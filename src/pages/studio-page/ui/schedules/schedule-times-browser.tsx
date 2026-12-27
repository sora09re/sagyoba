import { afterEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { ScheduleBoardSchema } from "#shared/schedules.ts";
import { morning, renderSchedules } from "./schedules-test-render";
import "@mantine/core/styles.css";

afterEach(() => {
  localStorage.clear();
});

const save = page.getByRole("button", { name: "保存する" });

const row = (title: string) => page.getByRole("listitem").filter({ hasText: title });

async function openForm() {
  const rendered = renderSchedules();
  await page.getByRole("button", { name: "予定を作成" }).click();
  await page.getByRole("button", { name: "朝のカンバン" }).click();
  return rendered;
}

it("makes a schedule that repeats, and says how often AI runs", async () => {
  const { onChange } = await openForm();
  await page.getByText("くり返す", { exact: true }).click();
  await expect.element(page.getByText(/^1日に10回 AI を実行し/u)).toBeVisible();
  await page.getByRole("combobox", { name: "間隔" }).selectOptions("30分ごと");
  await expect.element(page.getByText(/^1日に19回 AI を実行し/u)).toBeVisible();
  await page.getByRole("combobox", { name: "間隔" }).selectOptions("15分ごと");
  await expect.element(page.getByText(/^1日に37回 AI を実行し/u)).toBeVisible();
  await page.getByRole("combobox", { name: "間隔" }).selectOptions("2時間ごと");
  await expect.element(page.getByText(/^1日に5回 AI を実行し/u)).toBeVisible();
  await page.getByLabelText("終了時刻").fill("08:00");
  await expect.element(page.getByText("開始時刻より後にしてください")).toBeVisible();
  await expect.element(save).toBeDisabled();
  await page.getByLabelText("終了時刻").fill("12:00");
  await save.click();
  expect(onChange).toHaveBeenLastCalledWith({
    action: "save",
    schedule: expect.objectContaining({
      interval: { minutes: 120, until: "12:00" },
      time: "09:00",
    }) as unknown,
  });
});

it("makes a schedule that runs only once, and refuses a time in the past", async () => {
  const { onChange } = await openForm();
  await page.getByText("1回だけ", { exact: true }).click();
  await expect.element(page.getByText("曜日")).not.toBeInTheDocument();
  await expect.element(save).toBeEnabled();
  await page.getByLabelText("日付").fill("2020-01-31");
  await expect.element(page.getByText("今より後の日時にしてください")).toBeVisible();
  await expect.element(save).toBeDisabled();
  await page.getByLabelText("日付").fill("2099-01-31");
  await save.click();
  expect(onChange).toHaveBeenLastCalledWith({
    action: "save",
    schedule: expect.objectContaining({ date: "2099-01-31", time: "09:00" }) as unknown,
  });
});

it("tells the three kinds apart in the list, and opens each one as it was", async () => {
  const board = ScheduleBoardSchema.parse({
    runs: [],
    schedules: [
      { ...morning, date: "2099-01-31", id: "once", title: "単発" },
      { ...morning, date: "2020-01-31", id: "done", title: "済んだ単発" },
      { ...morning, id: "often", interval: { minutes: 60, until: "18:00" }, title: "見張り" },
      { ...morning, id: "seldom", interval: { minutes: 180, until: "18:00" }, title: "見回り" },
    ],
  });
  renderSchedules(board);
  await expect
    .element(
      row("単発")
        .first()
        .getByText(/1\/31 \(土\) に1回だけ/u),
    )
    .toBeVisible();
  await expect.element(row("済んだ単発").getByText("実行期間が終了しました")).toBeVisible();
  await expect.element(row("見張り").getByText(/^1時間ごと、18:00 まで/u)).toBeVisible();
  await expect.element(row("見回り").getByText(/^3時間ごと、18:00 まで/u)).toBeVisible();
  await page.getByRole("button", { name: "「見張り」を編集" }).click();
  await expect.element(page.getByLabelText("終了時刻")).toHaveValue("18:00");
  await page.getByRole("button", { name: "キャンセル" }).click();
  await page.getByRole("button", { exact: true, name: "「単発」を編集" }).click();
  await expect.element(page.getByLabelText("日付")).toHaveValue("2099-01-31");
});
