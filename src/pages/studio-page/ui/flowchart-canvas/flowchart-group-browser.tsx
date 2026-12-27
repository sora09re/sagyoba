import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { ClipboardHarness } from "./flowchart-clipboard-browser";
import "@mantine/core/styles.css";
import "../studio-page.css";

beforeEach(async () => {
  await page.viewport(1200, 900);
});

it("groups selected nodes with a shortcut, edits the title and undoes it as one step", async () => {
  const { root, container } = renderCanvas();
  try {
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(4);
    await userEvent.click(findNode("node_2"));
    await userEvent.keyboard("{Shift>}");
    await userEvent.click(findNode("node_3"));
    await userEvent.keyboard("{/Shift}");
    await expect
      .element(page.getByRole("button", { name: "グループにする", exact: true }))
      .toBeVisible();
    await userEvent.keyboard("{Control>}g{/Control}");
    const input = page.getByRole("textbox", { name: "グループのタイトル" });
    await expect.element(input).toHaveFocus();
    // 作った直後のタイトルは全選択されているので、そのまま入力すると置き換わる。
    await userEvent.keyboard("審査{Enter}");
    await expect.poll(() => readGroupLabels(container)).toEqual(["審査"]);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(() => readGroupLabels(container)).toEqual(["新しいグループ"]);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(() => readGroupLabels(container)).toEqual([]);
  } finally {
    root.unmount();
    container.remove();
  }
});

it("selects a group from its label and clears it from the empty canvas", async () => {
  const { root, container } = renderCanvas();
  try {
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(4);
    await userEvent.click(findNode("node_3"));
    await page.getByRole("button", { name: "グループにする", exact: true }).click();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => readGroupLabels(container)).toEqual(["新しいグループ"]);
    const label = page.getByRole("button", { name: "グループ「新しいグループ」", exact: true });
    await label.click();
    await expect.element(label).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(findPane(container), {
      position: { x: 8, y: 8 },
    });
    await expect.element(label).toHaveAttribute("aria-pressed", "false");
  } finally {
    root.unmount();
    container.remove();
  }
});

it("moves a selected node into a group from the toolbar and undoes it as one step", async () => {
  const { root, container } = renderCanvas();
  try {
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(4);
    await userEvent.click(findNode("node_3"));
    await page.getByRole("button", { name: "グループにする", exact: true }).click();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => readGroupLabels(container)).toEqual(["新しいグループ"]);
    const groupedWidth = readGroupWidth(container);
    const nodeBefore = findNode("node_1").getBoundingClientRect();

    await userEvent.click(findNode("node_1"));
    await expect
      .element(page.getByRole("button", { name: "グループから外す", exact: true }))
      .not.toBeInTheDocument();
    await page.getByRole("button", { name: "グループに移す", exact: true }).click();
    await page.getByRole("menuitem", { name: "新しいグループ" }).click();
    await expect.poll(() => readGroupWidth(container)).toBeGreaterThan(groupedWidth);
    expect(findNode("node_1").getBoundingClientRect().x).toBeCloseTo(nodeBefore.x, 0);
    await expect
      .element(page.getByRole("button", { name: "グループから外す", exact: true }))
      .toBeVisible();

    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(() => readGroupWidth(container)).toBeCloseTo(groupedWidth, 0);
  } finally {
    root.unmount();
    container.remove();
  }
});

it("keeps a node in its group however far it is dragged", async () => {
  const { root, container } = renderCanvas();
  try {
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(4);
    await userEvent.click(findNode("node_3"));
    await page.getByRole("button", { name: "グループにする", exact: true }).click();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => readGroupLabels(container)).toEqual(["新しいグループ"]);
    const frameBefore = readGroupFrame(container);

    await userEvent.dragAndDrop(findNode("node_3"), container, {
      steps: 10,
      targetPosition: { x: 1000, y: 120 },
    });

    // 遠くへ動かしても、グループのまま枠がついてくる。外すのはボタンだけ。
    const frameAfter = readGroupFrame(container);
    const node = findNode("node_3").getBoundingClientRect();
    expect(frameAfter.x).toBeGreaterThan(frameBefore.x + 100);
    expect(node.x).toBeGreaterThan(frameAfter.x);
    expect(node.right).toBeLessThan(frameAfter.right);
    expect(container.querySelector(".flow-group-drop-hint")).toBeNull();
  } finally {
    root.unmount();
    container.remove();
  }
});

function findPane(container: HTMLElement): HTMLElement {
  const pane = container.querySelector(".react-flow__pane");
  if (!(pane instanceof HTMLElement)) throw new TypeError("Missing canvas pane");
  return pane;
}

function readGroupFrame(container: HTMLElement): DOMRect {
  const group = container.querySelector(".flow-group[data-group-id]");
  if (!(group instanceof HTMLElement)) throw new TypeError("Missing group frame");
  return group.getBoundingClientRect();
}

function readGroupWidth(container: HTMLElement): number {
  return readGroupFrame(container).width;
}

function renderCanvas() {
  const container = document.createElement("div");
  container.style.cssText =
    "height:720px;width:1100px;position:relative;display:flex;flex-direction:column";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <ClipboardHarness />
    </MantineProvider>,
  );
  return { root, container };
}

function readGroupLabels(container: HTMLElement): string[] {
  return [...container.querySelectorAll(".flow-group-label")].map(
    (label) => (label instanceof HTMLTextAreaElement ? label.value : label.textContent) ?? "",
  );
}

function findNode(id: string): HTMLElement {
  const node = document.querySelector(`.react-flow__node[data-id="${id}"]`);
  if (!(node instanceof HTMLElement)) throw new TypeError(`Missing node ${id}`);
  return node;
}
