import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { forEachInOrder } from "#shared/in-order.ts";
import type { StateDiagram } from "../../../../entities/flowchart";
import { StudioPage } from "../studio-page";
import {
  readCanvasStateIds,
  readSavedStateDiagram,
  repository,
  waitForSettledStateDiagram,
} from "./state-diagram-ui-driver";
import "@mantine/core/styles.css";
import "../studio-page.css";

/** 状態遷移図の主な操作を、ユーザーと同じ操作で確かめる。 */

const source = `stateDiagram-v2
[*] --> Idle
state "待機" as Idle
state "作業" as Work {
  [*] --> Editing
  state "編集中" as Editing
  state "確認" as Review {
    Checking
  }
  Editing --> Review: submit
}
state "完了" as Done
Idle --> Work: start
Work --> Done: finish
Done --> [*]`;

let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
});

afterEach(() => {
  cleanup();
});

async function renderImported(): Promise<HTMLElement> {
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
  await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
  await page.getByRole("textbox", { name: "Mermaid コード", exact: true }).fill(source);
  await page.getByRole("button", { name: "インポート", exact: true }).click();
  await expect.poll(() => readCanvasStateIds(container)).toHaveLength(9);
  await waitForStillCanvas(container);
  return container;
}

/** 図を画面に収める動きが終わり、状態の位置が変わらなくなるまで待つ。 */
async function waitForStillCanvas(container: HTMLElement): Promise<void> {
  let previous = "";
  let stillCount = 0;
  await expect
    .poll(() => {
      const { height, width, x, y } = nodeOf(container, "Work").getBoundingClientRect();
      const current = [x, y, width, height].join(",");
      stillCount = current === previous ? stillCount + 1 : 0;
      previous = current;
      return stillCount;
    })
    .toBeGreaterThanOrEqual(3);
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

function stateOf(diagram: StateDiagram, stateId: string) {
  return diagram.stateModel.states.find((state) => state.id === stateId);
}

function statesLabeled(diagram: StateDiagram, label: string) {
  return diagram.stateModel.states.filter((state) => state.label === label);
}

function handleOf(container: HTMLElement, stateId: string): HTMLElement {
  const handle = nodeOf(container, stateId).querySelector<HTMLElement>(".react-flow__handle-right");
  if (handle === null) throw new Error(`state ${stateId} has no handle`);
  return handle;
}

function parentOf(diagram: StateDiagram, stateId: string): string | undefined {
  return diagram.stateModel.states.find((state) => state.id === stateId)?.parentStateId;
}

function nodeOf(container: HTMLElement, stateId: string): HTMLElement {
  const node = container.querySelector<HTMLElement>(`.react-flow__node[data-id="${stateId}"]`);
  if (node === null) throw new Error(`state ${stateId} is not on the canvas`);
  return node;
}

/** d3 のドラッグと同じ順にマウスのイベントを送り、離す前の案内を返す。 */
async function dragBy(
  container: HTMLElement,
  stateId: string,
  delta: { readonly dx: number; readonly dy: number },
): Promise<string | undefined> {
  const node = nodeOf(container, stateId);
  const bounds = node.getBoundingClientRect();
  const start = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const init = (step: number, buttons: number): MouseEventInit => ({
    bubbles: true,
    button: 0,
    buttons,
    cancelable: true,
    clientX: start.x + (delta.dx * step) / 8,
    clientY: start.y + (delta.dy * step) / 8,
    view: window,
  });
  node.dispatchEvent(new MouseEvent("mousedown", init(0, 1)));
  await forEachInOrder([1, 2, 3, 4, 5, 6, 7, 8], async (step) => {
    window.dispatchEvent(new MouseEvent("mousemove", init(step, 1)));
    await nextFrame();
  });
  const hint = container.querySelector(".state-drop-hint")?.textContent;
  window.dispatchEvent(new MouseEvent("mouseup", init(8, 0)));
  return hint;
}

it("groups selected states with the shortcut and names the new composite in place", async () => {
  const container = await renderImported();
  await userEvent.click(nodeOf(container, "Idle"));
  await userEvent.keyboard("{Meta>}g{/Meta}");
  const input = page.getByRole("textbox", { name: "状態名", exact: true }).first();
  await expect.element(input).toHaveFocus();
  await input.fill("受付");
  await userEvent.keyboard("{Enter}");
  await expect
    .poll(async () => {
      const diagram = await readSavedStateDiagram();
      const [composite] = statesLabeled(diagram, "受付");
      return [composite?.kind, parentOf(diagram, "Idle") === composite?.id];
    })
    .toEqual(["composite", true]);
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(async () => parentOf(await readSavedStateDiagram(), "Idle")).toBeUndefined();
});

it("moves a dragged state into the composite under the pointer and explains it", async () => {
  const container = await renderImported();
  const work = nodeOf(container, "Work").getBoundingClientRect();
  const done = nodeOf(container, "Done").getBoundingClientRect();
  // 「作業」の枠の左の余白（中の「確認」の枠にはかからない）へ、真ん中を動かす。
  const hint = await dragBy(container, "Done", {
    dx: work.x + 8 - (done.x + done.width / 2),
    dy: work.y + work.height / 2 - (done.y + done.height / 2),
  });
  expect(hint).toBe("「作業」に入る");
  await expect.poll(async () => parentOf(await readSavedStateDiagram(), "Done")).toBe("Work");
});

it("keeps a state in its composite however far it is dragged", async () => {
  const container = await renderImported();
  const hint = await dragBy(container, "Checking", { dx: 500, dy: 0 });
  expect(hint).toBeUndefined();
  await expect
    .poll(async () => {
      const state = stateOf(await readSavedStateDiagram(), "Checking");
      return [state?.parentStateId, state?.position?.x];
    })
    .toEqual(["Review", expect.toSatisfy((x: number) => x > 400)]);
});

it("ends a drag that is released over a disabled button", async () => {
  const container = await renderImported();
  const before = stateOf(await readSavedStateDiagram(), "Done")?.position;
  const button = page.getByRole("button", { name: "状態を貼り付け", exact: true });
  await expect.element(button).toBeDisabled();
  // 閉じる途中のインポートの画面をつかまないようにする。
  await expect.poll(() => document.querySelector(".mantine-Modal-overlay")).toBeNull();
  // ブラウザは、押せないボタンの上で離したことをページに知らせない。本物のマウスの操作で確かめる。
  await userEvent.dragAndDrop(nodeOf(container, "Done"), button, { force: true, steps: 6 });
  await expect
    .poll(async () => stateOf(await readSavedStateDiagram(), "Done")?.position)
    .not.toEqual(before);
});

it("does not connect states inside separate composites", async () => {
  const container = await renderImported();
  await userEvent.click(nodeOf(container, "Idle"));
  await userEvent.keyboard("{Meta>}g{/Meta}");
  await userEvent.keyboard("{Escape}");
  await waitForSettledStateDiagram(container);
  await userEvent.dragAndDrop(handleOf(container, "Checking"), nodeOf(container, "Idle"), {
    force: true,
    steps: 6,
  });
  await expect
    .element(page.getByRole("status").filter({ hasText: "別々の複合状態の中どうしはつなげません" }))
    .toBeInTheDocument();
  expect((await readSavedStateDiagram()).stateModel.transitions).toHaveLength(6);
});

it("deletes selected states with the delete key in one undoable step", async () => {
  const container = await renderImported();
  await userEvent.click(nodeOf(container, "Idle"));
  await userEvent.click(nodeOf(container, "Done"), { modifiers: ["Shift"] });
  await userEvent.keyboard("{Delete}");
  await expect.poll(() => readCanvasStateIds(container)).toHaveLength(7);
  const diagram = await waitForSettledStateDiagram(container);
  expect(diagram.stateModel.transitions.map((item) => item.fromStateId)).toEqual([
    "Work_start",
    "Editing",
  ]);
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(() => readCanvasStateIds(container)).toHaveLength(9);
});

it("copies a composite with its contents and pastes it", async () => {
  const container = await renderImported();
  await page.getByRole("button", { name: "複合状態「確認」", exact: true }).click();
  await userEvent.keyboard("{Meta>}c{/Meta}");
  await userEvent.keyboard("{Meta>}v{/Meta}");
  await expect.poll(() => readCanvasStateIds(container)).toHaveLength(11);
  const diagram = await waitForSettledStateDiagram(container);
  const copies = statesLabeled(diagram, "確認");
  expect(copies.map((state) => state.parentStateId)).toEqual(["Work", "Work"]);
});

it("selects every pasted state so that the next delete removes only the copies", async () => {
  const container = await renderImported();
  const before = readCanvasStateIds(container);
  await userEvent.click(nodeOf(container, "Idle"));
  await userEvent.click(nodeOf(container, "Done"), { modifiers: ["Shift"] });
  await userEvent.keyboard("{Meta>}c{/Meta}");
  await userEvent.keyboard("{Meta>}v{/Meta}");
  await expect.poll(() => readCanvasStateIds(container)).toHaveLength(before.length + 2);
  await userEvent.keyboard("{Delete}");
  await expect.poll(() => readCanvasStateIds(container)).toEqual(before);
});

it("ignores canvas shortcuts pressed in a menu drawn outside the canvas", async () => {
  const container = await renderImported();
  await userEvent.click(nodeOf(container, "Idle"));
  await userEvent.keyboard("{Meta>}c{/Meta}");
  const before = readCanvasStateIds(container);
  await page.getByRole("button", { name: "複合状態に移す", exact: true }).click();
  await expect.poll(() => document.activeElement?.closest("[role=menu]")).toBeTruthy();
  await userEvent.keyboard("{Meta>}v{/Meta}");
  await userEvent.keyboard("{Meta>}g{/Meta}");
  await waitForSettledStateDiagram(container);
  expect(readCanvasStateIds(container)).toEqual(before);
});

it("ungroups and deletes composites from the toolbar above the frame", async () => {
  const container = await renderImported();
  await page.getByRole("button", { name: "複合状態「確認」", exact: true }).click();
  await page.getByRole("button", { name: "複合状態を解除", exact: true }).first().click();
  await expect.poll(async () => parentOf(await readSavedStateDiagram(), "Checking")).toBe("Work");
  await page.getByRole("button", { name: "複合状態「作業」", exact: true }).click();
  await page.getByRole("button", { name: "複合状態を削除", exact: true }).first().click();
  await expect
    .poll(() => readCanvasStateIds(container))
    .toEqual(["Done", "Idle", "root_end", "root_start"]);
});

it("keeps a top-to-bottom direction chosen in the toolbar and can clear it again", async () => {
  await renderImported();
  await page.getByRole("button", { name: "複合状態「確認」", exact: true }).click();
  const direction = page.getByRole("combobox", { name: "複合状態の向き", exact: true });
  await expect.element(direction).toHaveValue("外側の向きに従う");

  await direction.click();
  await page.getByRole("option", { name: "上から下", exact: true }).click();
  await expect.poll(readReviewDirection).toBe("TB");

  await direction.click();
  await page.getByRole("option", { name: "外側の向きに従う", exact: true }).click();
  await expect.poll(readReviewDirection).toBeUndefined();
});

async function readReviewDirection() {
  const { stateModel } = await readSavedStateDiagram();
  return stateModel?.states.find((state) => state.id === "Review")?.direction;
}
