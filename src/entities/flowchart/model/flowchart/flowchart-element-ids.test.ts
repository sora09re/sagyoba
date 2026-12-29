import { describe, expect, it } from "vite-plus/test";
import { addNode } from "./flowchart-diagram";
import { assignNodeToGroup, groupNodes } from "./flowchart-group";
import { generateFlowchartMermaid } from "./flowchart-mermaid";
import { sampleFlowchart } from "./sample-flowchart-fixture";

describe("IDs of new flowchart elements", () => {
  it.each(["group_1", "group-1"])(
    "gives a new group its own ID in Mermaid next to the group %s",
    (existingId) => {
      const source = assignNodeToGroup(
        { ...sampleFlowchart, groups: [{ id: existingId, label: "元のグループ", order: 1 }] },
        { groupId: existingId, nodeId: "node_1" },
      );
      const mermaid = generateFlowchartMermaid(groupNodes(source, { nodeIds: ["node_2"] }));

      expect(mermaid).toContain('subgraph group_1["元のグループ"]');
      expect(mermaid).toContain('subgraph group_2["新しいグループ"]');
    },
  );

  it("does not give a new group or node an ID that the other kind uses", () => {
    const source = {
      ...sampleFlowchart,
      edges: [],
      groups: [{ id: "node_1", label: "Group", order: 1 }],
      nodes: [{ ...sampleFlowchart.nodes[0], id: "group_1" }],
    };

    expect(groupNodes(source, { nodeIds: ["group_1"] }).groups?.at(-1)?.id).toBe("group_2");
    expect(addNode(source).nodes.at(-1)?.id).toBe("node_2");
  });
});
