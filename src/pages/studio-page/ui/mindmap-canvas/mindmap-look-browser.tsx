import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { importDiagramFile } from "../../../../entities/flowchart";
import { StudioPage } from "../studio-page";
import { repository, topicBox, waitForStillCanvas } from "./mindmap-canvas-ui-driver";
import "@mantine/core/styles.css";
import "../studio-page.css";

const branchNames = ["一", "二", "三", "四", "五", "六", "七"];
const colorfulSource = `mindmap
  root[根]
${branchNames.map((name) => `    ${name}\n      ${name}の子`).join("\n")}`;

const longLabel = "Weekly MEETING notes と 旅行の計画を立てるための長い文字 WWWW mmmm ".repeat(2);
const toShapes = (label: string) => [
  label,
  `a[${label}]`,
  `b(${label})`,
  `c((${label}))`,
  `d)${label}(`,
  `e))${label}((`,
  `f{{${label}}}`,
];

let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
});

afterEach(() => {
  cleanup();
});

async function renderMindmap(
  source: string,
  scheme: "dark" | "light" = "light",
): Promise<HTMLElement> {
  await repository.save(await importDiagramFile(source, "見た目.mmd"));
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider forceColorScheme={scheme}>
      <StudioPage />
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  await expect.poll(() => container.querySelector(".mindmap-topic")).not.toBeNull();
  return container;
}

function toLuminance(color: string): number {
  const [red, green, blue] = (color.match(/[\d.]+/gu) ?? []).map((value) => {
    const channel = Number(value) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function toContrast(left: string, right: string): number {
  const [dark, light] = [toLuminance(left), toLuminance(right)].toSorted((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

function readFill(topic: Element): string {
  const outline = topic.querySelector(".flow-node-frame-outline");
  return outline === null
    ? getComputedStyle(topic).backgroundColor
    : getComputedStyle(outline).fill;
}

function readBackground(topic: Element): string {
  const fill = readFill(topic);
  return fill === "rgba(0, 0, 0, 0)" ? readCanvasColor() : fill;
}

function readCanvasColor(): string {
  const canvas = document.querySelector(".mindmap-canvas-panel");
  if (canvas === null) throw new Error("No mind map canvas");
  const probe = document.createElement("span");
  probe.style.color = "var(--app-canvas-bg)";
  canvas.append(probe);
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color;
}

function findLine(container: HTMLElement, label: string): SVGPathElement {
  const { id } = topicBox(label).element().dataset;
  const line = container.querySelector<SVGPathElement>(
    `[data-id="${id}:line"] .react-flow__edge-path`,
  );
  if (line === null) throw new Error(`No line to ${label}`);
  return line;
}

function readLineEnds(line: SVGPathElement): { readonly end: DOMPoint; readonly start: DOMPoint } {
  const matrix = line.getScreenCTM() ?? undefined;
  return {
    end: line.getPointAtLength(line.getTotalLength()).matrixTransform(matrix),
    start: line.getPointAtLength(0).matrixTransform(matrix),
  };
}

function readTextBox(label: string): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(
    topicBox(label).element().querySelector(".mindmap-topic-label") ?? document.body,
  );
  return range.getBoundingClientRect();
}

function measureLineGaps(container: HTMLElement, parentLabel: string, childLabel: string) {
  const zoom = topicBox(childLabel).element().getBoundingClientRect().height / 32;
  const { end, start } = readLineEnds(findLine(container, childLabel));
  const [parent, child] = [readTextBox(parentLabel), readTextBox(childLabel)];
  return start.x < end.x
    ? { child: (child.left - end.x) / zoom, parent: (start.x - parent.right) / zoom }
    : { child: (end.x - child.right) / zoom, parent: (parent.left - start.x) / zoom };
}

function isInside(topic: Element, x: number, y: number): boolean {
  const outline = topic.querySelector<SVGPathElement>(".flow-node-frame-outline");
  if (outline !== null) {
    const point = new DOMPoint(x, y).matrixTransform(outline.getScreenCTM()?.inverse());
    return outline.isPointInFill(point);
  }
  const box = topic.getBoundingClientRect();
  if (topic.matches("[data-shape=circle]"))
    return Math.hypot(x - box.x - box.width / 2, y - box.y - box.height / 2) <= box.width / 2;
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

function findSpilledLabels(container: HTMLElement): readonly (string | undefined)[] {
  return [...container.querySelectorAll<HTMLElement>(".mindmap-topic")]
    .filter((topic) => {
      const range = document.createRange();
      range.selectNodeContents(topic.querySelector(".mindmap-topic-label") ?? topic);
      return [...range.getClientRects()].some(
        ({ bottom, left, right, top }) =>
          !isInside(topic, left, top) ||
          !isInside(topic, right, top) ||
          !isInside(topic, left, bottom) ||
          !isInside(topic, right, bottom),
      );
    })
    .map((topic) => topic.dataset.shape);
}

it.each(["light", "dark"] as const)(
  "keeps every label readable in the %s theme",
  async (scheme) => {
    const container = await renderMindmap(`${colorfulSource}\n    a[四角]`, scheme);
    const topics = [...container.querySelectorAll(".mindmap-topic")];
    const contrasts = topics.map((topic) => ({
      contrast: toContrast(getComputedStyle(topic).color, readBackground(topic)),
      label: topic.textContent,
    }));
    expect(contrasts).toHaveLength(16);
    expect(contrasts.filter(({ contrast }) => contrast < 4.5)).toEqual([]);
  },
);

it.each(["light", "dark"] as const)(
  "draws each branch in its own visible color down to its last topic in the %s theme",
  async (scheme) => {
    const container = await renderMindmap(colorfulSource, scheme);
    await waitForStillCanvas("根");
    const toColor = (label: string) => getComputedStyle(findLine(container, label)).stroke;
    const colors = branchNames.map((name) => toColor(name));
    expect(new Set(colors).size).toBe(7);
    expect(branchNames.map((name) => toColor(`${name}の子`))).toEqual(colors);
    const canvas = readCanvasColor();
    expect(colors.filter((color) => toContrast(color, canvas) < 3)).toEqual([]);
  },
);

it("shows plain topics as text and puts a frame around the topics with a shape", async () => {
  const container = await renderMindmap(
    `mindmap\n  根\n${toShapes("旅")
      .map((shape) => `    ${shape}`)
      .join("\n")}`,
  );
  const framed = [...container.querySelectorAll<HTMLElement>(".mindmap-topic")]
    .filter((topic) => readFill(topic) !== "rgba(0, 0, 0, 0)")
    .map((topic) => topic.textContent);
  expect(framed).toEqual(["根", "旅", "旅", "旅", "旅", "旅", "旅"]);
});

it("leaves a small gap between the lines and the text on both sides", async () => {
  const container = await renderMindmap(colorfulSource);
  await waitForStillCanvas("根");
  const [right, left] = [
    measureLineGaps(container, "一", "一の子"),
    measureLineGaps(container, "七", "七の子"),
  ];
  for (const gap of [right.child, left.child]) {
    expect(gap).toBeGreaterThanOrEqual(8);
    expect(gap).toBeLessThanOrEqual(12);
  }
  for (const gap of [right.parent, left.parent]) expect(gap).toBeGreaterThanOrEqual(8);
});

it.each([
  ["short", "旅"],
  ["long", longLabel],
])("keeps %s labels inside every shape", async (_name, label) => {
  const container = await renderMindmap(
    `mindmap\n  root[根]\n${toShapes(label)
      .map((shape) => `    ${shape}`)
      .join("\n")}`,
  );
  await waitForStillCanvas("根");
  expect(findSpilledLabels(container)).toEqual([]);
});

it.each(toShapes(longLabel))("keeps a long label inside the root %s", async (shape) => {
  const container = await renderMindmap(`mindmap\n  ${shape}`);
  expect(findSpilledLabels(container)).toEqual([]);
});

it.each(["根", "子"])("keeps the text being edited inside the box of %s", async (name) => {
  const label = `${name}${longLabel}`.trim();
  await renderMindmap(`mindmap\n  根${longLabel}\n    子${longLabel}`);
  await waitForStillCanvas(label);
  await topicBox(label).dblClick();
  const input = page.getByRole("textbox", { name: "トピックの文字", exact: true });
  await expect.element(input).toHaveValue(label);
  const box = topicBox(label).element().getBoundingClientRect();
  const editor = input.element().getBoundingClientRect();
  expect(editor.top).toBeGreaterThanOrEqual(box.top);
  expect(editor.bottom).toBeLessThanOrEqual(box.bottom);
  expect(editor.left).toBeGreaterThanOrEqual(box.left);
  expect(editor.right).toBeLessThanOrEqual(box.right);
});
