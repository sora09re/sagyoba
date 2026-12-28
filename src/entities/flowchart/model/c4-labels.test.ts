import { describe, expect, it } from "vite-plus/test";
import {
  toC4NodeText,
  toEdgeDisplayLabel,
  toEdgeDisplayLines,
  toGroupDisplayLabel,
} from "./c4-labels";
import { c4ComponentTemplate, c4ContainerTemplate, c4ContextTemplate } from "./c4-templates";
import { isFlowchartDiagram } from "./flowchart-diagram-validation";
import { getFlowchartNodeKindsForMode } from "./flowchart-node-kinds";
import { toFlowchartNodeSize, toFlowNodeSize } from "./flowchart-node-geometry";

describe("toC4NodeText", () => {
  it("writes the C4 abstraction as the type and the technology only for kinds that have one", () => {
    expect(toC4NodeText({ kind: "c4-container", label: "API", technology: "Node.js" })).toEqual({
      description: "",
      name: "API",
      typeLine: "[コンテナ: Node.js]",
    });
    expect(toC4NodeText({ kind: "c4-system", label: "注文", technology: "Go" })?.typeLine).toBe(
      "[ソフトウェアシステム]",
    );
    expect(toC4NodeText({ kind: "c4-external-system", label: "決済" })?.typeLine).toBe(
      "[ソフトウェアシステム]",
    );
    // データベースとキューは C4 ではコンテナ。形だけを変える。
    expect(toC4NodeText({ kind: "c4-database", label: "DB", technology: " " })?.typeLine).toBe(
      "[コンテナ]",
    );
    expect(
      toC4NodeText({ kind: "c4-queue", label: "注文キュー", technology: "SQS" })?.typeLine,
    ).toBe("[コンテナ: SQS]");
  });

  it("returns undefined for nodes without a C4 kind", () => {
    expect(toC4NodeText({ label: "処理" })).toBeUndefined();
  });
});

describe("C4 display labels", () => {
  it("adds the edge technology in brackets", () => {
    expect(toEdgeDisplayLabel({ label: "注文を送る", technology: "HTTPS" })).toBe(
      "注文を送る\n[HTTPS]",
    );
    expect(toEdgeDisplayLabel({ label: "注文を送る" })).toBe("注文を送る");
    expect(toEdgeDisplayLabel({ label: "", technology: "SQL" })).toBe("[SQL]");
  });

  it("ラベルの改行した行と、技術の行を区別する", () => {
    expect(toEdgeDisplayLines({ label: "注文を\n[送る]", technology: "HTTPS" })).toEqual([
      { kind: "label", text: "注文を" },
      { kind: "label", text: "[送る]" },
      { kind: "technology", text: "[HTTPS]" },
    ]);
  });

  it("adds what the boundary stands for to group labels", () => {
    const system = { id: "system", label: "注文システム" };
    const container = { id: "api", label: "API", parentGroupId: "system" };
    const groups = [system, container];

    expect(toGroupDisplayLabel(system, [system], "c4-container")).toBe(
      "注文システム [ソフトウェアシステム]",
    );
    expect(toGroupDisplayLabel(container, groups, "c4-component")).toBe("API [コンテナ]");
    expect(toGroupDisplayLabel(system, groups, "c4-component")).toBe(
      "注文システム [ソフトウェアシステム]",
    );
    // システムコンテキスト図は境界を持たない。
    expect(toGroupDisplayLabel(system, [system], "c4-context")).toBe("注文システム");
    expect(toGroupDisplayLabel(system, [system], "standard")).toBe("注文システム");
  });
});

describe("C4 templates", () => {
  it.each([c4ContextTemplate, c4ContainerTemplate, c4ComponentTemplate])(
    "$title is a valid diagram that uses only the kinds of its stage",
    (template) => {
      const kindIds = getFlowchartNodeKindsForMode(template.mode).map((kind) => kind.id);

      expect(isFlowchartDiagram(template)).toBe(true);
      for (const node of template.nodes) {
        expect(kindIds).toContain(node.kind);
      }
      for (const edge of template.edges) {
        expect(edge.type).toBe("normal-arrow");
        expect(edge.label).not.toBe("");
      }
    },
  );

  it("names the diagram type and scope in the title", () => {
    expect(c4ContextTemplate.title).toBe("システムコンテキスト図: 注文システム");
    expect(c4ContainerTemplate.title).toBe("コンテナ図: 注文システム");
    expect(c4ComponentTemplate.title).toBe("コンポーネント図: 注文システム - API");
  });

  it("draws the boundaries that each stage has", () => {
    expect(c4ContextTemplate.groups).toEqual([]);
    expect(c4ContainerTemplate.groups).toHaveLength(1);
    const componentGroups = c4ComponentTemplate.groups;
    expect(componentGroups).toBeDefined();
    expect(
      componentGroups?.map((group) => toGroupDisplayLabel(group, componentGroups, "c4-component")),
    ).toEqual(["注文システム [ソフトウェアシステム]", "API [コンテナ]"]);
  });
});

describe("toFlowchartNodeSize", () => {
  it("makes C4 elements tall enough for the name, the type and the description", () => {
    const withoutDescription = toFlowchartNodeSize({
      kind: "c4-container",
      label: "API",
      shape: "event",
    });
    const withDescription = toFlowchartNodeSize({
      description: "注文を受け付けて、在庫を確かめてから決済を依頼する",
      kind: "c4-container",
      label: "API",
      shape: "event",
    });

    expect(withoutDescription.width).toBe(220);
    expect(withDescription.height).toBeGreaterThan(withoutDescription.height);
  });

  it("名前と説明の改行の分だけ、C4 の要素を高くする", () => {
    const node = { description: "受け付ける", kind: "c4-container", shape: "event" } as const;
    const one = toFlowchartNodeSize({ ...node, label: "API" });
    const two = toFlowchartNodeSize({ ...node, label: "注文\nAPI" });
    const three = toFlowchartNodeSize({
      ...node,
      description: "受け付ける\n返す",
      label: "注文\nAPI",
    });

    expect(two.width).toBe(one.width);
    expect(two.height - one.height).toBeGreaterThan(0);
    expect(three.height - two.height).toBe(two.height - one.height);
  });

  it("keeps the size of standard nodes", () => {
    expect(toFlowchartNodeSize({ label: "処理", shape: "process" })).toEqual(
      toFlowNodeSize("process", "処理"),
    );
  });
});
