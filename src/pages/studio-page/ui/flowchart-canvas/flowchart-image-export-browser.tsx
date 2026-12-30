import { MantineProvider } from "@mantine/core";
import { createRoot, type Root } from "react-dom/client";
import { page } from "vite-plus/test/browser/context";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { FlowchartDiagram, SelectedElement } from "../../../../entities/flowchart";
import { useState } from "react";
import { FlowchartCanvas } from "./flowchart-canvas";
import { noopGroupActions } from "./flow-canvas-test-actions";
import { captureDownloads, toFirstDownload } from "../diagram-canvas/image-download-capture";
import "@mantine/core/styles.css";
import "../studio-page.css";

const longLabel = "学習データを同期する";
const longTechnology = "JSON/HTTPS, ngrok か Cloudflare Tunnel 経由で、とても長い技術の説明を書く";

describe("フローチャートの線のラベルと画像の書き出し", () => {
  let root: Root | undefined;

  afterEach(() => {
    root?.unmount();
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("長い線のラベルを切らずに折り返して全部見せる", async () => {
    root = renderHarness();
    const label = await findElement(".flow-edge-label");

    expect(label.textContent).toBe(`${longLabel}[${longTechnology}]`);
    for (const line of label.querySelectorAll(".flow-edge-label-line")) {
      expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth + 1);
    }
    expect(getComputedStyle(label).textOverflow).not.toBe("ellipsis");
    expect(label.getBoundingClientRect().width).toBeLessThanOrEqual(260 * readZoom() + 1);
    // 技術の行は折り返すので、説明の1行と技術の1行より高くなる。
    expect(label.getBoundingClientRect().height).toBeGreaterThan(40 * readZoom());
  });

  it("画面の外の部分も含めた図全体を、2倍の解像度の PNG で保存する", async () => {
    root = renderHarness();
    await findElement(".flow-edge-label");
    const saved = captureDownloads();

    await page.getByRole("button", { name: "図を PNG で保存" }).click();
    await expect.poll(() => saved.length, { timeout: 10_000 }).toBe(1);

    const download = toFirstDownload(saved);
    expect(download.filename).toBe("画像の書き出し.png");
    const image = await createImageBitmap(download.blob);
    // 図は横に 1,500px ほどあり、キャンバスの幅（960px）より広い。全体を原寸の2倍で写す。
    expect(image.width).toBeGreaterThan(1500 * 2);
    expect(image.height).toBeGreaterThan(100 * 2);
    expect(download.blob.type).toBe("image/png");
  });

  it("図を PNG でクリップボードにコピーする", async () => {
    root = renderHarness();
    await findElement(".flow-edge-label");
    const written: ClipboardItem[] = [];
    Object.defineProperty(navigator.clipboard, "write", {
      configurable: true,
      value: (items: ClipboardItem[]) => {
        written.push(...items);
        return Promise.resolve();
      },
    });

    await page.getByRole("button", { name: "図を PNG でコピー" }).click();
    await expect.poll(() => written.length).toBe(1);
    const blob = await written[0]?.getType("image/png");

    expect(blob?.type).toBe("image/png");
    await expect.element(page.getByText("画像をコピーしました")).toBeVisible();
  });
});

function renderHarness(): Root {
  const container = document.createElement("div");
  container.className = "browser-canvas-root";
  container.style.height = "720px";
  container.style.width = "960px";
  const style = document.createElement("style");
  style.textContent = ".browser-canvas-root .canvas-panel { height: 100%; }";
  document.head.append(style);
  document.body.append(container);
  const nextRoot = createRoot(container);
  nextRoot.render(
    <MantineProvider>
      <ImageExportHarness />
    </MantineProvider>,
  );
  return nextRoot;
}

export function ImageExportHarness() {
  const [selectedElement, setSelectedElement] = useState<SelectedElement | undefined>();

  return (
    <FlowchartCanvas
      diagram={toDiagram()}
      groupActions={noopGroupActions}
      selectedElement={selectedElement}
      selectedGroupId={undefined}
      onBeginNodeMove={() => {}}
      onChangeEdgeLabel={() => {}}
      onChangeNodeLabel={() => {}}
      onClearSelection={() => {
        setSelectedElement(undefined);
      }}
      onCommitNodePositions={() => {}}
      onConnectElements={() => {}}
      onCreateNode={() => {}}
      onRemoveEdge={() => {}}
      onRemoveElements={() => {}}
      onSelectElement={setSelectedElement}
    />
  );
}

async function findElement(selector: string): Promise<Element> {
  await expect.poll(() => document.querySelector(selector) !== null).toBe(true);
  const element = document.querySelector(selector);
  if (element === null) throw new Error(`${selector} が見つかりません。`);
  return element;
}

function readZoom(): number {
  const viewport = document.querySelector(".react-flow__viewport");
  if (viewport === null) return 1;
  const transform = getComputedStyle(viewport).transform;
  return transform === "none" ? 1 : new DOMMatrixReadOnly(transform).a;
}

function toDiagram(): FlowchartDiagram {
  return {
    createdAt: "2026-12-06T00:00:00.000Z",
    direction: "LR",
    edges: [
      {
        from: { id: "app", type: "node" },
        id: "sync",
        label: longLabel,
        order: 1,
        technology: longTechnology,
        to: { id: "server", type: "node" },
        type: "normal-arrow",
      },
    ],
    groups: [],
    id: "image-export-diagram",
    nodes: [
      {
        id: "app",
        label: "アプリ",
        order: 1,
        position: { x: 0, y: 120 },
        shape: "process",
      },
      {
        id: "server",
        label: "サーバー",
        order: 2,
        position: { x: 1400, y: 120 },
        shape: "process",
      },
    ],
    title: "画像の書き出し",
    type: "flowchart",
    updatedAt: "2026-12-06T00:00:00.000Z",
  };
}
