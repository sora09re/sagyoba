import {
  assert,
  commands,
  constant,
  modelRun,
  oneof,
  property,
  type Arbitrary,
  type Command,
} from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import { stateEditArbitrary, type StateEditAction } from "./state-diagram-edit-arbitrary";
import {
  findResurrectedStateElements,
  findStateDiagramIntegrityViolations,
} from "../studio-file/text-diagram-editing";
import { stateDiagramTemplate } from "../studio-file/text-diagram-template";
import type { StateDiagram } from "../studio-file/types";

/**
 * 状態遷移図を編集する純粋関数をランダムな順に実行し、どの順でも守るべき決まりを確かめる。
 * 操作の対象は、その時点の図にある要素から「何番目か」で選ぶ。
 */

type Action = StateEditAction | { readonly kind: "redo" } | { readonly kind: "undo" };

type Editor = {
  diagram: StateDiagram;
  redoStack: readonly StateDiagram[];
  undoStack: readonly StateDiagram[];
};

type Model = { readonly expectedRedo: StateDiagram[]; readonly expectedUndo: StateDiagram[] };

const actionArbitrary: Arbitrary<Action> = oneof(
  stateEditArbitrary,
  constant({ kind: "undo" as const }),
  constant({ kind: "redo" as const }),
);

function runAction(model: Model, editor: Editor, action: Action): string[] {
  if (action.kind === "undo" || action.kind === "redo") {
    return runHistoryAction(model, editor, action.kind);
  }
  if (!("apply" in action)) return [];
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
    ...findStateDiagramIntegrityViolations(after),
    ...findResurrectedStateElements(before, after, action.creates),
  ];
}

function runHistoryAction(model: Model, editor: Editor, kind: "redo" | "undo"): string[] {
  const before = editor.diagram;
  const expected = kind === "undo" ? runUndo(model, editor) : runRedo(model, editor);
  // 元に戻す・やり直すは、前の状態と完全に一致する。履歴がなければ何も変わらない。
  return editor.diagram === (expected ?? before)
    ? findStateDiagramIntegrityViolations(editor.diagram)
    : [`${kind} did not restore the expected diagram`];
}

function runUndo(model: Model, editor: Editor): StateDiagram | undefined {
  const expected = model.expectedUndo.pop();
  if (expected !== undefined) model.expectedRedo.unshift(editor.diagram);
  undo(editor);
  return expected;
}

function runRedo(model: Model, editor: Editor): StateDiagram | undefined {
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

function runAndUndoAll(editCommands: Iterable<Command<Model, Editor>>): StateDiagram {
  const editor: Editor = { diagram: stateDiagramTemplate, redoStack: [], undoStack: [] };
  modelRun(() => ({ model: { expectedRedo: [], expectedUndo: [] }, real: editor }), editCommands);
  while (editor.undoStack.length > 0) undo(editor);
  return editor.diagram;
}

describe("state diagram editing (model-based property test)", () => {
  it("keeps the hierarchy and transitions writable, and restores every step by undo", () => {
    const editCommands = commands([actionArbitrary.map((action) => new EditCommand(action))], {
      maxCommands: 40,
    });
    assert(
      property(editCommands, (generated) => {
        // 元に戻すを続けると、最初の図に完全に戻る。
        expect(runAndUndoAll(generated)).toBe(stateDiagramTemplate);
      }),
      { numRuns: 300 },
    );
  });
});
