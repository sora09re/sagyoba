import { useRef } from "react";
import { createRoot } from "react-dom/client";
import { MantineProvider } from "@mantine/core";
import { afterEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { ElementPrompt } from "./element-prompt";
import { useFollowElements } from "./use-follow-elements";
import "@mantine/core/styles.css";
import "@/shared/ui/layout/theme.css";
import "./comments.css";

let cleanup = () => {};

afterEach(() => {
  cleanup();
});

/** 名前の入力欄が出ている線と、編集とコメントのボタン。 */
export function Line({ inputLeft, path }: { readonly inputLeft: number; readonly path: string }) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  useFollowElements(surfaceRef, true);
  return (
    <div ref={surfaceRef} style={{ height: 500, position: "relative", width: 700 }}>
      <svg height={500} style={{ position: "absolute" }} width={700}>
        <g className="react-flow__edge" data-id="line">
          <path className="react-flow__edge-path" d={path} stroke="black" />
        </g>
      </svg>
      <input
        aria-label="接続ラベル"
        data-edge-label="line"
        style={{ height: 40, left: inputLeft, position: "absolute", top: 200, width: 220 }}
      />
      <div className="comment-layer">
        <ElementPrompt anchorId="line" onComment={() => {}} onEdit={() => {}} />
      </div>
    </div>
  );
}

it.each([
  { inputLeft: 140, name: "upright", path: "M250,150 L250,290", side: "right" },
  { inputLeft: 450, name: "upright, near the right end", path: "M560,150 L560,290", side: "left" },
  { inputLeft: 140, name: "level", path: "M100,220 L400,220", side: "below" },
])("does not cover the label input of a line ($name)", async ({ inputLeft, path, side }) => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  root.render(
    <MantineProvider>
      <Line inputLeft={inputLeft} path={path} />
    </MantineProvider>,
  );
  const button = page.getByRole("button", { name: "選択した場所にコメントする" });
  await expect.element(button).toBeVisible();
  const box = button.element().getBoundingClientRect();
  const input = page.getByRole("textbox").element().getBoundingClientRect();
  const sides = {
    below: box.top >= input.bottom,
    left: box.right <= input.left,
    right: box.left >= input.right,
  };
  expect(Object.entries(sides).filter(([, isThere]) => isThere)).toStrictEqual([[side, true]]);
});
