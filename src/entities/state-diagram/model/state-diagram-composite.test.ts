import { describe, expect, it } from "vite-plus/test";
import {
  addStateDiagramTransition,
  canChangeStateKind,
  removeStateDiagramElements,
} from "./state-diagram-editing";
import { canConnectStates, toStateTransitionScope } from "./state-diagram-scope";
import { commitStatePositions } from "./state-diagram-positions";
import { copyStateDiagramStates, pasteStateDiagramStates } from "./state-diagram-clipboard";
import { findStateDiagramIntegrityViolations } from "./state-diagram-integrity";
import {
  groupStatesIntoComposite,
  planGroupStatesIntoComposite,
  planMoveStatesToComposite,
  removeStatesFromComposite,
  ungroupCompositeState,
} from "./state-diagram-composite";
import { layoutStateDiagram } from "./state-diagram-layout";
import { toStateBoundsMap, type StateBounds } from "./state-diagram-geometry";
import { generateStateDiagramMermaid } from "./state-diagram-mermaid";
import type { StateDiagram, StateDiagramModel, StateDiagramState } from "./state-diagram-types";

const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function state(
  id: string,
  kind: StateDiagramState["kind"] = "state",
  parentStateId?: string,
): StateDiagramState {
  const order = letters.indexOf(id) + 1;
  return { id, kind, label: id, order, parentStateId, position: { x: order * 200, y: 0 } };
}

function modelOf(diagram: StateDiagram): StateDiagramModel {
  return diagram.stateModel;
}

function boundsOf(diagram: StateDiagram, id: string): StateBounds {
  const bounds = toStateBoundsMap(modelOf(diagram)).get(id);
  if (bounds === undefined) throw new Error(`missing bounds of ${id}`);
  return bounds;
}

function overlaps(left: StateBounds, right: StateBounds): boolean {
  return (
    left.x < right.x + right.width &&
    right.x < left.x + left.width &&
    left.y < right.y + right.height &&
    right.y < left.y + left.height
  );
}

function diagramOf(
  states: readonly StateDiagramState[],
  transitions: readonly [string, string][] = [],
): StateDiagram {
  return {
    createdAt: "",
    id: "d",
    stateModel: {
      states,
      transitions: transitions.map(([fromStateId, toStateId], index) => ({
        fromStateId,
        id: `t${index}`,
        order: index + 1,
        toStateId,
      })),
    },
    title: "",
    type: "state",
    updatedAt: "",
  };
}

const nested = diagramOf([
  state("X", "composite"),
  state("A", "state", "X"),
  state("Y", "composite"),
  state("B", "state", "Y"),
  state("Z", "composite", "X"),
  state("C", "state", "Z"),
  state("R"),
  state("S", "start", "X"),
]);

describe("state transition scope", () => {
  const model = modelOf(nested);

  it("forbids states inside separate composites", () => {
    expect(toStateTransitionScope(model, "A", "B")).toEqual({
      ok: false,
      problem: "crossComposite",
    });
    expect(canConnectStates(model, "C", "B")).toBe(false);
  });

  it("allows nested scopes and writes them at the root", () => {
    expect(toStateTransitionScope(model, "C", "A")).toEqual({ ok: true, scopeStateId: undefined });
    expect(toStateTransitionScope(model, "A", "R")).toEqual({ ok: true, scopeStateId: undefined });
    expect(toStateTransitionScope(model, "X", "A")).toEqual({ ok: true, scopeStateId: undefined });
    expect(toStateTransitionScope(model, "Z", "A")).toEqual({ ok: true, scopeStateId: "X" });
  });

  it("keeps start and end inside their own composite", () => {
    expect(canConnectStates(model, "S", "A")).toBe(true);
    expect(canConnectStates(model, "S", "C")).toBe(false);
    expect(canConnectStates(model, "S", "R")).toBe(false);
    expect(canConnectStates(model, "A", "S")).toBe(false);
  });
});

describe("composite editing", () => {
  it("groups states inside the common composite and keeps transitions writable", () => {
    const diagram = diagramOf(
      [state("X", "composite"), state("A", "state", "X"), state("B", "state", "X")],
      [["A", "B"]],
    );
    const grouped = groupStatesIntoComposite(diagram, { stateIds: ["A"] });
    const composite = grouped.stateModel.states.find((item) => item.id === "state_1");
    expect(composite).toMatchObject({ kind: "composite", parentStateId: "X" });
    expect(grouped.stateModel.states.find((item) => item.id === "A")?.parentStateId).toBe(
      "state_1",
    );
    expect(findStateDiagramIntegrityViolations(grouped)).toEqual([]);
  });

  it("refuses to group or move when a transition would cross composites", () => {
    const diagram = diagramOf(
      [
        state("X", "composite"),
        state("A", "state", "X"),
        state("Y", "composite"),
        state("B", "state", "Y"),
      ],
      [["A", "X"]],
    );
    const model = modelOf(diagram);
    expect(planMoveStatesToComposite(model, ["X"], "Y").ok).toBe(true);
    const withTransition = diagramOf(
      [
        state("X", "composite"),
        state("A", "state", "X"),
        state("C", "state", "X"),
        state("Y", "composite"),
        state("B", "state", "Y"),
      ],
      [["A", "C"]],
    );
    const crossModel = modelOf(withTransition);
    expect(planMoveStatesToComposite(crossModel, ["A"], "Y")).toMatchObject({
      brokenTransitionCount: 1,
      ok: false,
    });
    expect(planGroupStatesIntoComposite(crossModel, ["A", "B"])).toMatchObject({ ok: false });
  });

  it("does not move a composite into itself or its children", () => {
    const model = modelOf(nested);
    expect(planMoveStatesToComposite(model, ["X"], "Z")).toMatchObject({
      ok: false,
      reason: "invalidTarget",
    });
  });

  it("ungroups to the parent level and removes transitions of the composite", () => {
    const diagram = diagramOf(
      [state("X", "composite"), state("A", "state", "X"), state("B")],
      [
        ["X", "B"],
        ["A", "B"],
      ],
    );
    const ungrouped = ungroupCompositeState(diagram, { stateId: "X" });
    expect(ungrouped.stateModel.states.map((item) => [item.id, item.parentStateId])).toEqual([
      ["A", undefined],
      ["B", undefined],
    ]);
    expect(ungrouped.stateModel.transitions.map((item) => item.id)).toEqual(["t1"]);
  });
});

describe("composite removal and positions", () => {
  it("removes composites with their contents", () => {
    const removed = removeStateDiagramElements(nested, { stateIds: ["X"], transitionIds: [] });
    expect(removed.stateModel.states.map((item) => item.id)).toEqual(["Y", "B", "R"]);
  });

  it("removes states from a composite one level up", () => {
    const moved = removeStatesFromComposite(nested, { stateIds: ["C"] });
    expect(moved.stateModel.states.find((item) => item.id === "C")?.parentStateId).toBe("X");
  });

  it("keeps the dropped positions only when the parents can change", () => {
    const diagram = diagramOf(
      [
        state("X", "composite"),
        state("A", "state", "X"),
        state("C", "state", "X"),
        state("Y", "composite"),
        state("B", "state", "Y"),
      ],
      [["A", "C"]],
    );
    const refused = commitStatePositions(diagram, {
      nextParentByStateId: new Map([["A", "Y"]]),
      updates: [{ stateId: "A", x: 999, y: 999 }],
    });
    expect(refused).toBe(diagram);
    const moved = commitStatePositions(diagram, {
      nextParentByStateId: new Map([["A", undefined]]),
      updates: [{ stateId: "A", x: 999, y: 999 }],
    });
    expect(moved.stateModel.states.find((item) => item.id === "A")).toMatchObject({
      position: { x: 999, y: 999 },
    });
  });

  it("does not change a composite with contents into another kind", () => {
    const model = modelOf(nested);
    expect(canChangeStateKind(model, "X", "state")).toBe(false);
    expect(canChangeStateKind(model, "R", "composite")).toBe(true);
  });

  it("refuses transitions that Mermaid cannot write", () => {
    expect(addStateDiagramTransition(nested, { fromStateId: "A", toStateId: "B" })).toBe(nested);
    expect(addStateDiagramTransition(nested, { fromStateId: "A", toStateId: "R" })).not.toBe(
      nested,
    );
  });
});

describe("state clipboard and layout", () => {
  it("copies composites with their contents and pastes them with new ids", () => {
    const diagram = diagramOf(
      [state("X", "composite"), state("A", "state", "X"), state("B", "state", "X")],
      [["A", "B"]],
    );
    const pasted = pasteStateDiagramStates(diagram, copyStateDiagramStates(diagram, ["X"]), {
      x: 32,
      y: 32,
    });
    expect(pasted.stateModel.states).toHaveLength(6);
    expect(pasted.stateModel.transitions).toHaveLength(2);
    expect(findStateDiagramIntegrityViolations(pasted)).toEqual([]);
  });

  it("lays out nested composites without overlapping siblings", () => {
    const laidOut = layoutStateDiagram(
      diagramOf(
        [
          state("X", "composite"),
          state("A", "state", "X"),
          state("B", "state", "X"),
          state("C"),
          state("D"),
        ],
        [
          ["A", "B"],
          ["X", "C"],
          ["C", "D"],
        ],
      ),
    );
    expect(overlaps(boundsOf(laidOut, "X"), boundsOf(laidOut, "C"))).toBe(false);
  });
});

describe("state diagram Mermaid output", () => {
  it("writes composite directions and empty composites as plain states", () => {
    const diagram = diagramOf([
      { ...state("X", "composite"), direction: "LR" },
      state("A", "state", "X"),
      state("E", "composite"),
    ]);
    expect(generateStateDiagramMermaid(diagram)).toBe(
      [
        "stateDiagram-v2",
        '  state "E" as E',
        '  state "X" as X {',
        "    direction LR",
        '    state "A" as A',
        "  }",
      ].join("\n"),
    );
  });
});
