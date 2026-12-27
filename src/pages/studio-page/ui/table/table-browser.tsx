import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { fileName, findCell, openColumn, readNames, renderTable } from "./table-harness";

const list = "名前\t状態\t数\n検索\t未着手\t10\n画面\t作業中\t2\n公開\t未着手\t\n";

const readTint = (row: number) =>
  findCell(row, 1).querySelector<HTMLElement>(".table-cell-text")?.dataset.tint;

function paste(target: Element, text: string, html = "") {
  const clipboardData = new DataTransfer();
  clipboardData.setData("text/plain", text);
  clipboardData.setData("text/html", html);
  target.dispatchEvent(
    new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }),
  );
}

it("writes a pressed cell, and moves down with Enter", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(findCell(1, 0));
  await userEvent.keyboard("と置換{Enter}");
  await expect.poll(readSaved).toBe(list.replace("検索", "検索と置換"));
  await expect.poll(() => document.activeElement).toBe(findCell(2, 0));
  await userEvent.keyboard("{ArrowRight}{Enter}{Escape}{Delete}");
  await expect.poll(readSaved).toContain("画面\t\t2");
  await expect.poll(() => document.activeElement).toBe(findCell(2, 1));
});

it("keeps line breaks in one line of the file", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(findCell(3, 2));
  await userEvent.keyboard("a{Shift>}{Enter}{/Shift}b{Tab}");
  await expect.poll(readSaved).toContain("公開\t未着手\ta\\nb\n");
  expect(findCell(3, 2).textContent).toBe("a\nb");
});

it("offers the values already used in the column", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(findCell(1, 1));
  await userEvent.click(page.getByRole("option", { name: "作業中" }));
  await expect.poll(readSaved).toContain("検索\t作業中\t10");
  // 候補があっても、書いた文のまま決められる。
  await userEvent.click(findCell(3, 1));
  await userEvent.clear(page.getByRole("textbox", { name: "3行目の「状態」" }));
  await userEvent.keyboard("作{Enter}");
  await expect.poll(readSaved).toContain("公開\t作\t");
});

it("does not lose what is being written when AI adds a row above", async () => {
  const { readSaved, receive } = await renderTable(list);
  await userEvent.click(findCell(2, 2));
  await userEvent.keyboard("0");
  receive(list.replace("検索", "追加\t完了\t1\n検索"));
  await userEvent.keyboard("0{Enter}");
  await expect.poll(readSaved).toContain("追加\t完了\t1\n検索\t未着手\t10\n画面\t作業中\t200\n");
});

it("sorts, filters, and searches without changing the file", async () => {
  const { readSaved } = await renderTable(list);
  await openColumn("数");
  await userEvent.click(page.getByRole("button", { name: "昇順で並べる" }));
  await expect.poll(readNames).toStrictEqual(["画面", "検索", "公開"]);
  await openColumn("状態");
  await userEvent.click(page.getByRole("checkbox", { name: "未着手" }));
  await userEvent.keyboard("{Escape}");
  await expect.poll(readNames).toStrictEqual(["検索", "公開"]);
  await expect.element(page.getByText("2件 / 全3件")).toBeVisible();
  await userEvent.fill(page.getByRole("textbox", { name: "表の中を検索" }), "公");
  await expect.poll(readNames).toStrictEqual(["公開"]);
  await userEvent.click(page.getByRole("button", { name: "すべての行を表示" }));
  await expect.poll(readNames).toStrictEqual(["画面", "検索", "公開"]);
  expect(readSaved()).toBe(list);
});

it("copies the shown rows as a Markdown table", async () => {
  await renderTable(list);
  const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  await openColumn("数");
  await userEvent.click(page.getByRole("button", { name: "降順で並べる" }));
  await userEvent.keyboard("{Escape}");
  await userEvent.fill(page.getByRole("textbox", { name: "表の中を検索" }), "未着手");
  await expect.poll(readNames).toStrictEqual(["検索", "公開"]);
  await userEvent.click(page.getByRole("button", { name: "Markdown としてコピー" }));
  expect(writeText).toHaveBeenCalledWith(
    "| 名前 | 状態 | 数 |\n| --- | --- | --- |\n| 検索 | 未着手 | 10 |\n| 公開 | 未着手 |  |",
  );
  await expect.element(page.getByRole("button", { name: "コピーしました。" })).toBeVisible();
  writeText.mockRestore();
});

it("adds a row and starts writing it", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(page.getByRole("button", { name: "行を追加" }));
  await expect.element(page.getByRole("textbox", { name: "4行目の「名前」" })).toHaveFocus();
  await userEvent.keyboard("検索{Enter}");
  await expect.poll(readSaved).toBe(`${list}検索 (2)\t\t\n`);
  await expect.poll(() => document.activeElement).toBe(findCell(4, 0));
});

it("adds, renames, and removes a column", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(page.getByRole("button", { name: "列を追加" }));
  await userEvent.keyboard("担当{Enter}");
  await expect.poll(readSaved).toContain("名前\t状態\t数\t担当\n");
  await openColumn("数");
  await userEvent.click(page.getByRole("button", { name: "名前を変える" }));
  await userEvent.fill(page.getByRole("textbox", { name: "列の名前" }), "件数");
  await userEvent.keyboard("{Enter}");
  await expect.poll(readSaved).toContain("名前\t状態\t件数\t担当\n");
  await openColumn("件数");
  await userEvent.click(page.getByRole("button", { name: "列を削除" }));
  await expect.poll(readSaved).toContain("名前\t状態\t担当\n検索\t未着手\n");
});

const findHeader = (name: string) => page.getByRole("columnheader", { exact: true, name });
const moved = "名前\t数\t状態\n検索\t10\t未着手\n画面\t2\t作業中\n公開\t\t未着手\n";

it("moves a column with its cells by dragging its name", async () => {
  const { readSaved } = await renderTable(list);
  // 右半分で離すと後ろに、左半分で離すと前に入る。
  await userEvent.dragAndDrop(findHeader("状態"), findHeader("数"), {
    targetPosition: { x: 90, y: 15 },
  });
  await expect.poll(readSaved).toBe(moved);
  // 1列目は行の名前なので、その前で離しても、すぐ後ろに入る。
  await userEvent.dragAndDrop(findHeader("状態"), findHeader("名前"), {
    targetPosition: { x: 5, y: 15 },
  });
  await expect.poll(readSaved).toBe(list);
  await userEvent.dragAndDrop(findHeader("名前"), findHeader("数"));
  expect(readSaved()).toBe(list);
  expect(document.querySelector("[data-drop-side], [data-dragged=true]")).toBeNull();
});

it("moves a column from its menu, and keeps the filter on it", async () => {
  const { readSaved } = await renderTable(list);
  await openColumn("状態");
  await expect.element(page.getByRole("button", { exact: true, name: "左へ" })).toBeDisabled();
  await userEvent.click(page.getByRole("checkbox", { name: "未着手" }));
  await userEvent.click(page.getByRole("button", { exact: true, name: "右へ" }));
  await expect.poll(readSaved).toBe(moved);
  await expect.poll(readNames).toStrictEqual(["検索", "公開"]);
  await openColumn("名前");
  await expect.element(page.getByRole("button", { name: "名前を変える" })).toBeVisible();
  expect(page.getByRole("button", { exact: true, name: "右へ" }).elements()).toHaveLength(0);
});

const openRow = async (row: number) => {
  await userEvent.click(page.getByRole("button", { name: `${row}行目を選択` }), {
    button: "right",
  });
};
const findRowHeader = (row: number) => page.getByRole("button", { name: `${row}行目を選択` });
const lines = list.split("\n");
const toList = (...order: readonly number[]) =>
  [0, ...order].map((index) => `${lines[index]}\n`).join("");

it("adds a row between rows, and starts writing it", async () => {
  const { readSaved } = await renderTable(list);
  await openRow(2);
  await userEvent.click(page.getByRole("menuitem", { name: "上に行を追加" }));
  await expect.element(page.getByRole("textbox", { name: "2行目の「名前」" })).toHaveFocus();
  // メニューが閉じきっても、書く所からフォーカスが外れない。
  await expect.poll(() => document.querySelector("[role=menu]")).toBeNull();
  await expect.element(page.getByRole("textbox", { name: "2行目の「名前」" })).toHaveFocus();
  // もう空の行があっても、足した行のほうに書く。
  await userEvent.keyboard("{Escape}");
  await openRow(1);
  await userEvent.click(page.getByRole("menuitem", { name: "下に行を追加" }));
  await expect.element(page.getByRole("textbox", { name: "2行目の「名前」" })).toHaveFocus();
  await userEvent.keyboard("追加{Enter}");
  await expect.poll(readSaved).toBe(list.replace("画面", "追加\t\t\n\t\t\n画面"));
});

it("adds a row next to a filtered row while the details are open", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(page.getByRole("button", { name: "「公開」を開く" }));
  await userEvent.fill(page.getByRole("textbox", { name: "表の中を検索" }), "公開");
  await expect.poll(readNames).toStrictEqual(["公開"]);
  await openRow(3);
  await userEvent.click(page.getByRole("menuitem", { name: "上に行を追加" }));
  await expect.element(page.getByRole("textbox", { name: "3行目の「名前」" })).toHaveFocus();
  await userEvent.keyboard("追加{Enter}");
  await expect.poll(readSaved).toBe(list.replace("公開", "追加\t\t\n公開"));
});

it("moves a row by dragging its number", async () => {
  const { readSaved } = await renderTable(list);
  // 下半分で離すとその下に、上半分で離すとその上に入る。
  await userEvent.dragAndDrop(findRowHeader(1), findCell(3, 1), {
    targetPosition: { x: 20, y: 34 },
  });
  await expect.poll(readSaved).toBe(toList(2, 3, 1));
  await userEvent.dragAndDrop(findRowHeader(3), findCell(1, 1), {
    targetPosition: { x: 20, y: 4 },
  });
  await expect.poll(readSaved).toBe(list);
  expect(document.querySelector("[data-drop-side], [data-dragged=true]")).toBeNull();
});

it("moves a row from its menu, past the row shown next to it", async () => {
  const { readSaved } = await renderTable(list);
  await openRow(1);
  await expect.element(page.getByRole("menuitem", { name: "上へ" })).toBeDisabled();
  await userEvent.click(page.getByRole("menuitem", { name: "下へ" }));
  await expect.poll(readSaved).toBe(toList(2, 1, 3));
  // 続けて動かせるよう、動いた行の番号にフォーカスを残す。
  await expect.element(findRowHeader(2)).toHaveFocus();
  await userEvent.fill(page.getByRole("textbox", { name: "表の中を検索" }), "未着手");
  await expect.poll(readNames).toStrictEqual(["検索", "公開"]);
  await openRow(3);
  await userEvent.click(page.getByRole("menuitem", { name: "上へ" }));
  await expect.poll(readSaved).toBe(toList(2, 3, 1));
});

it("does not move or insert rows while a column is sorted", async () => {
  const { readSaved } = await renderTable(list);
  await openColumn("数");
  await userEvent.click(page.getByRole("button", { name: "昇順で並べる" }));
  await expect.poll(readNames).toStrictEqual(["画面", "検索", "公開"]);
  await openRow(1);
  await expect.poll(() => page.getByRole("menuitem", { disabled: true }).elements().length).toBe(4);
  await userEvent.keyboard("{Escape}");
  await userEvent.dragAndDrop(findRowHeader(1), findCell(3, 1));
  expect(readSaved()).toBe(list);
});

it("pastes cells from a spreadsheet, and a sentence as one cell", async () => {
  const { readSaved } = await renderTable(list);
  findCell(3, 1).focus();
  paste(findCell(3, 1), '完了\t"1\n2"\r\n済み\t3\r\n');
  await expect.poll(readSaved).toContain("公開\t完了\t1\\n2\n\t済み\t3\n");
  await userEvent.click(findCell(1, 2));
  const input = page.getByRole("textbox", { name: "1行目の「数」" }).element();
  paste(input, "a\tb");
  await expect.poll(readSaved).toContain("名前\t状態\t数\t列 4\n検索\t未着手\ta\tb\n");
});

it("starts an empty file from a pasted table", async () => {
  const { readSaved } = await renderTable("");
  paste(page.getByRole("textbox", { name: "表の貼り付け" }).element(), "a\tb\nx\ty");
  await expect.poll(readSaved).toBe("a\tb\nx\ty\n");
});

it("opens a row, and keeps it open when its name changes", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(page.getByRole("button", { name: "「画面」を開く" }));
  const details = page.getByRole("dialog", { name: "2行目の詳細" });
  await userEvent.fill(details.getByRole("textbox", { name: "名前" }), "新しい画面");
  await userEvent.fill(details.getByRole("textbox", { name: "状態" }), "完了");
  await userEvent.keyboard("{Escape}");
  await expect.poll(readSaved).toContain("新しい画面\t完了\t2\n");
  await expect.poll(() => document.querySelector(".table-details")).toBeNull();
});

it("removes the opened row", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(page.getByRole("button", { name: "「画面」を開く" }));
  await userEvent.click(page.getByRole("button", { name: "行を削除" }));
  await expect.poll(readSaved).toBe(list.replace("画面\t作業中\t2\n", ""));
  expect(document.querySelector(".table-details")).toBeNull();
});

it("comments on a row by the value of its first column", async () => {
  const log = `${JSON.stringify({ by: "user", id: "c-1", on: "画面", text: "これは何？" })}\n`;
  const { start } = await renderTable(list, log);
  await expect
    .poll(() => document.querySelector(".table-row-pins")?.closest("tr")?.dataset.cardId)
    .toBe("画面#0");
  await userEvent.click(page.getByRole("button", { name: "「公開」にコメントする" }));
  await userEvent.keyboard("いつ？");
  await userEvent.keyboard("{Meta>}{Enter}{/Meta}");
  await expect.poll(() => start.mock.calls.at(0)?.slice(0, 2)).toStrictEqual(["公開", "いつ？"]);
});

it("colors the values of a column, and remembers it outside the file", async () => {
  const { readSaved, send } = await renderTable(list);
  await openColumn("状態");
  await userEvent.click(page.getByRole("switch", { name: "値に色を付ける" }));
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => readTint(1)).toBeDefined();
  expect(readTint(1)).toBe(readTint(3));
  expect(readTint(1)).not.toBe(readTint(2));
  expect(send).toHaveBeenCalledWith({ answers: { "tint:状態": true }, name: fileName });
  expect(readSaved()).toBe(list);
});
