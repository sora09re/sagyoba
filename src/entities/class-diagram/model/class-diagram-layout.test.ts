import { describe, expect, it } from "vite-plus/test";
import {
  applyClassPositions,
  layoutClassDiagram,
  writeClassLayoutComments,
} from "./class-diagram-layout";
import type { ClassDiagram, ClassDiagramClass } from "./class-diagram-types";

function makeClass(id: string, order: number): ClassDiagramClass {
  return { attributes: [], id, methods: [], name: id, order };
}

function makeDiagram(): ClassDiagram {
  return {
    classModel: {
      classes: [makeClass("Child", 1), makeClass("Parent", 2)],
      relations: [
        { fromClassId: "Parent", id: "r1", order: 1, toClassId: "Child", type: "extension" },
      ],
    },
    createdAt: "",
    id: "d",
    title: "",
    type: "class",
    updatedAt: "",
  };
}

function positionOf(diagram: ClassDiagram, id: string) {
  return diagram.classModel.classes.find((item) => item.id === id)?.position;
}

/** 継承の無い、状態が一列につながるクラス図。 */
function makeChain(count: number): ClassDiagram {
  const ids = Array.from({ length: count }, (_, index) => `S${String(index)}`);
  return {
    ...makeDiagram(),
    classModel: {
      classes: ids.map((id, order) => makeClass(id, order)),
      relations: ids.slice(1).map((id, order) => ({
        fromClassId: `S${String(order)}`,
        id: `r${String(order)}`,
        order,
        toClassId: id,
        type: "dependency" as const,
      })),
    },
  };
}

function toPositions(diagram: ClassDiagram) {
  return diagram.classModel.classes.map((item) => item.position ?? { x: 0, y: 0 });
}

describe("class diagram layout", () => {
  it("puts the parent of an inheritance above the child", () => {
    const laidOut = layoutClassDiagram(makeDiagram());
    expect(positionOf(laidOut, "Parent")!.y).toBeLessThan(positionOf(laidOut, "Child")!.y);
  });

  it("does not stack a long chain of states without inheritance in one column", () => {
    const positions = toPositions(layoutClassDiagram(makeChain(8)));
    const width = Math.max(...positions.map((p) => p.x)) - Math.min(...positions.map((p) => p.x));
    const height = Math.max(...positions.map((p) => p.y)) - Math.min(...positions.map((p) => p.y));
    expect(width).toBeGreaterThan(height / 2);
  });

  it("moves only the classes that have a position line", () => {
    const laidOut = layoutClassDiagram(makeDiagram());
    const moved = applyClassPositions(laidOut, new Map([["Child", { x: 5, y: 6 }]]));
    expect(positionOf(moved, "Child")).toEqual({ x: 5, y: 6 });
    expect(positionOf(moved, "Parent")).toEqual(positionOf(laidOut, "Parent"));
  });

  it("rewrites only the layout lines of the original code", () => {
    const code = "classDiagram\n  Parent <|-- Child\n  %% layout Child 1 2\n";
    const diagram = applyClassPositions(
      makeDiagram(),
      new Map([
        ["Child", { x: 10.4, y: 20 }],
        ["Parent", { x: 30, y: 40 }],
      ]),
    );
    expect(writeClassLayoutComments(code, diagram)).toBe(
      "classDiagram\n  Parent <|-- Child\n  %% layout Child 10 20\n  %% layout Parent 30 40\n",
    );
  });
});
