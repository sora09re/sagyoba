import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../../entities/studio-file";
import type { StateDiagram } from "../../../../entities/state-diagram";

/** テストで使う、画面と同じ保存先。 */
export const repository = createIndexedDbFileRepository();

/**
 * ブラウザテストで、状態遷移図の画面をユーザーと同じ操作で動かす。
 * 対象の状態や複合状態は「画面で何番目か」で選び、数より大きい番号は数で割った余りを使う。
 * 押せないボタンや対象がない操作は、何もしない。
 */

/** 画面に出ている状態（複合状態を含む）の ID を並べ替えて返す。 */
export function readCanvasStateIds(container: HTMLElement): string[] {
  return [
    ...container.querySelectorAll<HTMLElement>(
      ".react-flow__node-state-node, .react-flow__node-state-composite",
    ),
  ]
    .map((node) => node.dataset.id ?? "")
    .toSorted();
}

/** 画面に出ている遷移の ID を並べ替えて返す。 */
export function readCanvasTransitionIds(container: HTMLElement): string[] {
  return [...container.querySelectorAll<HTMLElement>(".react-flow__edge")]
    .map((edge) => edge.dataset.id ?? "")
    .toSorted();
}

export async function readSavedStateDiagram(): Promise<StateDiagram> {
  const [summary] = await repository.list();
  const diagram = summary === undefined ? undefined : await repository.get(summary.id);
  if (diagram?.type !== "state") throw new Error("The state diagram was not saved.");
  return diagram;
}

/** 保存が終わり、保存された図と画面が3回続けて同じになるまで待つ。 */
export async function waitForSettledStateDiagram(
  container: HTMLElement,
  previous = "",
  stableCount = 0,
  attempt = 0,
): Promise<StateDiagram> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 60);
  });
  const diagram = await readSavedStateDiagram();
  const current = [
    diagram.updatedAt,
    readCanvasStateIds(container).join(","),
    readCanvasTransitionIds(container).join(","),
  ].join("|");
  const nextStableCount = current === previous ? stableCount + 1 : 0;
  return nextStableCount >= 2 || attempt >= 40
    ? diagram
    : waitForSettledStateDiagram(container, current, nextStableCount, attempt + 1);
}

/** 押せるボタンがあれば押す。押したかどうかを返す。 */
export async function clickButton(name: string): Promise<boolean> {
  const button = page
    .getByRole("button", { name, exact: true })
    .elements()
    .find((element) => element instanceof HTMLButtonElement && !element.disabled);
  if (button === undefined) return false;
  await withTimeout(name, userEvent.click(button, { force: true }));
  return true;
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

/**
 * 何番目かの状態のノード。ツールバーなどに隠れて中心を押せないノードは除く
 * （押すと上に重なったボタンを押してしまうため）。
 */
function stateNodeAt(container: HTMLElement, index: number): HTMLElement | undefined {
  return elementAt(
    [...container.querySelectorAll<HTMLElement>(".react-flow__node-state-node")].filter((node) =>
      isTopmostAtCenter(node),
    ),
    index,
  );
}

function isTopmostAtCenter(element: HTMLElement): boolean {
  const bounds = element.getBoundingClientRect();
  const hit = document.elementFromPoint(
    bounds.left + bounds.width / 2,
    bounds.top + bounds.height / 2,
  );
  return hit !== null && element.contains(hit);
}

/**
 * 入力欄からフォーカスを外して、キャンバスの操作としてキーを押す。
 * 開いたままの入力欄に届くと、図ではなく名前の文字が消える。
 */
export function pressCanvasKey(key: string): Promise<void> {
  if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
  return withTimeout("keyboard", userEvent.keyboard(key));
}

export async function clickState(container: HTMLElement, index: number, withShift: boolean) {
  const node = stateNodeAt(container, index);
  if (node === undefined) return;
  await withTimeout(
    "click state",
    userEvent.click(node, { force: true, modifiers: withShift ? ["Shift"] : [] }),
  );
}

/** 複合状態のラベルを押して選び、ツールバーのボタン（削除・解除）を押す。 */
export async function clickCompositeToolbar(
  container: HTMLElement,
  index: number,
  buttonName: "複合状態を削除" | "複合状態を解除",
) {
  const label = elementAt(
    [...container.querySelectorAll<HTMLElement>(".state-composite-label")],
    index,
  );
  if (label === undefined) return;
  await withTimeout("click composite", userEvent.click(label, { force: true }));
  await clickButton(buttonName);
}

/** 選んだ状態を複合状態にし、そのまま名前の入力を閉じる。 */
export async function groupSelection(): Promise<void> {
  if (!(await clickButton("複合状態にする"))) return;
  // 作れたときは名前の入力欄が出るまで待ってから閉じる（作れないときは案内だけが出る）。
  await waitForElement("input.state-composite-label-input, .state-canvas-notice");
  await userEvent.keyboard("{Escape}");
}

async function waitForElement(selector: string, attempt = 0): Promise<void> {
  if (document.querySelector(selector) !== null || attempt >= 40) return;
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 50);
  });
  await waitForElement(selector, attempt + 1);
}

export async function moveSelectionToComposite(index: number) {
  if (!(await clickButton("複合状態に移す"))) return;
  const item = elementAt(
    page
      .getByRole("menuitem")
      .elements()
      .filter(
        (element) => !(element instanceof HTMLElement && element.dataset.disabled !== undefined),
      ),
    index,
  );
  await withTimeout(
    "choose composite",
    item === undefined ? userEvent.keyboard("{Escape}") : userEvent.click(item),
  );
}

/** 遷移のラベルを押して選ぶ。 */
export async function clickTransitionLabel(container: HTMLElement, index: number) {
  const label = elementAt(
    [...container.querySelectorAll<HTMLElement>(".state-transition-label")],
    index,
  );
  if (label !== undefined) {
    await withTimeout("click transition", userEvent.click(label, { force: true }));
  }
}

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 8), max - 8);
}

export async function dragState(
  container: HTMLElement,
  move: { readonly dx: number; readonly dy: number; readonly state: number },
) {
  const node = stateNodeAt(container, move.state);
  const pane = container.querySelector<HTMLElement>(".react-flow__pane");
  if (node === undefined || pane === null) return;
  const bounds = node.getBoundingClientRect();
  const paneBounds = pane.getBoundingClientRect();
  const centerX = bounds.left + bounds.width / 2 - paneBounds.left;
  const centerY = bounds.top + bounds.height / 2 - paneBounds.top;
  await withTimeout(
    "drag state",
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

/** つなぐ点から、別の状態の上までドラッグして遷移を引く。 */
export async function connectStates(
  container: HTMLElement,
  connection: { readonly from: number; readonly to: number },
) {
  const from = stateNodeAt(container, connection.from);
  const to = stateNodeAt(container, connection.to);
  const handle = from?.querySelector<HTMLElement>(".react-flow__handle-right");
  if (handle === undefined || handle === null || to === undefined) return;
  await withTimeout("connect states", userEvent.dragAndDrop(handle, to, { force: true, steps: 6 }));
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
