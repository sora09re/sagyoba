import { describe, expect, it } from "vite-plus/test";
import { toStateBoundsMap, type StateBounds } from "./state-diagram-geometry";
import { layoutStateDiagram } from "./state-diagram-layout";
import type { StateDiagram, StateDiagramState } from "./state-diagram-types";

const ids = ["S", "A", "B", "C", "D"] as const;

function diagramWithCycles(): StateDiagram {
  const states: StateDiagramState[] = ids.map((id, index) => ({
    id,
    kind: id === "S" ? "start" : "state",
    label: id,
    order: index + 1,
    position: { x: index * 200, y: 0 },
  }));
  const pairs = [
    ["S", "A"],
    ["A", "B"],
    ["B", "C"],
    ["C", "D"],
    ["D", "A"],
    ["D", "B"],
  ] as const;
  return {
    createdAt: "",
    id: "cycles",
    stateModel: {
      states,
      transitions: pairs.map(([fromStateId, toStateId], index) => ({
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

function boundsOf(diagram: StateDiagram, id: string): StateBounds {
  const bounds = toStateBoundsMap(diagram.stateModel).get(id);
  if (bounds === undefined) throw new Error(`missing bounds of ${id}`);
  return bounds;
}

describe("state layout with cycles", () => {
  it("ranks states by the order without transitions going back", () => {
    const laidOut = layoutStateDiagram(diagramWithCycles());
    const bounds = ["A", "B", "C", "D"].map((id) => boundsOf(laidOut, id));
    const tops = bounds.map((item) => item.y);
    expect(tops).toEqual(tops.toSorted((left, right) => left - right));
    // 戻る遷移があっても、一本の列に並ぶ（横にずれない）。
    expect(new Set(bounds.map((item) => item.x + item.width / 2)).size).toBe(1);
  });
});
