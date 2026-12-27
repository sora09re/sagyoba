import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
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

type EditorCase = {
  readonly label: string;
  readonly name: string;
  readonly open: "click" | "double-click";
  readonly textbox: string;
};

const editorCases: readonly EditorCase[] = [
  { label: nodeLabel, name: "node", open: "double-click", textbox: "ノードのタイトル" },
  { label: ".flow-edge-label", name: "edge", open: "click", textbox: "接続ラベル" },
  {
    label: ".flow-group-label",
    name: "group",
    open: "double-click",
    textbox: "グループのタイトル",
  },
];

beforeEach(resetStudio);

afterEach(closeStudio);

describe("図の上の名前の欄", () => {
  it.each(editorCases)(
    "$name: Shift+Enter で改行し、Enter で決めると、図の上も2行になる",
    async (editorCase) => {
      const { label } = editorCase;
      await renderFlowchart();
      const field = await openEditor(editorCase);
      const oneLineHeight = heightOf(field);

      await userEvent.keyboard("一行目{Shift>}{Enter}{/Shift}二行目");
      await expect.element(field).toHaveValue("一行目\n二行目");
      expect(heightOf(field)).toBeGreaterThan(oneLineHeight + 10);

      await userEvent.keyboard("{Enter}");
      await expect.poll(readSavedMermaid).toContain("一行目<br/>二行目");
      await clearSelection();
      await expect.poll(() => lineTops(label)).toHaveLength(2);
    },
  );

  it.each(editorCases)(
    "$name: 行を増やしても、書いている文字がほかの箱やボタンに隠れない",
    async (editorCase) => {
      await renderFlowchart();
      const field = await openEditor(editorCase);

      await userEvent.keyboard("{Shift>}{Enter}{Enter}{Enter}{Enter}{/Shift}");
      await expect.element(field).toHaveValue("\n\n\n\n");
      expect(countHiddenPoints(field.element())).toBe(0);
    },
  );

  it.each(editorCases.filter(({ open }) => open === "double-click"))(
    "$name: 改行したあとの Escape で、元の名前に戻す",
    async (editorCase) => {
      await renderFlowchart();
      const before = await readSavedMermaid();
      const field = await openEditor(editorCase);

      await userEvent.keyboard("一行目{Shift>}{Enter}{/Shift}二行目{Escape}");
      await expect.element(field).not.toBeInTheDocument();
      expect(lineTops(editorCase.label)).toHaveLength(1);
      expect(await readSavedMermaid()).toBe(before);
    },
  );
});

describe("名前の行が多いとき", () => {
  it.each(
    [
      ["円柱", "[(⏎)]", ".flow-node-frame-outline"],
      ["底に線のある円柱", "@{ shape: lin-cyl, label: ⏎ }", ".flow-node-frame-detail:last-child"],
    ].flatMap(([name, shape, base]) =>
      [1, 2, 3, 4, 5].map((count) => ({ base, count, name, shape })),
    ),
  )("$name: $count 行の名前の上と下の余白がそろう", async ({ base, count, shape }) => {
    const label = Array.from({ length: count }, () => "在庫").join("<br>");
    await renderFlowchart({ code: `flowchart LR\n  a${shape.replace("⏎", `"${label}"`)}` });
    await waitForLabel(nodeLabel);
    await expect.poll(() => lineTops(nodeLabel)).toHaveLength(count);

    await expect.poll(() => Math.abs(measureGapDifference(base))).toBeLessThanOrEqual(1);
  });

  it("デプロイメントノードの長い名前を編集しても、折り返して隠れない", async () => {
    await renderFlowchart({
      code: `flowchart LR
  %% sagyoba-mode: c4-deployment
  subgraph g["サーバー"]
    a["アプリ"]
  end`,
    });
    const field = await openEditor(editorCases[2]);
    await userEvent.fill(field, "とても長いデプロイメントノードの名前".repeat(3));

    const { clientHeight, scrollHeight } = field.element();
    expect(scrollHeight).toBeLessThanOrEqual(clientHeight);
  });
});

async function openEditor({ label, open, textbox }: EditorCase) {
  await waitForLabel(label);
  const field = page.getByRole("textbox", { name: textbox, exact: true });

  if (open === "double-click") {
    await userEvent.dblClick(findElement(label));
  } else {
    await userEvent.click(findElement(label));
    await userEvent.tripleClick(field);
  }

  await expect.element(field).toHaveFocus();
  return field;
}

function countHiddenPoints(field: Element): number {
  const { height, left, top, width } = field.getBoundingClientRect();
  const ratios = [0.1, 0.3, 0.5, 0.7, 0.9];

  return ratios
    .flatMap((x) => ratios.map((y) => ({ x: left + width * x, y: top + height * y })))
    .filter(({ x, y }) => document.elementFromPoint(x, y) !== field).length;
}

function measureGapDifference(base: string): number {
  const node = '[data-id="a"]';
  const range = document.createRange();
  range.selectNodeContents(findElement(nodeLabel).element());
  const text = range.getBoundingClientRect();
  const bottomOf = (selector: string) =>
    findElement(`${node} ${selector}`).element().getBoundingClientRect().bottom;

  return text.top - bottomOf(".flow-node-frame-detail") - (bottomOf(base) - text.bottom);
}
