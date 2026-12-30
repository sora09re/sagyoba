import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { importDiagramFile } from "../../../../entities/flowchart";
import { StudioPage } from "../studio-page";
import {
  dragOver,
  expectOutline,
  findTopicsUnder,
  isOverlapping,
  readArrangement,
  repository,
  topicBox,
  waitForStillCanvas,
} from "./mindmap-canvas-ui-driver";
import "@mantine/core/styles.css";
import "../studio-page.css";

const topicLines = `  root((旅行))
    準備
      予約
      荷物
    食事
    観光`;
const bothSource = `mindmap\n${topicLines}`;
const rightSource = `mindmap\n  %% sagyoba-layout: right\n${topicLines}`;
const branchLabels = ["準備", "食事", "観光"];

const bothButton = page.getByRole("button", { name: "左右に広げる", exact: true });
const rightButton = page.getByRole("button", { name: "すべて右に並べる", exact: true });
const undoButton = page.getByRole("button", { name: "元に戻す", exact: true });
const addChildButton = page.getByRole("button", { name: "子トピックを追加", exact: true });
const editButton = page.getByRole("button", { name: "選んだものを編集する" });
const labelInput = page.getByRole("textbox", { name: "トピックの文字", exact: true });

let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
});

afterEach(() => {
  cleanup();
});

async function renderMindmap(source: string, rootLabel = "旅行"): Promise<HTMLElement> {
  await repository.save(await importDiagramFile(source, "旅行.mmd"));
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <StudioPage />
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  await expect.element(topicBox(rootLabel)).toBeVisible();
  await waitForStillCanvas(rootLabel);
  return container;
}

function toBox(label: string): DOMRect {
  return topicBox(label).element().getBoundingClientRect();
}

function readBranchSides(): readonly string[] {
  const root = toBox("旅行");
  return branchLabels.map((label) => (toBox(label).left >= root.right ? "right" : "left"));
}

function readSelected(): readonly string[] {
  return [...document.querySelectorAll(".react-flow__node.selected")].map(
    (node) => node.textContent,
  );
}

function readZoom(): number {
  return toBox("旅行").width;
}

function findTopicsOutside(container: HTMLElement): readonly string[] {
  const canvas = container.querySelector(".mindmap-canvas-panel")?.getBoundingClientRect();
  if (canvas === undefined) throw new Error("No mind map canvas");
  return [...container.querySelectorAll(".mindmap-topic")]
    .filter((topic) => {
      const box = topic.getBoundingClientRect();
      return (
        box.left < canvas.left ||
        box.right > canvas.right ||
        box.top < canvas.top ||
        box.bottom > canvas.bottom
      );
    })
    .map((topic) => topic.textContent);
}

function findPrompt(): Element {
  return editButton.element().closest(".element-prompt") ?? editButton.element();
}

function panBy(container: HTMLElement, deltaX: number, deltaY: number): void {
  container
    .querySelector(".react-flow__pane")
    ?.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaX, deltaY }));
}

it("lines up every branch on the right and back, one undo step each", async () => {
  await renderMindmap(bothSource);
  expect(readBranchSides()).toEqual(["right", "left", "left"]);
  await topicBox("旅行").click();
  await expect.element(bothButton).toHaveAttribute("aria-pressed", "true");
  await expect.element(rightButton).toHaveAttribute("aria-pressed", "false");

  await rightButton.click();
  await expect.poll(readBranchSides).toEqual(["right", "right", "right"]);
  await waitForStillCanvas("旅行");
  const tops = branchLabels.map((label) => toBox(label).top);
  expect(tops.toSorted((left, right) => left - right)).toEqual(tops);
  await expect.element(rightButton).toHaveAttribute("aria-pressed", "true");
  await expect.element(bothButton).toHaveAttribute("aria-pressed", "false");
  expect(readSelected()).toEqual(["旅行"]);
  await expect.poll(readArrangement).toBe("right");

  await undoButton.click();
  await expect.poll(readBranchSides).toEqual(["right", "left", "left"]);
  await expect.element(undoButton).toBeDisabled();
  await expect.poll(readArrangement).toBe("both");
});

it("goes back to both sides from a file that lines up on the right", async () => {
  await renderMindmap(rightSource);
  expect(readBranchSides()).toEqual(["right", "right", "right"]);
  await topicBox("旅行").click();
  await bothButton.click();
  await expect.poll(readBranchSides).toEqual(["right", "left", "left"]);
  await expect.poll(readArrangement).toBe("both");
});

it("shows the buttons only while the root alone is selected and still", async () => {
  await renderMindmap(bothSource);
  await expect.element(rightButton).not.toBeInTheDocument();
  await topicBox("食事").click();
  await expect.element(addChildButton).toBeVisible();
  await expect.element(rightButton).not.toBeInTheDocument();
  await topicBox("旅行").click();
  await expect.element(rightButton).toBeVisible();
  await topicBox("食事").click({ modifiers: ["Shift"] });
  await expect.element(rightButton).not.toBeInTheDocument();
  await topicBox("旅行").click();
  await expect.element(rightButton).toBeVisible();
  await userEvent.keyboard("{F2}");
  await expect.element(labelInput).toHaveFocus();
  await expect.element(rightButton).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await expect.element(rightButton).toBeVisible();
});

it("moves with the arrow keys and adds topics right after lining up on the right", async () => {
  await renderMindmap(bothSource);
  await topicBox("旅行").click();
  await rightButton.click();
  await expect.poll(readBranchSides).toEqual(["right", "right", "right"]);
  await userEvent.keyboard("{ArrowLeft}");
  expect(readSelected()).toEqual(["旅行"]);
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(readSelected).toEqual(["準備"]);
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await expect.poll(readSelected).toEqual(["観光"]);
  await addChildButton.click();
  await expect.element(labelInput).toHaveFocus();
  await userEvent.keyboard("寺{Enter}");
  await expectOutline("旅行(準備(予約 荷物) 食事 観光(寺))");
  expect(toBox("寺").left).toBeGreaterThan(toBox("観光").right);
  await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
  await expect.poll(readSelected).toEqual(["旅行"]);
  expect(await readArrangement()).toBe("right");
});

it("drops a topic beside another one while lined up on the right", async () => {
  await renderMindmap(rightSource);
  const release = await dragOver("観光", "準備", 0.1);
  await expect.element(rightButton).not.toBeInTheDocument();
  release();
  await expectOutline("旅行(観光 準備(予約 荷物) 食事)");
  expect(await readArrangement()).toBe("right");
});

it.each([
  ["both sides", bothSource, "旅行"],
  ["the right", rightSource, "旅行"],
  ["the right without branches", "mindmap\n  %% sagyoba-layout: right\n  旅", "旅"],
  [
    "both sides with a wide root",
    `mindmap\n  ${"長い名前".repeat(5)}\n    食事`,
    "長い名前".repeat(5),
  ],
])(
  "keeps the buttons clear of everything around the root with %s",
  async (_name, source, label) => {
    await renderMindmap(source, label);
    await topicBox(label).click();
    await expect.element(rightButton).toBeVisible();
    await expect.element(addChildButton).toBeVisible();
    await expect.element(editButton).toBeVisible();
    await waitForStillCanvas(label);
    const group = page.getByRole("group", { name: "枝の並べ方", exact: true }).element();
    expect(findTopicsUnder(group)).toEqual([]);
    expect(isOverlapping(group, addChildButton.element())).toBe(false);
    expect(isOverlapping(group, findPrompt())).toBe(false);
  },
);

it("brings the map into view without changing the zoom when it fits", async () => {
  const container = await renderMindmap(bothSource);
  panBy(container, -350, 0);
  await waitForStillCanvas("旅行");
  expect(findTopicsOutside(container)).toEqual([]);
  const zoom = readZoom();
  await topicBox("旅行").click();
  await rightButton.click();
  await expect.poll(readBranchSides).toEqual(["right", "right", "right"]);
  await waitForStillCanvas("旅行");
  expect(findTopicsOutside(container)).toEqual([]);
  expect(readZoom()).toBeCloseTo(zoom, 1);
  await expect.element(rightButton).toBeVisible();
});

it("zooms out only when the new arrangement is larger than the view", async () => {
  const branches = Array.from({ length: 24 }, (_, index) => `    枝${index}`).join("\n");
  const container = await renderMindmap(`mindmap\n  旅行\n${branches}`);
  const zoom = readZoom();
  await topicBox("旅行").click();
  await rightButton.click();
  await expect.poll(readArrangement).toBe("right");
  await waitForStillCanvas("旅行");
  expect(readZoom()).toBeLessThan(zoom);
  expect(findTopicsOutside(container)).toEqual([]);
});
