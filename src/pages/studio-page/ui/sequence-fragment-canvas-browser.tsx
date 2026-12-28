import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  createIndexedDbFileRepository,
  generateDiagramMermaid,
} from "../../../features/studio-file";
import { isSequenceFragment, type SequenceDiagram } from "../../../entities/sequence-diagram";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

/** シーケンス図の枠（Loop・Alt など）を、キャンバスの上だけで作って直せることを確かめる。 */

const repository = createIndexedDbFileRepository();
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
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
  await createSequenceDiagram();
});

async function createSequenceDiagram() {
  await page.getByRole("button", { name: "新規作成", exact: true }).click();
  await page.getByRole("dialog").getByRole("radio", { name: "シーケンス図" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "作成" }).click();
  // 閉じる途中の小窓の見本にも同じ文字があるので、消えるまで待つ。
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.poll(() => document.querySelectorAll(".sequence-message").length).toBe(2);
}

afterEach(() => {
  cleanup();
});

async function readSavedDiagram(): Promise<SequenceDiagram> {
  const [summary] = await repository.list();
  const diagram = summary === undefined ? undefined : await repository.get(summary.id);

  if (diagram?.type !== "sequence") {
    throw new Error("The sequence diagram was not saved.");
  }

  return diagram;
}

function messageLabel(index: number): Element {
  const label = document.querySelectorAll(".sequence-message-label")[index];

  if (label === undefined) {
    throw new Error(`The message label ${String(index)} was not found.`);
  }

  return label;
}

function fragmentTab(): Element {
  const tab = document.querySelector(".sequence-fragment-tab");

  if (tab === null) {
    throw new Error("The frame tab was not found.");
  }

  return tab;
}

async function parentOf(messageLabelText: string) {
  const diagram = await readSavedDiagram();

  return diagram.messages.find((message) => message.label === messageLabelText)?.parentId;
}

/** 最初のメッセージ（リクエスト）だけを loop で囲む。 */
async function wrapFirstMessage(name: string) {
  await userEvent.click(page.elementLocator(messageLabel(0)));
  await userEvent.keyboard("{Control>}g{/Control}");
  await expect.element(page.getByRole("textbox", { name: "枠の条件をその場で編集" })).toHaveFocus();
  await userEvent.keyboard(`${name}{Enter}`);
  await expect.poll(async () => (await readSavedDiagram()).extensions?.[0]?.label).toBe(name);
}

it("wraps the selected messages with the shortcut, then changes the kind and adds an else branch", async () => {
  await userEvent.click(page.elementLocator(messageLabel(0)));
  await userEvent.click(page.elementLocator(messageLabel(1)), { modifiers: ["Shift"] });
  await expect.element(page.getByRole("toolbar", { name: "選んだものの操作" })).toBeVisible();
  await userEvent.keyboard("{Control>}g{/Control}");
  await expect.element(page.getByRole("textbox", { name: "枠の条件をその場で編集" })).toHaveFocus();
  await expect.element(page.getByRole("combobox", { name: "枠の種類" })).toBeVisible();
  await userEvent.keyboard("トークンがあるとき{Enter}");

  await expect
    .poll(async () => {
      const diagram = await readSavedDiagram();
      const frame = diagram.extensions?.[0];

      return [frame?.kind, frame?.label, ...diagram.messages.map((message) => message.parentId)];
    })
    .toEqual(["loop", "トークンがあるとき", "extension_1", "extension_1"]);

  await userEvent.click(page.elementLocator(fragmentTab()));
  await userEvent.selectOptions(page.getByRole("combobox", { name: "枠の種類" }), "alt");
  await page.getByRole("button", { name: "else の区切りを足す" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "区切りの文字をその場で編集" }))
    .toHaveFocus();
  await userEvent.keyboard("トークンがないとき{Enter}");

  await expect
    .poll(async () =>
      (await readSavedDiagram()).extensions
        ?.filter((extension) => isSequenceFragment(extension))
        .flatMap(({ branches = [] }) => branches.map((branch) => branch.label)),
    )
    .toEqual(["トークンがないとき"]);
  await expect
    .poll(async () => generateDiagramMermaid(await readSavedDiagram()))
    .toContain("  alt トークンがあるとき\n");
  await expect
    .poll(async () => generateDiagramMermaid(await readSavedDiagram()))
    .toContain("  else トークンがないとき\n  end");
});

it("moves a message into a frame by dragging it onto the frame", async () => {
  await wrapFirstMessage("再試行");
  await userEvent.dragAndDrop(
    page.elementLocator(messageLabel(1)),
    page.elementLocator(fragmentTab()),
  );

  await expect.poll(() => parentOf("レスポンス")).toBe("extension_1");
});

it("keeps the frame membership while ⌥ is held during the drag", async () => {
  await wrapFirstMessage("再試行");
  await userEvent.keyboard("{Alt>}");
  await userEvent.dragAndDrop(
    page.elementLocator(messageLabel(1)),
    page.elementLocator(fragmentTab()),
  );
  await userEvent.keyboard("{/Alt}");

  await expect
    .poll(async () => {
      const diagram = await readSavedDiagram();
      const response = diagram.messages.find((message) => message.label === "レスポンス");

      return [response?.parentId, response?.order];
    })
    .toEqual([undefined, 1]);
});

it("nests a frame inside a frame and unwraps it with the Delete key", async () => {
  await wrapFirstMessage("毎分");
  await userEvent.click(page.elementLocator(messageLabel(0)));
  await userEvent.keyboard("{Control>}g{/Control}");
  await expect.element(page.getByRole("textbox", { name: "枠の条件をその場で編集" })).toHaveFocus();
  await userEvent.keyboard("成功したとき{Enter}");

  await expect
    .poll(async () => {
      const diagram = await readSavedDiagram();

      return [
        diagram.extensions?.find((extension) => extension.label === "成功したとき")?.parentId,
        await parentOf("リクエスト"),
      ];
    })
    .toEqual(["extension_1", "extension_2"]);
  await expect.poll(() => document.querySelectorAll(".sequence-fragment").length).toBe(2);

  await userEvent.click(page.elementLocator(fragmentTab()));
  await expect.element(page.getByRole("toolbar", { name: "枠の操作" })).toBeVisible();
  await userEvent.keyboard("{Delete}");
  await expect
    .poll(async () => (await readSavedDiagram()).extensions?.map((extension) => extension.label))
    .toEqual(["成功したとき"]);
  await expect.poll(() => parentOf("リクエスト")).toBe("extension_2");
});
