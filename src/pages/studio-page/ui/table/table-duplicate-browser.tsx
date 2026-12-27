import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { openColumn, renderTable } from "./table-harness";

const list = "名前\t状態\t数\n検索\t未着手\t10\n画面\t作業中\t2\n公開\t未着手\t\n";

const pressDuplicate = async (row: number) => {
  await userEvent.click(page.getByRole("button", { name: `${row}行目を選択` }), {
    button: "right",
  });
  await userEvent.click(page.getByRole("menuitem", { name: "行を複製" }));
};

it("duplicates a row, and starts writing its name", async () => {
  const { readSaved } = await renderTable(list);
  await pressDuplicate(1);
  const duplicated = list.replace("画面", "検索 (2)\t未着手\t10\n画面");
  await expect.poll(readSaved).toBe(duplicated);
  await expect.poll(() => document.querySelector("[role=menu]")).toBeNull();
  await expect.element(page.getByRole("textbox", { name: "2行目の「名前」" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  // 列で並べているあいだも、複製できる。
  await openColumn("数");
  await userEvent.click(page.getByRole("button", { name: "昇順で並べる" }));
  await pressDuplicate(3);
  await expect.element(page.getByRole("textbox", { name: "4行目の「名前」" })).toHaveFocus();
  await expect.poll(readSaved).toBe(duplicated.replace("公開", "画面 (2)\t作業中\t2\n公開"));
});
