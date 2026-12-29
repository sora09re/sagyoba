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
import { page } from "vite-plus/test/browser/context";
import {
  findFlowchartIntegrityViolations,
  findResurrectedElements,
  type FlowchartDiagram,
  type FlowchartElementKind,
} from "@/entities/flowchart";
import {
  clickButton,
  clickGroupAction,
  clickInEditor,
  clickNode,
  dragNode,
  groupSelection,
  moveSelectionToGroup,
  pressCanvasKey,
  readCanvasNodeIds,
  readSavedDiagram,
  repository,
  selectAllWithRectangle,
  waitForSettledDiagram,
} from "./flowchart-editing-ui-driver";
import { sampleFlowchart } from "./flowchart-canvas/sample-flowchart-fixture";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

/**
 * 画面全体（保存、元に戻すの履歴、React Flow のノード一覧、位置の下書き）をつないだ状態で、
 * ユーザー操作をランダムな順に実行し、保存された図と画面が決まりを守るかを確かめる。
 * 1回あたり2秒ほどかかるため、通常は20通りにする。VITE_PROPERTY_RUNS で増やせる。
 */

type UiAction = {
  /** その操作で新しく作ってよい要素。undefined は元に戻す・やり直すを表す。 */
  readonly creates: readonly FlowchartElementKind[] | undefined;
  readonly label: string;
  readonly run: (container: HTMLElement) => Promise<unknown>;
};

/** テストが覚えておく、元に戻す・やり直すで現れるべき図の列。 */
type Model = {
  readonly expectedRedo: FlowchartDiagram[];
  readonly expectedUndo: FlowchartDiagram[];
};

type Real = {
  readonly container: HTMLElement;
  diagram: FlowchartDiagram;
};

const numRuns = Number(import.meta.env.VITE_PROPERTY_RUNS ?? 20);
const index = nat({ max: 12 });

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

/** よく使う操作（選択・削除・追加など）を多めに選ぶ。 */
const uiActionArbitrary = oneof(
  {
    arbitrary: action("click", index, [], (container, node) => clickNode(container, node, false)),
    weight: 3,
  },
  {
    arbitrary: action("shiftClick", index, [], (container, node) =>
      clickNode(container, node, true),
    ),
    weight: 3,
  },
  { arbitrary: action("boxSelect", constant(0), [], selectAllWithRectangle), weight: 1 },
  {
    arbitrary: action("deleteKey", constantFrom("Backspace", "Delete"), [], (_, key) =>
      pressCanvasKey(key),
    ),
    weight: 3,
  },
  {
    arbitrary: action("inspectorDelete", constant(0), [], () => clickInEditor("ノードを削除")),
    weight: 1,
  },
  {
    arbitrary: action("addNode", constant(0), ["nodes"], () => clickButton("ノードを追加")),
    weight: 3,
  },
  { arbitrary: action("group", constant(0), ["groups"], groupSelection), weight: 2 },
  {
    arbitrary: action(
      "groupToolbar",
      record({ group: index, button: constantFrom("グループを削除", "グループを解除") }),
      [],
      (container, value) => clickGroupAction(container, value.group, value.button),
    ),
    weight: 2,
  },
  {
    arbitrary: action("moveToGroup", index, [], (_, group) => moveSelectionToGroup(group)),
    weight: 1,
  },
  {
    arbitrary: action("removeFromGroup", constant(0), [], () => clickButton("グループから外す")),
    weight: 1,
  },
  {
    arbitrary: action("copy", constant(0), [], () => clickButton("選択ノードをコピー")),
    weight: 1,
  },
  {
    arbitrary: action("paste", constant(0), ["nodes", "edges"], () =>
      clickButton("ノードを貼り付け"),
    ),
    weight: 1,
  },
  {
    arbitrary: action(
      "drag",
      record({
        node: index,
        dx: integer({ min: -120, max: 120 }),
        dy: integer({ min: -120, max: 120 }),
      }),
      [],
      dragNode,
    ),
    weight: 2,
  },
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
    const after = await waitForSettledDiagram(real.container);
    real.diagram = after;
    const violations = [
      ...findFlowchartIntegrityViolations(after),
      ...findCanvasMismatch(real.container, after),
      ...verifyChange(model, before, after, this.action.creates, this.action.label),
    ];
    if (violations.length > 0) throw new Error(violations.join("\n"));
  }

  toString(): string {
    return this.action.label;
  }
}

/** 画面のノードは、保存された図のノードと一致する。 */
function findCanvasMismatch(container: HTMLElement, diagram: FlowchartDiagram): string[] {
  const canvasIds = readCanvasNodeIds(container).join(",");
  const savedIds = diagram.nodes
    .map((node) => node.id)
    .toSorted()
    .join(",");
  return canvasIds === savedIds ? [] : [`canvas shows [${canvasIds}] but saved [${savedIds}]`];
}

function verifyChange(
  model: Model,
  before: FlowchartDiagram,
  after: FlowchartDiagram,
  creates: UiAction["creates"],
  label: string,
): string[] {
  if (creates === undefined) return verifyHistory(model, before, after, label);
  if (!isSameDiagram(before, after)) {
    model.expectedUndo.push(before);
    model.expectedRedo.length = 0;
  }
  return findResurrectedElements(before, after, creates);
}

/** 元に戻す・やり直すは、前の状態と完全に一致する。履歴がなければ何も変わらない。 */
function verifyHistory(
  model: Model,
  before: FlowchartDiagram,
  after: FlowchartDiagram,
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

function isSameDiagram(left: FlowchartDiagram, right: FlowchartDiagram): boolean {
  return JSON.stringify({ ...left, updatedAt: "" }) === JSON.stringify({ ...right, updatedAt: "" });
}

/** 元に戻すを続け、最初の図まで1つずつ前の状態に戻ることを確かめる。 */
async function undoAll(model: Model, real: Real): Promise<FlowchartDiagram> {
  const expected = model.expectedUndo.pop();
  if (expected === undefined) return real.diagram;
  await clickButton("元に戻す");
  real.diagram = await waitForSettledDiagram(real.container);
  if (!isSameDiagram(real.diagram, expected)) throw new Error("undo did not restore the diagram");
  return undoAll(model, real);
}

async function renderStudio() {
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
  await repository.createFromTemplate({ template: sampleFlowchart, title: "見本のフローチャート" });
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <StudioPage />
    </MantineProvider>,
  );
  await expect.poll(() => readCanvasNodeIds(container)).toHaveLength(4);
  const real: Real = { container, diagram: await readSavedDiagram() };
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

it("keeps the saved diagram and the canvas consistent for random sequences of edits", async () => {
  const uiCommands = commands([uiActionArbitrary.map((uiAction) => new UiCommand(uiAction))], {
    maxCommands: 16,
    size: "+1",
  });
  await assert(asyncProperty(uiCommands, runScenario), {
    endOnFailure: true,
    numRuns,
  });
}, 600_000);
