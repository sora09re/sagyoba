import { describe, expect, it } from "vite-plus/test";
import { applyBendComments, writeBendComments } from "./bend-comments";
import { bendEdge, updateEdge } from "./flowchart-edge";
import { mergeFlowchartFile } from "./flowchart-file-merge";
import {
  moveFlowchartFileText,
  toFlowchartFileKey,
  writeFlowchartFileText,
} from "./flowchart-file-text";
import { blankFlowchartTemplate } from "./flowchart-template";
import type { FlowchartDiagram, FlowchartEdge, FlowchartEdgeBend } from "../studio-file/types";

function toEdge(id: string, order: number, bend?: FlowchartEdgeBend): FlowchartEdge {
  return {
    bend,
    from: { id: "a-1", type: "node" },
    id,
    label: id,
    order,
    to: { id: "b", type: "node" },
    type: "normal-arrow",
  };
}

const bend = { across: -0.25, along: 0.5 };
const line = "  %% bend a_1 b 2 0.5 -0.25";
const layout = "  %% layout a-1 0 0\n  %% layout b 300 0\n";
const code = `flowchart LR\n  %% bend the rules\n  a-1 -->|one| b\n  a-1 -->|two| b\n`;
const plain: FlowchartDiagram = {
  ...blankFlowchartTemplate,
  edges: [toEdge("one", 0), toEdge("two", 1)],
  groups: [],
  nodes: ["a-1", "b"].map((id, order) => ({
    id,
    label: id,
    order,
    position: { x: order * 300, y: 0 },
    shape: "process",
  })),
};
const bent: FlowchartDiagram = { ...plain, edges: [toEdge("one", 0), toEdge("two", 1, bend)] };

describe("bend lines in a file", () => {
  it("writes only the bent edge, and reads it back to the same edge", () => {
    const text = writeBendComments(code, bent.edges);
    expect(text).toBe(`${code}${line}\n`);
    expect(applyBendComments(plain.edges, text).map((edge) => edge.bend)).toEqual([
      undefined,
      bend,
    ]);
  });

  it("changes only the bend and layout lines when an edge is bent or reset", () => {
    const text = moveFlowchartFileText(`${code}${layout}`, bent);
    expect(text).toBe(`${code}${line}\n${layout}`);
    expect(moveFlowchartFileText(text, bent)).toBe(text);
    expect(moveFlowchartFileText(text, plain)).toBe(`${code}${layout}`);
    expect(toFlowchartFileKey(bent)).not.toBe(toFlowchartFileKey(plain));
  });

  it("does not repeat bend lines when the whole file is written again", () => {
    const text = writeFlowchartFileText(bent, `${code}${line}\n${layout}`, bent.edges);
    expect(text.split("\n").filter((item) => item.includes("%% bend"))).toEqual([
      "  %% bend the rules",
      line,
    ]);
  });

  it("takes a bend added to or removed from the file as a change of that edge", () => {
    const added = mergeFlowchartFile({ code: layout, current: plain, imported: bent });
    expect(added.changes).toMatchObject({ added: 0, changed: 1, edgeIds: ["two"], removed: 0 });
    const removed = mergeFlowchartFile({ code: layout, current: bent, imported: plain });
    expect(removed.diagram.edges[1].bend).toBeUndefined();
    expect(removed.changes.edgeIds).toEqual(["two"]);
  });

  it("keeps the bends when the file was rewritten without any position", () => {
    const { changes, diagram } = mergeFlowchartFile({ code, current: bent, imported: plain });
    expect(diagram.edges[1].bend).toEqual(bend);
    expect(changes).toMatchObject({ added: 0, changed: 0, removed: 0 });
  });
});

describe("bending an edge of a diagram", () => {
  it("bends and resets one edge, and leaves the diagram as it is when nothing changes", () => {
    const next = bendEdge(plain, { bend, edgeId: "two" });
    expect(next.edges.map((edge) => edge.bend)).toEqual([undefined, bend]);
    expect(bendEdge(next, { bend: undefined, edgeId: "two" }).edges[1].bend).toBeUndefined();
    expect(bendEdge(plain, { bend: undefined, edgeId: "two" })).toBe(plain);
  });

  it("goes back to the automatic shape when an end is connected to another box", () => {
    expect(updateEdge(bent, { edgeId: "two", label: "x" }).edges[1].bend).toEqual(bend);
    const moved = updateEdge(bent, { edgeId: "two", to: { id: "a-1", type: "node" } });
    expect(moved.edges[1].bend).toBeUndefined();
  });
});
