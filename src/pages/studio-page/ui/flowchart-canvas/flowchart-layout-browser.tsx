import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { page } from "vite-plus/test/browser/context";
import { expect, it } from "vite-plus/test";
import { importFlowchartMermaid } from "@/entities/flowchart";
import { FlowchartCanvas } from "./flowchart-canvas";
import { noopGroupActions } from "./flow-canvas-test-actions";
import { toGroupBoundsList } from "./flow-group-layout";
import "@mantine/core/styles.css";
import "../studio-page.css";

it("imports a branched workflow with separate group bounds and readable node positions", async () => {
  await page.viewport(1440, 1000);
  const diagram = await importFlowchartMermaid(`flowchart LR
    subgraph request[申請]
      A[申請を受け付ける] --> B{入力内容を確認}
      B -->|不備あり| C[修正を依頼する]
      C --> A
      B -->|問題なし| D[審査に回す]
    end
    subgraph review[審査]
      D --> E{承認できるか}
      E -->|承認| F[承認を記録する]
      E -->|却下| G[却下理由を記録する]
    end
    subgraph notify[通知]
      F --> H[申請者に承認通知を送る]
      G --> I[申請者に却下通知を送る]
      H --> J[処理完了]
      I --> J
    end`);
  const bounds = toGroupBoundsList(diagram);
  expect(bounds).toHaveLength(3);
  // 自動整列は縦横比を画面に近づけるため、枠を横に並べるとは限らない。枠どうしが重ならないことを確かめる。
  expect(countOverlappingPairs(bounds)).toBe(0);
  const container = document.createElement("div");
  container.className = "app-shell";
  container.style.cssText = "width:1400px;height:900px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  try {
    root.render(
      <MantineProvider>
        <FlowchartCanvas
          diagram={diagram}
          groupActions={noopGroupActions}
          selectedElement={undefined}
          selectedGroupId={undefined}
          onBeginNodeMove={() => {}}
          onChangeEdgeLabel={() => {}}
          onChangeNodeLabel={() => {}}
          onClearSelection={() => {}}
          onCommitNodePositions={() => {}}
          onConnectElements={() => {}}
          onCreateNode={() => {}}
          onRemoveEdge={() => {}}
          onRemoveElements={() => {}}
          onSelectElement={() => {}}
        />
      </MantineProvider>,
    );
    await expect
      .poll(() => container.querySelectorAll(".react-flow__node-flow-node").length)
      .toBe(10);
    await expect.element(page.getByText("申請を受け付ける", { exact: true })).toBeVisible();
  } finally {
    root.unmount();
    container.remove();
  }
});

function countOverlappingPairs(
  bounds: readonly {
    readonly height: number;
    readonly width: number;
    readonly x: number;
    readonly y: number;
  }[],
): number {
  return bounds
    .flatMap((box, index) => bounds.slice(index + 1).map((other) => [box, other] as const))
    .filter(
      ([box, other]) =>
        box.x < other.x + other.width &&
        other.x < box.x + box.width &&
        box.y < other.y + other.height &&
        other.y < box.y + box.height,
    ).length;
}
