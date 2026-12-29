import { describe, expect, it } from "vite-plus/test";
import { c4DeploymentTemplate } from "./c4-supplementary-templates";
import { changeGroupInstances, changeGroupKind } from "./flowchart-group-c4-fields";
import { generateFlowchartMermaid } from "./flowchart-mermaid";

function findGroup(diagram: typeof c4DeploymentTemplate, groupId: string) {
  return diagram.groups?.find((group) => group.id === groupId);
}

describe("C4 deployment group fields", () => {
  it("stores the instances without the leading x and spaces", () => {
    const diagram = changeGroupInstances(c4DeploymentTemplate, {
      groupId: "group_4",
      instances: " x 1..10 ",
    });

    expect(findGroup(diagram, "group_4")?.instances).toBe("1..10");
    expect(
      findGroup(changeGroupInstances(diagram, { groupId: "group_4", instances: "" }), "group_4"),
    ).not.toHaveProperty("instances");
  });

  it("drops the technology and the instances when a deployment node becomes a group", () => {
    const group = findGroup(
      changeGroupKind(c4DeploymentTemplate, { groupId: "group_4", kind: "group" }),
      "group_4",
    );

    expect(group).toEqual({
      id: "group_4",
      kind: "group",
      label: "API サーバー",
      order: 4,
      parentGroupId: "group_3",
    });
  });

  it("turns a group back into a deployment node", () => {
    const diagram = changeGroupKind(c4DeploymentTemplate, {
      groupId: "group_6",
      kind: "deployment-node",
    });

    expect(findGroup(diagram, "group_6")).not.toHaveProperty("kind");
    expect(generateFlowchartMermaid(diagram)).toContain(
      'subgraph group_6["Amazon Web Services [デプロイメントノード]"]',
    );
  });
});
