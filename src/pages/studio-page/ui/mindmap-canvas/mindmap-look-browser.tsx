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

function readFills(labels: readonly string[]): ReadonlySet<string> {
  return new Set(
    labels.map((label) =>
      readFill(topicBox(label).element().querySelector(".mindmap-topic") ?? document.body),
    ),
  );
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
  "keeps every label readable on its fill in the %s theme",
  async (scheme) => {
    const container = await renderMindmap(colorfulSource, scheme);
    const topics = [...container.querySelectorAll(".mindmap-topic")];
    const contrasts = topics.map((topic) => ({
      contrast: toContrast(getComputedStyle(topic).color, readFill(topic)),
      label: topic.textContent,
    }));
    expect(contrasts).toHaveLength(15);
    expect(contrasts.filter(({ contrast }) => contrast < 4.5)).toEqual([]);
  },
);

it("gives each first-level topic its own color and every deeper topic the same one", async () => {
  await renderMindmap(colorfulSource);
  expect(readFills(branchNames).size).toBe(7);
  expect(readFills(branchNames.map((name) => `${name}の子`)).size).toBe(1);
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

it("marks where the lines start without catching the pointer", async () => {
  const container = await renderMindmap(colorfulSource);
  await waitForStillCanvas("根");
  const dots = [...container.querySelectorAll(".mindmap-children-dot")];
  expect(dots.map((dot) => dot.closest(".mindmap-topic")?.textContent)).toEqual([
    "根",
    ...branchNames,
  ]);
  const { height, width, x, y } = dots[1].getBoundingClientRect();
  expect(document.elementsFromPoint(x + width / 2, y + height / 2)).not.toContain(dots[1]);
});
