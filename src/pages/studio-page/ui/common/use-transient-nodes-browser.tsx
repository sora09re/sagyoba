import { MantineProvider } from "@mantine/core";
import { useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vite-plus/test";
import type { TextDiagram } from "../../../../entities/flowchart";
import { ClassDiagramCanvas } from "../class-diagram-canvas/class-diagram-canvas";
import "@mantine/core/styles.css";
import "../studio-page.css";

const heldMeasurements: (() => void)[] = [];

afterEach(() => {
  vi.unstubAllGlobals();
  heldMeasurements.length = 0;
});

it("draws the lines even when the boxes are measured while a changed diagram is being shown", async () => {
  vi.stubGlobal("ResizeObserver", HeldResizeObserver);
  const container = document.createElement("div");
  container.style.cssText = "height:720px;width:1100px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  try {
    root.render(
      <MantineProvider>
        <CanvasMeasuredDuringChange />
      </MantineProvider>,
    );
    await expect.poll(() => heldMeasurements.length).toBeGreaterThan(0);
    container.querySelector("button")?.click();
    await expect.poll(() => container.querySelectorAll(".react-flow__edge-path").length).toBe(1);
  } finally {
    root.unmount();
    container.remove();
  }
});

/** 測った結果を、releaseMeasurements を呼ぶまで React Flow に知らせない。 */
class HeldResizeObserver extends ResizeObserver {
  constructor(callback: ResizeObserverCallback) {
    super((entries, observer) => {
      heldMeasurements.push(() => {
        callback(entries, observer);
      });
    });
  }
}

function releaseMeasurements() {
  for (const release of heldMeasurements.splice(0)) release();
}

/** 新しい図を画面に出してから React Flow がその図を受け取るまでのあいだに、箱を測った結果を知らせる。 */
export function CanvasMeasuredDuringChange() {
  const [itemX, setItemX] = useState(400);
  useLayoutEffect(() => {
    if (itemX === 500) releaseMeasurements();
  }, [itemX]);

  return (
    <>
      <button
        onClick={() => {
          setItemX(500);
        }}
      >
        Move item
      </button>
      <ClassDiagramCanvas
        diagram={toDiagram(itemX)}
        selection={undefined}
        onClearSelection={() => {}}
        onEdit={() => Promise.resolve(toDiagram(itemX))}
        onSelect={() => {}}
      />
    </>
  );
}

function toDiagram(itemX: number): TextDiagram {
  return {
    classModel: {
      classes: [
        {
          attributes: [],
          id: "Order",
          methods: [],
          name: "Order",
          order: 1,
          position: { x: 0, y: 0 },
        },
        {
          attributes: [],
          id: "Item",
          methods: [],
          name: "Item",
          order: 2,
          position: { x: itemX, y: 0 },
        },
      ],
      relations: [
        { fromClassId: "Order", id: "relation", order: 1, toClassId: "Item", type: "association" },
      ],
    },
    createdAt: "2026-12-25T00:00:00.000Z",
    id: "class",
    source: "",
    title: "",
    type: "class",
    updatedAt: `2026-12-25T00:00:00.${itemX}Z`,
  };
}
