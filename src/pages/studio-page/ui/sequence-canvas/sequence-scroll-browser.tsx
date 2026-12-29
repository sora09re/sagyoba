import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../../entities/flowchart";
import { StudioPage } from "../studio-page";
import "@mantine/core/styles.css";
import "../studio-page.css";

/** 長いシーケンス図をスクロールしても、参加者の名前が見え、描きかけの線や案内が残らないことを確かめる。 */

const repository = createIndexedDbFileRepository();
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 700);
  await clearDiagrams();
  const container = document.createElement("div");
  container.style.cssText = "height:680px;width:1380px;display:grid";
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
  await importLongDiagram();
});

afterEach(async () => {
  cleanup();
  await clearDiagrams();
});

async function clearDiagrams() {
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
}

async function importLongDiagram() {
  const messages = Array.from({ length: 14 }, (_, index) => `A->>B: メッセージ${String(index)}`);
  await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Mermaid コード", exact: true })
    .fill(
      ["sequenceDiagram", "participant A as 利用者", "participant B as 窓口", ...messages].join(
        "\n",
      ),
    );
  await page.getByRole("dialog").getByRole("button", { name: "インポート", exact: true }).click();
  await expect.poll(() => document.querySelectorAll(".sequence-message").length).toBe(14);
}

function find(selector: string): Element {
  const element = document.querySelector(selector);

  if (element === null) {
    throw new Error(`${selector} was not found.`);
  }

  return element;
}

async function scrollDown() {
  find(".sequence-diagram-stage").scrollTop = 500;
  await expect.poll(() => document.querySelector(".sequence-pinned-participants")).not.toBeNull();
}

function touch(target: Element, type: string, x: number, y: number) {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      button: type === "pointermove" ? -1 : 0,
      cancelable: true,
      clientX: x,
      clientY: y,
      pointerId: 1,
      pointerType: "touch",
    }),
  );
}

it("keeps the participant names and their controls at the top while scrolling", async () => {
  expect(document.querySelector(".sequence-pinned-participants")).toBeNull();
  await scrollDown();

  const stage = find(".sequence-diagram-stage").getBoundingClientRect();
  const name = find('.sequence-pinned-participants [data-participant-id="A"]');
  const column = find('.sequence-lifeline-hit[data-participant-id="A"]').getBoundingClientRect();
  const box = name.getBoundingClientRect();
  expect(box.top).toBeGreaterThanOrEqual(stage.top);
  expect(box.bottom).toBeLessThan(stage.top + 80);
  expect(Math.abs(box.x + box.width / 2 - (column.x + column.width / 2))).toBeLessThan(1);

  // ブラウザの自動操作は、押す前に元の位置までスクロールするので、イベントを直接送る。
  name.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
  const editor = page.getByRole("textbox", { name: "参加者名をその場で編集" });
  await expect.element(editor).toHaveFocus();
  expect(find(".sequence-diagram-stage").scrollTop).toBe(500);
  await userEvent.keyboard("お客さま{Enter}");
  await expect.poll(() => name.textContent).toContain("お客さま");
  await expect.element(page.getByRole("toolbar", { name: "参加者の操作" })).toBeVisible();

  find(".sequence-diagram-stage").scrollTop = 0;
  await expect.poll(() => document.querySelector(".sequence-pinned-participants")).toBeNull();
});

it.each([
  { preview: ".sequence-connect-preview", target: ".sequence-lifeline-hit" },
  { preview: ".sequence-drop-indicator", target: ".sequence-message-label" },
])(
  "removes $preview when the browser takes over the touch to scroll",
  async ({ preview, target }) => {
    const element = find(target);
    const svg = find(".sequence-diagram-scroll-content > svg");
    const box = element.getBoundingClientRect();
    const x = box.x + box.width / 2;
    const y = find(".sequence-diagram-stage").getBoundingClientRect().y + 130;
    // 合成したイベントの指は実在しないので、捕まえる呼び出しは何もしないようにする。
    Object.assign(svg, { setPointerCapture: () => {} });
    touch(element, "pointerdown", x, y);
    await expect
      .poll(() => {
        touch(svg, "pointermove", x + 20, y + 180);
        return document.querySelector(preview);
      })
      .not.toBeNull();

    touch(svg, "pointercancel", x, y);
    await expect.poll(() => document.querySelector(preview)).toBeNull();
    touch(svg, "pointermove", x + 20, y + 200);
    await expect.poll(() => document.querySelector(preview)).toBeNull();
    expect(document.querySelectorAll(".sequence-message")).toHaveLength(14);
  },
);
