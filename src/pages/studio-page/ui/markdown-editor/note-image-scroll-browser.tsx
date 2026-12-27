import { afterEach, expect, it } from "vite-plus/test";
import { cleanUp, find, render } from "./markdown-editor-test-view";
import { scrollToEnd } from "./scroll-test-steps";

afterEach(() => {
  cleanUp();
});

function toImage(index: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="2500"><rect width="400" height="2500" fill="rgb(${index * 40},120,160)"/></svg>`;
  return `![画像${index}](data:image/svg+xml;base64,${btoa(svg)})`;
}

it("does not move the note by itself while scrolling back over images", async () => {
  const parts = [0, 1, 2].map((index) => `${"文\n\n".repeat(8)}${toImage(index)}`);
  const { container } = await render(`${parts.join("\n\n")}\n\n${"文\n\n".repeat(30)}`);
  const scroller = find(container, ".cm-scroller");
  await expect.poll(() => scroller.scrollHeight).toBeGreaterThan(2500);

  // 画像を一度ずつ出しながら、いちばん下まで進む。
  await scrollToEnd(scroller, 200);
  expect(scroller.scrollTop).toBeGreaterThan(7500);

  const moved = await scrollToEnd(scroller, -200);
  expect(Math.max(...moved)).toBeLessThan(2);
  expect(scroller.scrollTop).toBe(0);
});
