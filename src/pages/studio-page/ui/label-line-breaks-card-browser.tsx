import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  clearSelection,
  closeStudio,
  findElement,
  heightOf,
  lineTops,
  nodeLabel,
  readSavedMermaid,
  renderFlowchart,
  resetStudio,
  waitForLabel,
} from "./label-line-breaks-driver";

beforeEach(resetStudio);

afterEach(() => {
  closeStudio();
  vi.restoreAllMocks();
});

describe("選んだものの編集の欄", () => {
  it("Shift+Enter で改行し、Enter で決めると、図の上も2行になる", async () => {
    await renderFlowchart();
    await waitForLabel(nodeLabel);
    await userEvent.click(findElement(nodeLabel));
    await page.getByRole("button", { name: "選んだものを編集する" }).click();
    const field = page
      .getByRole("region", { name: "選んだものの編集" })
      .getByRole("textbox", { name: "ノードのテキスト", exact: true });
    await userEvent.tripleClick(field);
    const oneLineHeight = heightOf(field);

    await userEvent.keyboard("一行目{Shift>}{Enter}{/Shift}二行目");
    await expect.element(field).toHaveValue("一行目\n二行目");
    expect(heightOf(field)).toBeGreaterThan(oneLineHeight + 10);

    await userEvent.keyboard("{Enter}");
    await expect.element(field).not.toHaveFocus();
    await expect.poll(readSavedMermaid).toContain("一行目<br/>二行目");
    await clearSelection();
    await expect.poll(() => lineTops(nodeLabel)).toHaveLength(2);
  });

  it("欄の中で Tab を押しても全文を選ばず、ほかの欄から Tab で入ったときだけ選ぶ", async () => {
    await renderFlowchart();
    const field = await openNodeCard();
    const textarea = toTextarea(field);
    textarea.setSelectionRange(1, 1);

    for (const type of ["keydown", "keyup"]) {
      textarea.dispatchEvent(
        new KeyboardEvent(type, { bubbles: true, isComposing: true, key: "Tab" }),
      );
    }
    expect([textarea.selectionStart, textarea.selectionEnd]).toEqual([1, 1]);

    await userEvent.keyboard("{Tab}");
    await expect.element(field).not.toHaveFocus();
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect.element(field).toHaveFocus();
    expect([textarea.selectionStart, textarea.selectionEnd]).toEqual([0, 2]);
  });

  it("幅を超える長い行を、横にスクロールできる", async () => {
    await renderFlowchart();
    const field = await openNodeCard();
    await userEvent.fill(field, "長い名前".repeat(40));
    const textarea = toTextarea(field);
    textarea.scrollLeft = 0;

    await userEvent.wheel(field, { delta: { x: 150 } });
    await expect.poll(() => textarea.scrollLeft).toBeGreaterThan(0);
  });

  it("スマホでは、名前が入っていても、外を押すと閉じる", async () => {
    await renderFlowchart();
    await openNodeCard();
    const card = page.getByRole("region", { name: "選んだものの編集" });
    vi.spyOn(window, "matchMedia").mockReturnValue(matchMedia("all"));

    const nodeNotCoveredByCard = findElement(nodeLabel);
    await userEvent.click(nodeNotCoveredByCard);
    await expect.element(card).not.toBeInTheDocument();
  });
});

async function openNodeCard() {
  await waitForLabel(nodeLabel);
  await userEvent.click(findElement(nodeLabel));
  await page.getByRole("button", { name: "選んだものを編集する" }).click();
  const field = page
    .getByRole("region", { name: "選んだものの編集" })
    .getByRole("textbox", { name: "ノードのテキスト", exact: true });
  await expect.element(field).toHaveFocus();
  return field;
}

function toTextarea(field: ReturnType<typeof page.getByRole>): HTMLTextAreaElement {
  const element = field.element();

  if (!(element instanceof HTMLTextAreaElement)) {
    throw new TypeError("The field is not a textarea.");
  }

  return element;
}
