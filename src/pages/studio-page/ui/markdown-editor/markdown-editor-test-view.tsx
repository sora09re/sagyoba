import { EditorView } from "@codemirror/view";
import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { expect, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import {
  editMarkdownText,
  markdownTemplate,
  type MarkdownDocument,
} from "../../../../entities/studio-file";
import { TestPane } from "../common/test-pane";
import { MarkdownEditor } from "./markdown-editor";
import { NoteTestContexts } from "./note-test-contexts";
import "@mantine/core/styles.css";
import "../studio-page.css";

let cleanup = () => {};

export function cleanUp(): void {
  cleanup();
}

export const opened = vi.fn<(name: string) => boolean>((name) => name === "a b.mmd");

/** テストのために、ノートを画面に出す。 */
export async function render(text: string, width = 1000) {
  await page.viewport(1200, 800);
  const container = document.createElement("div");
  container.style.cssText = `height:700px;width:${width}px`;
  document.body.append(container);
  const root = createRoot(container);
  let current: MarkdownDocument = { ...markdownTemplate, text };
  const draw = (next: MarkdownDocument) => {
    current = next;
    root.render(
      <MantineProvider>
        <NoteTestContexts openFile={opened}>
          <div className="app-shell">
            <TestPane>
              <MarkdownEditor
                document={current}
                onChangeText={async (shown, typed) => {
                  await Promise.resolve();
                  draw(editMarkdownText(current, shown, typed));
                }}
                onOpenFile={opened}
              />
            </TestPane>
          </div>
        </NoteTestContexts>
      </MantineProvider>,
    );
  };
  draw(current);
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  await expect.element(page.getByRole("textbox", { name: "Markdown" })).toBeInTheDocument();
  const editor = container.querySelector<HTMLElement>(".cm-editor");
  const view = editor === null ? undefined : EditorView.findFromDOM(editor);
  if (view === null || view === undefined) throw new Error("入力欄がありません。");
  return {
    container,
    /** 「|」の所にカーソルを置く。 */
    placeCaret: (marked: string) => {
      view.focus();
      view.dispatch({ selection: { anchor: marked.indexOf("|") } });
    },
    /** カーソルを「|」で示した文。 */
    readMarked: () => {
      const { head } = view.state.selection.main;
      return `${view.state.sliceDoc(0, head)}|${view.state.sliceDoc(head)}`;
    },
    readSaved: () => current.text,
    replaceOutside: (next: string) => {
      draw({ ...current, text: next });
    },
  };
}

export function find(container: HTMLElement, selector: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`${selector} がありません。`);
  return element;
}
