import {
  array as arrayOf,
  assert,
  commands,
  constant,
  integer,
  modelRun,
  nat,
  oneof,
  property,
  record,
  type Arbitrary,
  type Command,
} from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import { copyFlowchartNodes, pasteFlowchartNodes } from "./flowchart-clipboard";
import { addEdge } from "./flowchart-edge";
import { addNode, moveNodePosition } from "./flowchart-diagram";
import {
  findFlowchartIntegrityViolations,
  findResurrectedElements,
  type FlowchartElementKind,
} from "./flowchart-diagram-integrity";
import { removeEdge, removeElements, removeNode } from "./flowchart-diagram-removal";
import { assignGroupToGroup, deleteGroup, groupNodes, ungroup } from "./flowchart-group";
import { moveNodesToGroup, removeNodesFromGroup } from "./flowchart-group-membership";
import type { FlowchartDiagram } from "./types";

/**
 * 図を編集する操作をランダムな順に実行し、どの順でも守るべき決まりを確かめる（モデルベースのテスト）。
 * 操作の対象は、その時点の図にある要素から「何番目か」で選ぶ。
 */

type Index = number;

type EditKind =
  | "addEdge"
  | "addNode"
  | "assignGroupToGroup"
  | "copyPaste"
  | "deleteGroup"
  | "groupNodes"
  | "moveNode"
  | "moveNodesToGroup"
  | "removeEdge"
  | "removeElements"
  | "removeNode"
  | "removeNodesFromGroup"
  | "ungroup";

type EditAction = {
  readonly apply: (diagram: FlowchartDiagram) => FlowchartDiagram;
  readonly input: unknown;
  readonly kind: EditKind;
};

type Action = EditAction | { readonly kind: "redo" } | { readonly kind: "undo" };

/** 図とその履歴。エディターの元に戻す・やり直すと同じ決まりで動かす。 */
type Editor = {
  diagram: FlowchartDiagram;
  redoStack: readonly FlowchartDiagram[];
  undoStack: readonly FlowchartDiagram[];
};

/** テストが覚えておく、元に戻す・やり直すで現れるべき図の列。 */
type Model = {
  readonly expectedRedo: FlowchartDiagram[];
  readonly expectedUndo: FlowchartDiagram[];
};

const index = nat({ max: 20 });
const indexes = arrayOf(index, { minLength: 1, maxLength: 3 });

function at<T>(items: readonly T[], position: Index): T | undefined {
  return items.length === 0 ? undefined : items[position % items.length];
}

function nodeIdsAt(diagram: FlowchartDiagram, positions: readonly Index[]): string[] {
  return [...new Set(positions.flatMap((position) => at(diagram.nodes, position)?.id ?? []))];
}

function nodeIdAt(diagram: FlowchartDiagram, position: Index): string {
  return at(diagram.nodes, position)?.id ?? "";
}

function groupIdAt(diagram: FlowchartDiagram, position: Index): string | undefined {
  return at(diagram.groups ?? [], position)?.id;
}

function edit<Input>(
  kind: EditKind,
  input: Arbitrary<Input>,
  apply: (diagram: FlowchartDiagram, value: Input) => FlowchartDiagram,
): Arbitrary<Action> {
  return input.map((value) => ({ apply: (diagram) => apply(diagram, value), input: value, kind }));
}

/** 存在しない ID を渡したときは、各関数が図をそのまま返す。 */
const actionArbitrary: Arbitrary<Action> = oneof(
  edit("addNode", constant({}), (diagram) => addNode(diagram)),
  edit("addEdge", record({ from: index, to: index }), (diagram, value) =>
    addEdge(diagram, {
      from: { id: nodeIdAt(diagram, value.from), type: "node" },
      to: { id: nodeIdAt(diagram, value.to), type: "node" },
    }),
  ),
  edit("removeNode", index, (diagram, value) =>
    removeNode(diagram, { nodeId: nodeIdAt(diagram, value) }),
  ),
  edit("removeEdge", index, (diagram, value) =>
    removeEdge(diagram, { edgeId: at(diagram.edges, value)?.id ?? "" }),
  ),
  edit("removeElements", record({ edge: index, nodes: indexes }), (diagram, value) =>
    removeElements(diagram, {
      edgeIds: [at(diagram.edges, value.edge)?.id ?? ""],
      nodeIds: nodeIdsAt(diagram, value.nodes),
    }),
  ),
  edit("groupNodes", indexes, (diagram, value) =>
    groupNodes(diagram, { nodeIds: nodeIdsAt(diagram, value) }),
  ),
  edit("ungroup", index, (diagram, value) =>
    ungroup(diagram, { groupId: groupIdAt(diagram, value) ?? "" }),
  ),
  edit("deleteGroup", index, (diagram, value) =>
    deleteGroup(diagram, { groupId: groupIdAt(diagram, value) ?? "" }),
  ),
  edit("moveNodesToGroup", record({ group: index, nodes: indexes }), (diagram, value) =>
    moveNodesToGroup(diagram, {
      groupId: groupIdAt(diagram, value.group),
      nodeIds: nodeIdsAt(diagram, value.nodes),
    }),
  ),
  edit("removeNodesFromGroup", indexes, (diagram, value) =>
    removeNodesFromGroup(diagram, { nodeIds: nodeIdsAt(diagram, value) }),
  ),
  edit("assignGroupToGroup", record({ group: index, parent: index }), (diagram, value) =>
    assignGroupToGroup(diagram, {
      groupId: groupIdAt(diagram, value.group) ?? "",
      parentGroupId: groupIdAt(diagram, value.parent),
    }),
  ),
  edit(
    "moveNode",
    record({
      node: index,
      x: integer({ min: -200, max: 600 }),
      y: integer({ min: -200, max: 600 }),
    }),
    (diagram, value) =>
      moveNodePosition(diagram, { nodeId: nodeIdAt(diagram, value.node), x: value.x, y: value.y }),
  ),
  edit("copyPaste", indexes, (diagram, value) =>
    pasteFlowchartNodes(diagram, copyFlowchartNodes(diagram, nodeIdsAt(diagram, value))),
  ),
  constant({ kind: "undo" as const }),
  constant({ kind: "redo" as const }),
);

/** 各操作で新しく作ってよい要素の種類。 */
const creatableKinds: { readonly [Kind in EditKind]: readonly FlowchartElementKind[] } = {
  addEdge: ["edges"],
  addNode: ["nodes"],
  assignGroupToGroup: [],
  copyPaste: ["nodes", "edges"],
  deleteGroup: [],
  groupNodes: ["groups"],
  moveNode: [],
  moveNodesToGroup: [],
  removeEdge: [],
  removeElements: [],
  removeNode: [],
  removeNodesFromGroup: [],
  ungroup: [],
};

/** 1つの操作を実行し、守られなかった決まりを文で返す。 */
function runAction(model: Model, editor: Editor, action: Action): string[] {
  if (action.kind === "undo" || action.kind === "redo") {
    return runHistoryAction(model, editor, action.kind);
  }

  const before = editor.diagram;
  const after = action.apply(before);

  if (after !== before) {
    editor.diagram = after;
    editor.undoStack = [...editor.undoStack, before];
    editor.redoStack = [];
    model.expectedUndo.push(before);
    model.expectedRedo.length = 0;
  }

  return [
    ...findFlowchartIntegrityViolations(after),
    ...findResurrectedElements(before, after, creatableKinds[action.kind]),
  ];
}

function runHistoryAction(model: Model, editor: Editor, kind: "redo" | "undo"): string[] {
  const before = editor.diagram;
  const expected = kind === "undo" ? runUndo(model, editor) : runRedo(model, editor);

  // 元に戻す・やり直すは、前の状態と完全に一致する。履歴がなければ何も変わらない。
  return editor.diagram === (expected ?? before)
    ? findFlowchartIntegrityViolations(editor.diagram)
    : [`${kind} did not restore the expected diagram`];
}

/** 元に戻し、テストが覚えている「戻るべき図」を返す。 */
function runUndo(model: Model, editor: Editor): FlowchartDiagram | undefined {
  const expected = model.expectedUndo.pop();
  if (expected !== undefined) model.expectedRedo.unshift(editor.diagram);
  undo(editor);
  return expected;
}

function runRedo(model: Model, editor: Editor): FlowchartDiagram | undefined {
  const expected = model.expectedRedo.shift();
  if (expected !== undefined) model.expectedUndo.push(editor.diagram);
  redo(editor);
  return expected;
}

function undo(editor: Editor): void {
  const previous = editor.undoStack.at(-1);
  if (previous === undefined) return;
  editor.redoStack = [editor.diagram, ...editor.redoStack];
  editor.undoStack = editor.undoStack.slice(0, -1);
  editor.diagram = previous;
}

function redo(editor: Editor): void {
  const [next, ...redoStack] = editor.redoStack;
  if (next === undefined) return;
  editor.undoStack = [...editor.undoStack, editor.diagram];
  editor.redoStack = redoStack;
  editor.diagram = next;
}

class EditCommand implements Command<Model, Editor> {
  private readonly action: Action;

  constructor(action: Action) {
    this.action = action;
  }

  check(): boolean {
    return true;
  }

  run(model: Model, editor: Editor): void {
    const violations = runAction(model, editor, this.action);
    if (violations.length > 0) throw new Error(violations.join("\n"));
  }

  toString(): string {
    return "input" in this.action
      ? `${this.action.kind}(${JSON.stringify(this.action.input)})`
      : this.action.kind;
  }
}

function runAndUndoAll(editCommands: Iterable<Command<Model, Editor>>): FlowchartDiagram {
  const editor: Editor = { diagram: sampleFlowchart, redoStack: [], undoStack: [] };
  modelRun(() => ({ model: { expectedRedo: [], expectedUndo: [] }, real: editor }), editCommands);
  while (editor.undoStack.length > 0) undo(editor);
  return editor.diagram;
}

describe("flowchart editing (model-based property test)", () => {
  it("keeps references consistent and never brings back deleted elements except by undo", () => {
    const editCommands = commands([actionArbitrary.map((action) => new EditCommand(action))], {
      maxCommands: 40,
    });

    assert(
      property(editCommands, (generated) => {
        // 元に戻すを続けると、最初の図に完全に戻る。
        expect(runAndUndoAll(generated)).toBe(sampleFlowchart);
      }),
      { numRuns: 300 },
    );
  });
});
