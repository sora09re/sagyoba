import type { FlowchartDiagram } from "../../../../entities/flowchart";

/** テストで使う、4つのノードと3本の接続を持つフローチャート。 */
export const sampleFlowchart: FlowchartDiagram = {
  id: "sample-flowchart",
  mode: "standard",
  title: "業務フロー",
  type: "flowchart",
  direction: "TB",
  nodes: [
    {
      id: "node_1",
      label: "応募を受け付ける",
      shape: "process",
      order: 1,
      position: { x: 120, y: 80 },
    },
    {
      id: "node_2",
      label: "条件を満たすか",
      shape: "decision",
      order: 2,
      position: { x: 120, y: 200 },
    },
    {
      id: "node_3",
      label: "面談に進む",
      shape: "process",
      order: 3,
      position: { x: 40, y: 320 },
    },
    {
      id: "node_4",
      label: "見送り",
      shape: "process",
      order: 4,
      position: { x: 240, y: 320 },
    },
  ],
  edges: [
    {
      id: "edge_1",
      from: { id: "node_1", type: "node" },
      to: { id: "node_2", type: "node" },
      label: "",
      type: "normal-arrow",
      order: 1,
    },
    {
      id: "edge_2",
      from: { id: "node_2", type: "node" },
      to: { id: "node_3", type: "node" },
      label: "Yes",
      type: "normal-arrow",
      order: 2,
    },
    {
      id: "edge_3",
      from: { id: "node_2", type: "node" },
      to: { id: "node_4", type: "node" },
      label: "No",
      type: "dotted-arrow",
      order: 3,
    },
  ],
  createdAt: "2026-07-05T00:00:00.000Z",
  updatedAt: "2026-07-05T00:00:00.000Z",
};
