import { afterEach, expect, it } from "vite-plus/test";
import { cleanUp, find, render } from "./markdown-editor-test-view";
import { scrollToEnd } from "./scroll-test-steps";

afterEach(() => {
  cleanUp();
});

const longText = "折り返しが起きる長さの文を入れる。".repeat(8);
const gap = "文\n\n".repeat(6);
const end = "文\n\n".repeat(30);

function toTable(index: number) {
  const rows = Array.from({ length: 20 }, (_, row) => `| 行${row} | ${longText} |`);
  return [`| 名前${index} | 説明 |`, "| --- | --- |", ...rows].join("\n");
}

function toDiagram(index: number) {
  return `\`\`\`mermaid\nflowchart TD\n a${index}-->b-->c-->d-->e-->f\n\`\`\``;
}

it.each([
  ["tables", toTable],
  ["diagrams", toDiagram],
])("can scroll back to the top over %s without being moved", async (_name, toBlock) => {
  const parts = [0, 1, 2].map((index) => `${gap}${toBlock(index)}`);
  const { container } = await render(`${parts.join("\n\n")}\n\n${end}`, 420);
  const scroller = find(container, ".cm-scroller");
  await expect.poll(() => container.querySelector(".note-rendered")).not.toBeNull();

  // 表と図を一度ずつ出しながら、いちばん下まで進む。
  await scrollToEnd(scroller, 200);
  const moved = await scrollToEnd(scroller, -200);
  expect(Math.max(...moved)).toBeLessThan(2);
  expect(scroller.scrollTop).toBe(0);
});

it("keeps the wrapping of a code line when the line above leaves the screen", async () => {
  const lines = Array.from({ length: 60 }, (_, index) => `${index} ${"abc ".repeat(40)}`);
  const { container } = await render(`${gap}\`\`\`\n${lines.join("\n")}\n\`\`\`\n\n${end}`, 420);
  // 1つ目の .note-code は、``` の行。
  const line = container.querySelectorAll(".note-code").item(1);
  const readPadding = () => getComputedStyle(line).paddingRight;
  expect(readPadding()).toBe("40px");
  // 画面の外に出た行は、要素ごとなくなる。
  find(container, ".note-code-fence").remove();
  expect(readPadding()).toBe("40px");
});
