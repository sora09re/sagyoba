import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { fileName, findCell, openColumn, readNames, renderTable } from "./table-harness";

const tasks = "名前\t済み\tメモ\n検索\tTRUE\t\n画面\tFALSE\t\n公開\t\t\n";
const findCheckbox = (row: number, name: string) =>
  page.getByRole("checkbox", { name: `${row}行目の「${name}」` });

it("shows a column of booleans as checkboxes", async () => {
  const { readSaved } = await renderTable(tasks);
  await expect.element(findCheckbox(1, "済み")).toBeChecked();
  await expect.element(findCheckbox(3, "済み")).not.toBeChecked();
  await userEvent.click(findCheckbox(3, "済み"));
  await expect.poll(readSaved).toContain("公開\tTRUE\t\n");
  await expect.poll(() => document.activeElement).toBe(findCell(3, 1));
  await userEvent.keyboard("{ArrowUp} ");
  await expect.poll(readSaved).toContain("画面\tTRUE\t\n");
  await userEvent.keyboard("{Enter}");
  await expect.poll(readSaved).toContain("画面\tFALSE\t\n");
  // 四角の横の、セルの空いた所でも切り替わる。
  await userEvent.click(findCell(1, 1), { position: { x: 80, y: 20 } });
  await expect.poll(readSaved).toContain("検索\tFALSE\t\n");
  await openColumn("済み");
  await userEvent.click(page.getByRole("checkbox", { name: "チェックあり" }));
  await userEvent.keyboard("{Escape}");
  await expect.poll(readNames).toStrictEqual(["公開"]);
});

it("makes an empty column checkboxes, and turns them back into text", async () => {
  const { readSaved, send } = await renderTable(tasks);
  await openColumn("メモ");
  await userEvent.click(page.getByRole("switch", { name: "チェックボックスで表示" }));
  await userEvent.keyboard("{Escape}");
  expect(send).toHaveBeenCalledWith({ answers: { "checkbox:メモ": true }, name: fileName });
  expect(readSaved()).toBe(tasks);
  await userEvent.click(findCheckbox(2, "メモ"));
  await expect.poll(readSaved).toContain("画面\tFALSE\ttrue\n");
  await openColumn("済み");
  await userEvent.click(page.getByRole("switch", { name: "チェックボックスで表示" }));
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => findCell(1, 1).textContent).toBe("TRUE");
});

it("checks a box in the opened row", async () => {
  const { readSaved } = await renderTable(tasks);
  await userEvent.click(page.getByRole("button", { name: "「画面」を開く" }));
  await userEvent.click(page.getByRole("dialog").getByRole("checkbox", { name: "済み" }));
  await expect.poll(readSaved).toContain("画面\tTRUE\t\n");
});
