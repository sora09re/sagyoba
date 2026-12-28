import { MantineProvider } from "@mantine/core";
import {
  assert,
  asyncModelRun,
  asyncProperty,
  commands,
  constant,
  constantFrom,
  integer,
  nat,
  oneof,
  record,
  type Arbitrary,
  type AsyncCommand,
} from "fast-check";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  findResurrectedStateElements,
  findStateDiagramIntegrityViolations,
  type StateDiagram,
  type StateDiagramElementKind,
} from "../../../../entities/state-diagram";
import { describeChange, findCanvasMismatch, isSameDiagram } from "./state-diagram-ui-checks";
import {
  clickButton,
  clickCompositeToolbar,
  clickState,
  clickTransitionLabel,
  connectStates,
  dragState,
  groupSelection,
  moveSelectionToComposite,
  pressCanvasKey,
  repository,
  selectAllWithRectangle,
  waitForSettledStateDiagram,
} from "./state-diagram-ui-driver";
import { StudioPage } from "../studio-page";
import "@mantine/core/styles.css";
import "../studio-page.css";

/**
 * 画面全体（保存、元に戻すの履歴、React Flow のノード一覧、ドラッグ中の位置）をつないだ状態で、
 * 状態遷移図のユーザー操作をランダムな順に実行し、保存された図と画面が決まりを守るかを確かめる。
 * 1回あたり数秒かかるため、通常は12通りにする。VITE_PROPERTY_RUNS で増やせる。
 */

type UiAction = {
  /** その操作で新しく作ってよい要素。undefined は元に戻す・やり直すを表す。 */
  readonly creates: readonly StateDiagramElementKind[] | undefined;
  readonly label: string;
  readonly run: (container: HTMLElement) => Promise<unknown>;
};

type Model = { readonly expectedRedo: StateDiagram[]; readonly expectedUndo: StateDiagram[] };
type Real = { readonly container: HTMLElement; diagram: StateDiagram };

const numRuns = Number(import.meta.env.VITE_PROPERTY_RUNS ?? 12);
/** 失敗した例をもう一度試すときは、VITE_PROPERTY_SEED と VITE_PROPERTY_PATH を渡す。 */
const replay = toReplay(import.meta.env.VITE_PROPERTY_SEED, import.meta.env.VITE_PROPERTY_PATH);

function toReplay(
  seed: unknown,
  path: unknown,
): { readonly path?: string; readonly seed?: number } {
  return typeof seed === "string" && typeof path === "string" ? { path, seed: Number(seed) } : {};
}
const index = nat({ max: 12 });

const initialSource = `stateDiagram-v2
[*] --> Idle
state "待機" as Idle
state "作業" as Work {
  [*] --> Editing
  state "編集中" as Editing
  state "確認" as Review {
    Checking
  }
  Editing --> Review: submit
}
state "完了" as Done
Idle --> Work: start
Work --> Done: finish
Done --> [*]`;

function action<Input>(
  name: string,
  input: Arbitrary<Input>,
  creates: UiAction["creates"],
  run: (container: HTMLElement, value: Input) => Promise<unknown>,
): Arbitrary<UiAction> {
  return input.map((value) => ({
    creates,
    label: `${name}(${JSON.stringify(value)})`,
    run: (container) => run(container, value),
  }));
}

const drag = record({
  dx: integer({ min: -160, max: 160 }),
  dy: integer({ min: -160, max: 160 }),
  state: index,
});

/** よく使う操作（選択・削除・追加・ドラッグなど）を多めに選ぶ。 */
const uiActionArbitrary = oneof(
  { arbitrary: action("click", index, [], (c, value) => clickState(c, value, false)), weight: 3 },
  {
    arbitrary: action("shiftClick", index, [], (c, value) => clickState(c, value, true)),
    weight: 2,
  },
  { arbitrary: action("clickTransition", index, [], clickTransitionLabel), weight: 1 },
  { arbitrary: action("boxSelect", constant(0), [], selectAllWithRectangle), weight: 1 },
  {
    arbitrary: action("deleteKey", constantFrom("{Backspace}", "{Delete}"), [], (_, key) =>
      pressCanvasKey(key),
    ),
    weight: 3,
  },
  {
    arbitrary: action("addState", constant(0), ["states"], () => clickButton("状態を追加")),
    weight: 2,
  },
  {
    arbitrary: action("addTransition", constant(0), ["transitions"], () =>
      clickButton("遷移を追加"),
    ),
    weight: 1,
  },
  {
    arbitrary: action(
      "connect",
      record({ from: index, to: index }),
      ["transitions"],
      connectStates,
    ),
    weight: 2,
  },
  { arbitrary: action("group", constant(0), ["states"], groupSelection), weight: 2 },
  {
    arbitrary: action(
      "compositeToolbar",
      record({ button: constantFrom("複合状態を削除", "複合状態を解除"), composite: index }),
      [],
      (c, value) => clickCompositeToolbar(c, value.composite, value.button),
    ),
    weight: 2,
  },
  {
    arbitrary: action("moveToComposite", index, [], (_, value) => moveSelectionToComposite(value)),
    weight: 1,
  },
  {
    arbitrary: action("removeFromComposite", constant(0), [], () =>
      clickButton("複合状態から外す"),
    ),
    weight: 1,
  },
  {
    arbitrary: action("copy", constant(0), [], () => clickButton("選択した状態をコピー")),
    weight: 1,
  },
  {
    arbitrary: action("paste", constant(0), ["states", "transitions"], () =>
      clickButton("状態を貼り付け"),
    ),
    weight: 1,
  },
  { arbitrary: action("drag", drag, [], dragState), weight: 3 },
  { arbitrary: action("autoLayout", constant(0), [], () => clickButton("自動整列")), weight: 1 },
  { arbitrary: action("undo", constant(0), undefined, () => clickButton("元に戻す")), weight: 2 },
  { arbitrary: action("redo", constant(0), undefined, () => clickButton("やり直す")), weight: 1 },
);

class UiCommand implements AsyncCommand<Model, Real> {
  private readonly action: UiAction;

  constructor(uiAction: UiAction) {
    this.action = uiAction;
  }

  check(): boolean {
    return true;
  }

  async run(model: Model, real: Real): Promise<void> {
    const before = real.diagram;
    await this.action.run(real.container);
    const after = await waitForSettledStateDiagram(real.container);
    real.diagram = after;
    const violations = [
      ...findStateDiagramIntegrityViolations(after),
      ...findCanvasMismatch(real.container, after),
      ...verifyChange(model, before, after, this.action),
    ];
    if (violations.length > 0) {
      throw new Error([...violations, describeChange(before, after)].join("\n"));
    }
  }

  toString(): string {
    return this.action.label;
  }
}

function verifyChange(
  model: Model,
  before: StateDiagram,
  after: StateDiagram,
  uiAction: UiAction,
): string[] {
  if (uiAction.creates === undefined) return verifyHistory(model, before, after, uiAction.label);
  if (!isSameDiagram(before, after)) {
    model.expectedUndo.push(before);
    model.expectedRedo.length = 0;
  }
  return findResurrectedStateElements(before, after, uiAction.creates);
}

/** 元に戻す・やり直すは、前の状態と完全に一致する。履歴がなければ何も変わらない。 */
function verifyHistory(
  model: Model,
  before: StateDiagram,
  after: StateDiagram,
  label: string,
): string[] {
  const isUndo = label.startsWith("undo");
  const expected = isUndo ? model.expectedUndo.pop() : model.expectedRedo.shift();
  if (expected !== undefined && isUndo) model.expectedRedo.unshift(before);
  if (expected !== undefined && !isUndo) model.expectedUndo.push(before);
  return isSameDiagram(after, expected ?? before)
    ? []
    : [`${label} did not restore the expected diagram`];
}

/** 元に戻すを続け、最初の図まで1つずつ前の状態に戻ることを確かめる。 */
async function undoAll(model: Model, real: Real): Promise<StateDiagram> {
  const expected = model.expectedUndo.pop();
  if (expected === undefined) return real.diagram;
  await clickButton("元に戻す");
  real.diagram = await waitForSettledStateDiagram(real.container);
  if (!isSameDiagram(real.diagram, expected)) {
    throw new Error(`undo did not restore the diagram\n${describeChange(expected, real.diagram)}`);
  }
  return undoAll(model, real);
}

async function renderStudio() {
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <StudioPage />
    </MantineProvider>,
  );
  await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
  await page.getByRole("textbox", { name: "Mermaid コード", exact: true }).fill(initialSource);
  await page.getByRole("button", { name: "インポート", exact: true }).click();
  await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(9);
  await userEvent.click(container.querySelector(".react-flow__pane") ?? container);
  const real: Real = { container, diagram: await waitForSettledStateDiagram(container) };
  const cleanup = () => {
    root.unmount();
    container.remove();
  };
  return { cleanup, real };
}

async function runScenario(uiCommands: Iterable<AsyncCommand<Model, Real>>) {
  const { cleanup, real } = await renderStudio();
  const initial = real.diagram;
  const model: Model = { expectedRedo: [], expectedUndo: [] };
  try {
    await asyncModelRun(() => ({ model, real }), uiCommands);
    // 元に戻すを続けると、最初の図に戻る。
    expect(isSameDiagram(await undoAll(model, real), initial)).toBe(true);
  } finally {
    cleanup();
  }
}

beforeEach(async () => {
  await page.viewport(1400, 900);
});

it("keeps the saved state diagram and the canvas consistent for random sequences of edits", async () => {
  const uiCommands = commands([uiActionArbitrary.map((uiAction) => new UiCommand(uiAction))], {
    maxCommands: 16,
    size: "+1",
  });
  await assert(asyncProperty(uiCommands, runScenario), { endOnFailure: true, numRuns, ...replay });
}, 900_000);
