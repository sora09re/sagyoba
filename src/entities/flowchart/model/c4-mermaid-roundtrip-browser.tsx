import { expect, it } from "vite-plus/test";
import { c4ComponentTemplate, c4ContainerTemplate, c4ContextTemplate } from "./c4-templates";
import { c4DeploymentTemplate, c4LandscapeTemplate } from "./c4-supplementary-templates";
import { isFlowchartDiagram } from "./flowchart-diagram-validation";
import { importFlowchartMermaid } from "./flowchart-import";
import { generateFlowchartMermaid } from "./flowchart-mermaid";
import type { FlowchartDiagram } from "./types";

/** C4 の図を Mermaid に書き出して読み込み直しても、段階・要素・境界・矢印が元のままであることを確かめる。 */
it.each([
  c4ContextTemplate,
  c4ContainerTemplate,
  c4ComponentTemplate,
  c4LandscapeTemplate,
  c4DeploymentTemplate,
])("round trips the $title template through Mermaid", async (template) => {
  const imported = await importFlowchartMermaid(generateFlowchartMermaid(template));

  expect(isFlowchartDiagram(imported)).toBe(true);
  expect(toContent(imported)).toEqual(toContent(template));
  // もう一度書き出すと、同じ Mermaid になる（配置の行はないので位置の違いは出ない）。
  expect(generateFlowchartMermaid(imported)).toBe(generateFlowchartMermaid(template));
});

it("restores a C4 diagram without the mode comment from its classes", async () => {
  const code = generateFlowchartMermaid(c4ContainerTemplate)
    .split("\n")
    .filter((line) => !line.includes("sagyoba-mode"))
    .join("\n");
  const imported = await importFlowchartMermaid(code);

  expect(toContent(imported)).toEqual(toContent(c4ContainerTemplate));
});

it("drops subgraphs when a system context diagram is imported", async () => {
  const imported = await importFlowchartMermaid(
    [
      "flowchart LR",
      "  %% sagyoba-mode: c4-context",
      '  subgraph org["サンプル株式会社"]',
      '    a@{ shape: rounded, label: "注文システム<br/>[ソフトウェアシステム]" }',
      "  end",
      "  class a c4System",
    ].join("\n"),
  );

  expect(imported.mode).toBe("c4-context");
  expect(imported.groups).toEqual([]);
  expect(imported.nodes).toEqual([
    expect.objectContaining({ id: "a", kind: "c4-system", label: "注文システム" }),
  ]);
});

it("restores a deployment diagram without the mode comment from its infrastructure nodes", async () => {
  const code = generateFlowchartMermaid(c4DeploymentTemplate)
    .split("\n")
    .filter((line) => !line.includes("sagyoba-mode"))
    .join("\n");
  const imported = await importFlowchartMermaid(code);

  expect(toContent(imported)).toEqual(toContent(c4DeploymentTemplate));
});

it("writes groups and deployment nodes with different classes and the instances in the label", () => {
  const code = generateFlowchartMermaid(c4DeploymentTemplate);

  expect(code).toContain('subgraph group_6["Amazon Web Services"]');
  expect(code).toContain('subgraph group_4["API サーバー [デプロイメントノード: Amazon ECS] x2"]');
  expect(code).toContain("class group_1,group_2,group_3,group_4,group_5 c4DeploymentNode");
  expect(code).toContain("class group_6 c4Group");
  expect(code).toContain("classDef c4Group fill:none,stroke:#444444,stroke-dasharray:2 4");
});

it("keeps a deployment node, a group and the instances that are written by hand", async () => {
  const imported = await importFlowchartMermaid(
    [
      "flowchart LR",
      "  %% sagyoba-mode: c4-deployment",
      '  subgraph aws["Amazon Web Services"]',
      '    subgraph region["eu-west-1 [デプロイメントノード: Amazon Web Services Region]"]',
      '      subgraph backend["Backend Container [デプロイメントノード: Docker Container] x1..10"]',
      '        api@{ shape: rounded, label: "Backend<br/>[コンテナ: Java and Spring Boot]" }',
      "      end",
      "    end",
      "  end",
      "  class aws c4Group",
      "  class backend,region c4DeploymentNode",
      "  class api c4Container",
    ].join("\n"),
  );

  expect(imported.groups).toHaveLength(3);
  expect(imported.groups).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "backend",
        instances: "1..10",
        label: "Backend Container",
        parentGroupId: "region",
        technology: "Docker Container",
      }),
      expect.objectContaining({
        id: "region",
        label: "eu-west-1",
        parentGroupId: "aws",
        technology: "Amazon Web Services Region",
      }),
      expect.objectContaining({ id: "aws", kind: "group", label: "Amazon Web Services" }),
    ]),
  );
  expect(generateFlowchartMermaid(imported)).toContain(
    'subgraph backend["Backend Container [デプロイメントノード: Docker Container] x1..10"]',
  );
});

it("keeps the scope group of a system landscape diagram", async () => {
  const imported = await importFlowchartMermaid(generateFlowchartMermaid(c4LandscapeTemplate));

  expect(imported.mode).toBe("c4-landscape");
  expect(imported.groups).toEqual([
    expect.objectContaining({ id: "group_1", label: "サンプル商店" }),
  ]);
});

function toContent(diagram: FlowchartDiagram) {
  return {
    direction: diagram.direction,
    edges: diagram.edges.map((edge) => ({
      from: edge.from.id,
      label: edge.label,
      technology: edge.technology,
      to: edge.to.id,
      type: edge.type,
    })),
    groups: (diagram.groups ?? [])
      .toSorted((left, right) => left.id.localeCompare(right.id))
      .map((group) => ({
        id: group.id,
        instances: group.instances,
        kind: group.kind,
        label: group.label,
        parentGroupId: group.parentGroupId,
        technology: group.technology,
      })),
    mode: diagram.mode,
    // Mermaid では境界の中の要素を先に書くので、読み込み直すと並び順だけが変わる。並び順は比べない。
    nodes: diagram.nodes
      .toSorted((left, right) => left.id.localeCompare(right.id))
      .map((node) => ({
        description: node.description,
        groupId: node.groupId,
        id: node.id,
        kind: node.kind,
        label: node.label,
        shape: node.shape,
        technology: node.technology,
      })),
    title: diagram.title,
  };
}
