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
  nextFrame,
  readPlace,
  repository,
  topicBox,
  waitForStillCanvas,
} from "./mindmap-canvas-ui-driver";
import "@mantine/core/styles.css";
import "../studio-page.css";

const source = `mindmap
  root((旅行))
    準備
      予約
      荷物
    食事
    観光`;
const initialOutline = "旅行(準備(予約 荷物) 食事 観光)";

let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
});

afterEach(() => {
  cleanup();
});

function renderStudio(): HTMLElement {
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
  return container;
}

async function renderImported(): Promise<HTMLElement> {
  const container = renderStudio();
  await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
  await page.getByRole("textbox", { name: "Mermaid コード", exact: true }).fill(source);
  await page.getByRole("button", { name: "インポート", exact: true }).click();
  await expect.element(topicBox("旅行")).toBeVisible();
  await expect.poll(() => document.querySelector(".mantine-Modal-overlay")).toBeNull();
  return container;
}

function readSelected(container: HTMLElement): string[] {
  return [...container.querySelectorAll(".react-flow__node.selected")].map(
    (node) => node.textContent,
  );
}

const labelInput = page.getByRole("textbox", { name: "トピックの文字", exact: true });

async function pressButton(name: string) {
  await page.getByRole("button", { name, exact: true }).click();
}

it("keeps adding topics with Tab and Enter without touching the mouse", async () => {
  await renderImported();
  await topicBox("食事").click();
  await userEvent.keyboard("{Tab}");
  await expect.element(labelInput).toHaveFocus();
  await userEvent.keyboard("朝食{Enter}");
  await userEvent.keyboard("{Enter}");
  await expect.element(labelInput).toHaveFocus();
  await userEvent.keyboard("昼食{Shift>}{Enter}{/Shift}弁当{Enter}");
  await expectOutline("旅行(準備(予約 荷物) 食事(朝食 昼食\n弁当) 観光)");
  await userEvent.keyboard("{Tab}");
  await expect.element(labelInput).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expectOutline("旅行(準備(予約 荷物) 食事(朝食 昼食\n弁当(新しいトピック)) 観光)");
});

it("renames a topic with a double click or F2 and cancels with Escape", async () => {
  await renderImported();
  await topicBox("観光").dblClick();
  await expect.element(labelInput).toHaveValue("観光");
  await labelInput.fill("美術館");
  await userEvent.keyboard("{Enter}");
  await expectOutline("旅行(準備(予約 荷物) 食事 美術館)");
  await userEvent.keyboard("{F2}");
  await labelInput.fill("取り消す");
  await userEvent.keyboard("{Escape}");
  await expect.element(labelInput).not.toBeInTheDocument();
  await expect.element(topicBox("美術館")).toHaveFocus();
  await expectOutline("旅行(準備(予約 荷物) 食事 美術館)");
});

it("does not finish the text with the Enter that ends an IME conversion", async () => {
  await renderImported();
  await topicBox("観光").dblClick();
  labelInput
    .element()
    .dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, isComposing: true, key: "Enter" }),
    );
  await nextFrame();
  await expect.element(labelInput).toHaveFocus();
});

it("moves the selection with the arrow keys and leaves the topics where they are", async () => {
  const container = await renderImported();
  await topicBox("準備").click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(() => readSelected(container)).toEqual(["予約"]);
  await userEvent.keyboard("{ArrowDown}");
  await expect.poll(() => readSelected(container)).toEqual(["荷物"]);
  await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
  await expect.poll(() => readSelected(container)).toEqual(["旅行"]);
  await userEvent.keyboard("{ArrowLeft}");
  await expect.poll(() => readSelected(container)).toEqual(["食事"]);
  await userEvent.keyboard("{ArrowDown}");
  await expect.poll(() => readSelected(container)).toEqual(["観光"]);
  await userEvent.keyboard("{ArrowRight}{ArrowRight}");
  await expect.poll(() => readSelected(container)).toEqual(["準備"]);
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => readSelected(container)).toEqual([]);
  await userEvent.keyboard("{Tab}");
  await expectOutline(initialOutline);
});

it("drops a topic with its branch into another topic in one undoable step", async () => {
  const container = await renderImported();
  const release = await dragOver("準備", "観光", 0.5);
  const child = topicBox("予約").element().getBoundingClientRect();
  const parent = topicBox("準備").element().getBoundingClientRect();
  expect(child.x).toBeGreaterThan(parent.right);
  expect(container.querySelector("[data-drop-side=into]")?.textContent).toBe("観光");
  release();
  await expectOutline("旅行(食事 観光(準備(予約 荷物)))");
  expect(container.querySelector("[data-drop-side]")).toBeNull();
  await pressButton("元に戻す");
  await expectOutline(initialOutline);
});

it("drops a topic before another topic when released on its upper edge", async () => {
  const container = await renderImported();
  const release = await dragOver("観光", "予約", 0.1);
  expect(container.querySelector("[data-drop-side=before]")?.textContent).toBe("予約");
  release();
  await expectOutline("旅行(準備(観光 予約 荷物) 食事)");
});

it("puts a topic back when it is dropped on its own branch", async () => {
  const container = await renderImported();
  await waitForStillCanvas("準備");
  const before = readPlace("準備");
  const release = await dragOver("準備", "予約", 0.5);
  expect(container.querySelector("[data-drop-side]")).toBeNull();
  release();
  await expect.poll(() => readPlace("準備")).toEqual(before);
  await expectOutline(initialOutline);
  await expect.element(page.getByRole("button", { name: "元に戻す", exact: true })).toBeDisabled();
});

it("deletes the selected topics with their branches in one undoable step but keeps the root", async () => {
  await renderImported();
  await topicBox("準備").click();
  await topicBox("観光").click({ modifiers: ["Shift"] });
  await userEvent.keyboard("{Delete}");
  await expectOutline("旅行(食事)");
  await pressButton("元に戻す");
  await expectOutline(initialOutline);
  await topicBox("旅行").click();
  await expect
    .element(page.getByRole("button", { name: "選んだものを削除", exact: true }))
    .toBeDisabled();
  await userEvent.keyboard("{Delete}");
  await expectOutline(initialOutline);
});

it("starts a blank mind map from the add button", async () => {
  await repository.save(await importDiagramFile("mindmap", "計画.mmd"));
  renderStudio();
  await pressButton("中心のトピックを追加");
  await expect.element(labelInput).toHaveFocus();
  await userEvent.keyboard("計画{Enter}{Tab}");
  await expect.element(labelInput).toHaveFocus();
  await userEvent.keyboard("最初{Enter}");
  await expectOutline("計画(最初)");
});

it("moves the view to a topic added outside it", async () => {
  const container = await renderImported();
  await topicBox("予約").click();
  for (let depth = 0; depth < 6; depth += 1) {
    // oxlint-disable-next-line no-await-in-loop
    await userEvent.keyboard("{Tab}");
    // oxlint-disable-next-line no-await-in-loop
    await expect.element(labelInput).toHaveFocus();
    // oxlint-disable-next-line no-await-in-loop
    await userEvent.keyboard(`とても長い名前のトピック${depth}{Enter}`);
  }
  const last = "とても長い名前のトピック5";
  await waitForStillCanvas(last);
  const box = topicBox(last).element().getBoundingClientRect();
  const center = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
  expect(center?.closest(".react-flow__node")?.textContent).toBe(last);
  expect(box.right).toBeLessThanOrEqual(container.getBoundingClientRect().right);
});

it("changes the shape in the editor beside the topic", async () => {
  const container = await renderImported();
  await topicBox("食事").click();
  await pressButton("選んだものを編集する");
  await page.getByRole("combobox", { name: "形", exact: true }).click();
  await page.getByRole("option", { name: "雲", exact: true }).click();
  await expect.poll(() => container.querySelector("[data-shape=cloud]")?.textContent).toBe("食事");
});

const addChildButton = page.getByRole("button", { name: "子トピックを追加", exact: true });

it.each([
  { label: "予約", outline: "旅行(準備(予約(手配) 荷物) 食事 観光)", side: "right" },
  { label: "食事", outline: "旅行(準備(予約 荷物) 食事(手配) 観光)", side: "left" },
  { label: "旅行", outline: "旅行(準備(予約 荷物) 食事 観光 手配)", side: "right" },
])("adds a child of $label with the button beside it", async ({ label, outline, side }) => {
  await renderImported();
  await expect.element(addChildButton).not.toBeInTheDocument();
  await topicBox(label).click();
  await expect.element(addChildButton).toBeVisible();
  const button = addChildButton.element().getBoundingClientRect();
  const topic = topicBox(label).element().getBoundingClientRect();
  expect(button.left >= topic.right).toBe(side === "right");
  expect(button.right <= topic.left).toBe(side === "left");
  expect(findTopicsUnder(addChildButton.element())).toEqual([]);
  await addChildButton.click();
  await expect.element(labelInput).toHaveFocus();
  await expect.element(addChildButton).not.toBeInTheDocument();
  await userEvent.keyboard("手配{Enter}");
  await expectOutline(outline);
});

it("removes a child added with the button in one undo step", async () => {
  await renderImported();
  await topicBox("食事").click();
  await addChildButton.click();
  await expect.element(labelInput).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expectOutline("旅行(準備(予約 荷物) 食事(新しいトピック) 観光)");
  await pressButton("元に戻す");
  await expectOutline(initialOutline);
});

it("offers the add button only while one topic is selected and still", async () => {
  await renderImported();
  await topicBox("予約").click();
  await expect.element(addChildButton).toBeVisible();
  await topicBox("食事").click({ modifiers: ["Shift"] });
  await expect.element(addChildButton).not.toBeInTheDocument();
  await topicBox("観光").click();
  await expect.element(addChildButton).toBeVisible();
  const release = await dragOver("観光", "食事", 0.5);
  await expect.element(addChildButton).not.toBeInTheDocument();
  release();
  await expectOutline("旅行(準備(予約 荷物) 食事(観光))");
});

function findPrompt(button: Element): Element {
  return button.closest(".element-prompt") ?? button;
}

it.each(["旅行", "準備", "予約", "荷物", "食事", "観光"])(
  "keeps the edit and comment buttons of %s clear of the add button and the topics",
  async (label) => {
    await renderImported();
    await topicBox(label).click();
    const edit = page.getByRole("button", { name: "選んだものを編集する" });
    await expect.element(edit).toBeVisible();
    await expect.element(addChildButton).toBeVisible();
    const prompt = findPrompt(edit.element());
    expect(findTopicsUnder(prompt)).toEqual([]);
    expect(isOverlapping(prompt, addChildButton.element())).toBe(false);
  },
);
