import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { findCell, openColumn, readNames, renderTable } from "./table-harness";

const list = "名前\t状態\na\t済み\nb\t\nc\t済み\nd\t\ne\t済み\n";
const findNumber = (row: number) =>
  page.getByRole("button", { exact: true, name: `${row}行目を選択` });
const readSelected = () =>
  [...document.querySelectorAll('.table-row[aria-selected="true"] [data-cell-column="0"]')]
    .map(({ textContent }) => textContent)
    .join("");

it("selects rows by their numbers, and deletes them at once", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(findNumber(4));
  await userEvent.click(findNumber(2), { modifiers: ["Shift"] });
  await expect.poll(readSelected).toBe("bcd");
  await userEvent.click(findNumber(3), { modifiers: ["ControlOrMeta"] });
  await expect.poll(readSelected).toBe("bd");
  await expect.element(page.getByText("2行を選択中")).toBeVisible();
  await userEvent.click(page.getByRole("button", { exact: true, name: "削除" }));
  await expect.poll(readSaved).toBe("名前\t状態\na\t済み\nc\t済み\ne\t済み\n");
  await expect.poll(() => document.querySelector(".table-selection")).toBeNull();
});

it("deletes the selected rows with the Delete key, and not while writing a cell", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(findNumber(1));
  await userEvent.keyboard("{Escape}");
  await expect.poll(readSelected).toBe("");
  await userEvent.click(findNumber(1));
  // セルに移ると、選択は外れる。
  await userEvent.click(findCell(2, 1));
  await expect.poll(readSelected).toBe("");
  await userEvent.keyboard("x{Backspace}{Escape}");
  expect(readSaved()).toBe(list);
  await userEvent.click(findNumber(1));
  await userEvent.keyboard("{Delete}");
  await expect.poll(readSaved).toBe(list.replace("a\t済み\n", ""));
});

it("keeps the selection when its menu opens, and selects another row otherwise", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(findNumber(1));
  await userEvent.click(findNumber(2), { modifiers: ["Shift"] });
  await userEvent.click(findNumber(2), { button: "right" });
  await expect.element(page.getByRole("menuitem", { name: "2行を削除" })).toBeVisible();
  await userEvent.click(page.getByRole("menuitem", { name: "下へ" }));
  await expect.poll(readNames).toStrictEqual(["c", "a", "b", "d", "e"]);
  await expect.poll(readSelected).toBe("ab");
  await userEvent.click(findNumber(5), { button: "right" });
  await userEvent.click(page.getByRole("menuitem", { exact: true, name: "行を削除" }));
  await expect.poll(readSaved).toBe("名前\t状態\nc\t済み\na\t済み\nb\t\nd\t\n");
});

it("moves the selected rows together by dragging one of them", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(findNumber(1));
  await userEvent.click(findNumber(3), { modifiers: ["ControlOrMeta"] });
  await userEvent.dragAndDrop(findNumber(3), findCell(5, 1), { targetPosition: { x: 20, y: 34 } });
  await expect.poll(readSaved).toBe("名前\t状態\nb\t\nd\t\ne\t済み\na\t済み\nc\t済み\n");
  await expect.poll(readSelected).toBe("ac");
});

it("never deletes a row that the filter hides", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(page.getByRole("button", { name: "すべての行を選択" }));
  await expect.poll(readSelected).toBe("abcde");
  await openColumn("状態");
  await userEvent.click(page.getByRole("checkbox", { name: "済み" }));
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByText("3行を選択中")).toBeVisible();
  await userEvent.click(page.getByRole("button", { exact: true, name: "削除" }));
  await expect.poll(readSaved).toBe("名前\t状態\nb\t\nd\t\n");
});

it("adds rows one by one when pressed with a finger", async () => {
  const original = globalThis.matchMedia.bind(globalThis);
  const matchMedia = vi
    .spyOn(globalThis, "matchMedia")
    .mockImplementation((query) => original(query.replace("(hover: none)", "all")));
  await renderTable(list);
  await userEvent.click(findNumber(1));
  await userEvent.click(findNumber(3));
  await expect.poll(readSelected).toBe("ac");
  await userEvent.click(findNumber(1));
  await expect.poll(readSelected).toBe("c");
  matchMedia.mockRestore();
});
