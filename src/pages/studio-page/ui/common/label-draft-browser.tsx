/// <reference types="vite-plus/test/browser-playwright" />
import { MantineProvider } from "@mantine/core";
import { ReactFlow } from "@xyflow/react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { cdp, page, userEvent } from "vite-plus/test/browser/context";
import { EdgeLabelEditor } from "../flowchart-canvas/flow-edge-label-editor";
import { FlowNode, type FlowCanvasNode } from "../flowchart-canvas/flow-node";
import { CommitTextInput } from "./commit-text-input";
import { CommitTextarea } from "./commit-textarea";
import "@mantine/core/styles.css";
import "@xyflow/react/dist/style.css";

type RenderField = (label: string, onSave: (label: string) => void) => ReactNode;

const nodeTypes = { "flow-node": FlowNode };

const renderEdgeField: RenderField = (label, onSave) => (
  <EdgeLabelEditor
    allowsLineBreaks
    displayLines={[]}
    edgeId="edge"
    label={label}
    selected
    onChangeLabel={(_edgeId, next) => {
      onSave(next);
    }}
    onRemove={() => {}}
  />
);

const renderNodeField: RenderField = (label, onSave) => {
  const node: FlowCanvasNode = {
    data: {
      isEditing: true,
      label,
      onBeginEdit: () => {},
      onCancelEdit: () => {},
      onCommitLabel: (_nodeId, next) => {
        onSave(next);
      },
      shape: "process",
    },
    id: "node",
    position: { x: 0, y: 0 },
    type: "flow-node",
  };

  return (
    <div style={{ height: 300, width: 500 }}>
      <ReactFlow nodeTypes={nodeTypes} nodes={[node]} />
    </div>
  );
};

const fields: readonly { readonly name: string; readonly renderField: RenderField }[] = [
  { name: "線の名前", renderField: renderEdgeField },
  { name: "箱の名前", renderField: renderNodeField },
  {
    name: "複数行の編集の欄",
    renderField: (label, onSave) => (
      <CommitTextarea label="名前" syncKey="field" value={label} onCommit={onSave} />
    ),
  },
  {
    name: "1行の編集の欄",
    renderField: (label, onSave) => (
      <CommitTextInput label="名前" syncKey="field" value={label} onCommit={onSave} />
    ),
  },
];

/** 変換を決める Enter は、Safari では確定した後に keyCode 229 で届く。 */
const safariCompositionEnter = { bubbles: true, key: "Enter", keyCode: 229 };

let cleanup = () => {};

afterEach(() => {
  cleanup();
});

describe.each(fields)("$name", ({ renderField }) => {
  it("変換中の Enter では決めず、変換が終わったあとの Enter で決める", async () => {
    const { field, readSaved } = await openField(renderField);

    await userEvent.clear(field);
    await cdp().send("Input.imeSetComposition", {
      selectionEnd: 2,
      selectionStart: 2,
      text: "ざい",
    });
    await pressEnterInComposition();
    await expect.element(field).toHaveFocus();

    await cdp().send("Input.insertText", { text: "在庫" });
    await expect.element(field).toHaveFocus();
    field.element().dispatchEvent(new KeyboardEvent("keydown", safariCompositionEnter));
    await expect.element(field).toHaveFocus();
    expect(readSaved()).toBe("注文");
    await userEvent.keyboard("{Enter}");
    await expect.poll(readSaved).toBe("在庫");
    await expect.poll(() => document.activeElement).toBe(document.body);
  });

  it("書いていなければ、開いているあいだにファイルで変わった名前を残す", async () => {
    const { changeFile, field, readSaved } = await openField(renderField);

    changeFile("AI の名前");
    await expect.element(field).toHaveValue("AI の名前");
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => document.activeElement).toBe(document.body);
    expect(readSaved()).toBe("AI の名前");
  });

  it("書いている途中でファイルの名前が変わっても、書いた文字を残す", async () => {
    const { changeFile, field, readSaved } = await openField(renderField);

    await userEvent.fill(field, "自分の名前");
    changeFile("AI の名前");
    await expect.poll(readSaved).toBe("AI の名前");
    await expect.element(field).toHaveValue("自分の名前");
    await userEvent.keyboard("{Enter}");
    await expect.poll(readSaved).toBe("自分の名前");
  });
});

describe("線の名前と消すボタン", () => {
  it("消すボタンを通り過ぎて欄を離れても、書いた名前を保存する", async () => {
    const { field, readSaved } = await openField(renderEdgeField);

    await userEvent.fill(field, "出荷");
    await userEvent.keyboard("{Tab}");
    await expect.element(page.getByRole("button", { name: "接続を削除" })).toHaveFocus();
    expect(readSaved()).toBe("注文");
    await userEvent.keyboard("{Tab}");
    await expect.poll(readSaved).toBe("出荷");
  });
});

async function openField(renderField: RenderField) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  let saved = "";

  const changeFile = (label: string) => {
    saved = label;
    root.render(<MantineProvider>{renderField(label, changeFile)}</MantineProvider>);
  };

  cleanup = () => {
    root.unmount();
    container.remove();
  };
  changeFile("注文");

  const field = page.getByRole("textbox");
  await expect.element(field).toHaveValue("注文");
  await userEvent.click(field);
  await expect.element(field).toHaveFocus();
  return { changeFile, field, readSaved: () => saved };
}

async function pressEnterInComposition(): Promise<void> {
  const enter = { code: "Enter", key: "Enter", windowsVirtualKeyCode: 229 };
  await cdp().send("Input.dispatchKeyEvent", { ...enter, type: "rawKeyDown" });
  await cdp().send("Input.dispatchKeyEvent", { ...enter, type: "keyUp" });
}
