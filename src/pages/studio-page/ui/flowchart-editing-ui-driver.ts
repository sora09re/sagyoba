import { expect } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../features/studio-file";
import type { FlowchartDiagram } from "../../../entities/flowchart";

/** テストで使う、画面と同じ保存先。 */
export const repository = createIndexedDbFileRepository();

/**
 * ブラウザテストで、フローチャートの画面をユーザーと同じ操作で動かす。
 * 対象のノードやグループは「画面で何番目か」で選び、数より大きい番号は数で割った余りを使う。
 * 押せないボタンや対象がない操作は、何もしない。
 */

/**
 * 入力欄からフォーカスを外して、キャンバスの操作としてキーを押す。
 * 開いたままの入力欄に届くと、図ではなく名前の文字が消える。
 */
export function pressCanvasKey(key: string): Promise<void> {
  if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur();
  return withTimeout("keyboard", userEvent.keyboard(`{${key}}`));
}

/** 選んだノードをグループにし、そのままタイトルの入力を閉じる。 */
export async function groupSelection(): Promise<void> {
  if (await clickButton("グループにする")) await userEvent.keyboard("{Escape}");
}

/** 画面に出ているノードの ID を並べ替えて返す。 */
export function readCanvasNodeIds(container: HTMLElement): string[] {
  return [...container.querySelectorAll<HTMLElement>(".react-flow__node-flow-node")]
    .map((node) => node.dataset.id ?? "")
    .toSorted();
}

export async function readSavedDiagram(): Promise<FlowchartDiagram> {
  const [summary] = await repository.list();
  const diagram = summary === undefined ? undefined : await repository.get(summary.id);
  if (diagram?.type !== "flowchart") throw new Error("The flowchart was not saved.");
  return diagram;
}

/** 保存が終わり、保存された図と画面のノードが続けて同じになるまで待つ。 */
export async function waitForSettledDiagram(
  container: HTMLElement,
  previous = "",
  attempt = 0,
): Promise<FlowchartDiagram> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 60);
  });
  const diagram = await readSavedDiagram();
  const current = `${diagram.updatedAt}|${readCanvasNodeIds(container).join(",")}`;
  return current === previous || attempt >= 40
    ? diagram
    : waitForSettledDiagram(container, current, attempt + 1);
}

/** 押せるボタンがあれば押す。押したかどうかを返す。 */
export async function clickButton(name: string): Promise<boolean> {
  const button = page
    .getByRole("button", { name, exact: true })
    .elements()
    .find((element) => element instanceof HTMLButtonElement && !element.disabled);
  if (button === undefined) return false;
  await uncover(button, name);
  await withTimeout(name, userEvent.click(button, { force: true }));
  return true;
}

/** ボタンの真ん中で、上に重なっているもの。 */
function findCover(button: Element): Element | undefined {
  const { height, left, top, width } = button.getBoundingClientRect();
  const front = document.elementFromPoint(left + width / 2, top + height / 2);
  return front === null || button.contains(front) ? undefined : front;
}

/**
 * ボタンが見えるようにする。開いたままの選択肢の一覧は、ユーザーと同じく先に閉じる。
 * ほかのものに隠れていたら失敗にする。そのまま押すと、上に重なった別のボタンが押される。
 */
async function uncover(button: Element, name: string) {
  const isUnderList = () => findCover(button)?.matches("[data-portal] *") ?? false;
  if (isUnderList()) {
    await userEvent.keyboard("{Escape}");
    await expect.poll(isUnderList).toBe(false);
  }
  const cover = findCover(button);
  if (cover !== undefined) throw new Error(`"${name}" is covered by "${cover.className}"`);
}

/** 操作が終わらないときに、どの操作で止まったかが分かるように失敗させる。 */
async function withTimeout(name: string, action: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`"${name}" did not finish`));
    }, 5000);
  });
  try {
    await Promise.race([action, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

function elementAt<T extends Element>(elements: readonly T[], index: number): T | undefined {
  return elements.length === 0 ? undefined : elements[index % elements.length];
}

function nodeAt(container: HTMLElement, index: number): HTMLElement | undefined {
  return elementAt(
    [...container.querySelectorAll<HTMLElement>(".react-flow__node-flow-node")],
    index,
  );
}

export async function clickNode(container: HTMLElement, index: number, withShift: boolean) {
  const node = nodeAt(container, index);
  if (node === undefined) return;
  // 範囲選択のあとは選択の枠がノードに重なる。ユーザーと同じく、その位置をそのままクリックする。
  await withTimeout(
    "click node",
    userEvent.click(node, { force: true, modifiers: withShift ? ["Shift"] : [] }),
  );
}

/** 選んだものの編集の吹き出しを開き、その中のボタンを押す。 */
export async function clickInEditor(name: string): Promise<void> {
  if (!(await clickButton("選んだものを編集する"))) return;
  await expect.element(page.getByRole("region", { name: "選んだものの編集" })).toBeVisible();
  await clickButton(name);
}

/** グループのタイトルを押して選び、編集の吹き出しのボタン（削除・解除）を押す。 */
export async function clickGroupAction(
  container: HTMLElement,
  index: number,
  buttonName: "グループを削除" | "グループを解除",
) {
  const label = elementAt([...container.querySelectorAll<HTMLElement>(".flow-group-label")], index);
  if (label === undefined) return;
  await withTimeout("click group", userEvent.click(label, { force: true }));
  // グループの選択は、描き直した後に伝わる。
  await expect
    .element(page.getByRole("button", { name: "選んだものを編集する" }))
    .toBeInTheDocument();
  await clickInEditor(buttonName);
}

export async function moveSelectionToGroup(index: number) {
  if (!(await clickButton("グループに移す"))) return;
  // 今いるグループの項目は押せない。
  const items = page
    .getByRole("menuitem")
    .elements()
    .filter((element) => !element.hasAttribute("disabled"));
  const item = elementAt(items, index);
  await withTimeout(
    "choose group",
    item === undefined ? userEvent.keyboard("{Escape}") : userEvent.click(item),
  );
}

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 8), max - 8);
}

export async function dragNode(
  container: HTMLElement,
  move: { readonly dx: number; readonly dy: number; readonly node: number },
) {
  const node = nodeAt(container, move.node);
  const pane = container.querySelector<HTMLElement>(".react-flow__pane");
  if (node === undefined || pane === null) return;
  const bounds = node.getBoundingClientRect();
  const paneBounds = pane.getBoundingClientRect();
  const centerX = bounds.left + bounds.width / 2 - paneBounds.left;
  const centerY = bounds.top + bounds.height / 2 - paneBounds.top;
  await withTimeout(
    "drag node",
    userEvent.dragAndDrop(node, pane, {
      force: true,
      steps: 6,
      sourcePosition: { x: bounds.width / 2, y: bounds.height / 2 },
      targetPosition: {
        x: clamp(centerX + move.dx, paneBounds.width),
        y: clamp(centerY + move.dy, paneBounds.height),
      },
    }),
  );
}

export async function selectAllWithRectangle(container: HTMLElement) {
  const pane = container.querySelector<HTMLElement>(".react-flow__pane");
  if (pane === null) return;
  const bounds = pane.getBoundingClientRect();
  await userEvent.keyboard("{Shift>}");
  await withTimeout(
    "box select",
    userEvent.dragAndDrop(pane, pane, {
      force: true,
      sourcePosition: { x: 4, y: 4 },
      targetPosition: { x: bounds.width - 4, y: bounds.height - 4 },
    }),
  );
  await userEvent.keyboard("{/Shift}");
}
