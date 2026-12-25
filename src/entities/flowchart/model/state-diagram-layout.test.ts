import { describe, expect, it } from "vite-plus/test";
import { toStateBoundsMap, toStateNodeSize, type StateBounds } from "./state-diagram-geometry";
import { layoutStateDiagram } from "./state-diagram-layout";
import type { StateDiagramState, TextDiagram } from "./types";

const ids = ["S", "A", "B", "C", "D"] as const;

function diagramWithCycles(): TextDiagram {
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
    source: "",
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

function diagramWithComposite(label: string): TextDiagram {
  return {
    ...diagramWithCycles(),
    stateModel: {
      states: [
        { id: "X", kind: "composite", label, order: 1 },
        {
          id: "A",
          kind: "state",
          label: "A",
          order: 2,
          parentStateId: "X",
          position: { x: 100, y: 200 },
        },
      ],
      transitions: [],
    },
  };
}

function boundsOf(diagram: TextDiagram, id: string): StateBounds {
  const bounds = toStateBoundsMap(diagram.stateModel ?? { states: [], transitions: [] }).get(id);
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

describe("改行した名前の状態の大きさ", () => {
  it("いちばん長い行の幅と、行の数の高さにする", () => {
    const longLine = "お客さまの入力を確かめている";
    const one = toStateNodeSize({ kind: "state", label: longLine });
    const two = toStateNodeSize({ kind: "state", label: `入力\n${longLine}` });
    const three = toStateNodeSize({ kind: "state", label: `入力\n${longLine}\n確認` });

    expect(one.height).toBe(48);
    expect(two.width).toBe(one.width);
    expect(two.height).toBeGreaterThan(one.height);
    expect(three.height - two.height).toBe(two.height - one.height);
  });

  it("名前を出さない状態は大きさを変えない", () => {
    expect(toStateNodeSize({ kind: "choice", label: "はい\nいいえ" })).toEqual(
      toStateNodeSize({ kind: "choice", label: "" }),
    );
  });

  it("複合状態の枠は上へ広げ、中の状態を動かさない", () => {
    const one = diagramWithComposite("受付");
    const two = diagramWithComposite("受付\n本番");

    expect(boundsOf(two, "A")).toEqual(boundsOf(one, "A"));
    expect(boundsOf(two, "X").y).toBeLessThan(boundsOf(one, "X").y);
    expect(boundsOf(two, "X").y + boundsOf(two, "X").height).toBe(
      boundsOf(one, "X").y + boundsOf(one, "X").height,
    );
  });
});
