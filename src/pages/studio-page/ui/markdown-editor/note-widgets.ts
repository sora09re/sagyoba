import type { EditorView } from "@codemirror/view";
import { editCell } from "./edited-cell";
import { readListLine } from "./list-line";
import { rememberBlockHeight, reserveBlockHeight } from "./note-block-height";
import { rememberImageSize, reserveImageSize } from "./note-image-size";
import { NoteWidget } from "./note-widget";
import { findPressedCell } from "./pressed-cell";
import type { CellDraft, RenderedBlocks } from "../../../../shared/ui/markdown-preview";

/** 箇条書きの点と、番号。 */
export function createListMark(label: string) {
  return new NoteWidget({
    key: label,
    kind: "mark",
    toDom: () => {
      const mark = document.createElement("span");
      mark.className = "note-list-mark";
      mark.textContent = label;
      return mark;
    },
  });
}

/** ToDo の四角。押すと、ファイルの [ ] と [x] を入れ替える。 */
export function createCheckbox(isDone: boolean, label: string) {
  return new NoteWidget({
    key: `${isDone} ${label}`,
    kind: "todo",
    toDom: (view) => {
      const box = document.createElement("span");
      box.className = "note-list-mark";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.addEventListener("change", () => {
        toggleTodoAt(view, view.posAtDOM(box));
      });
      box.append(input);
      return box;
    },
    // 四角にフォーカスしたまま切り替えられるよう、作り直さない。
    update: (box) => {
      const input = box.querySelector("input");
      if (input === null) return;
      input.checked = isDone;
      input.setAttribute("aria-label", label === "" ? "ToDo" : label);
    },
  });
}

/** position の行の ToDo を切り替える。ToDo でなければ false。 */
export function toggleTodoAt(view: EditorView, position: number): boolean {
  const line = view.state.doc.lineAt(position);
  const check = readListLine(line.text)?.check;
  if (check === undefined) return false;
  const from = line.from + check.offset;
  view.dispatch({
    changes: { from, insert: check.isDone ? " " : "x", to: from + 1 },
    userEvent: "input.toggle",
  });
  return true;
}

/** 画像を出す。押すと、カーソルが移って、元の文が出る。 */
export function createImage(blocks: RenderedBlocks, source: string, alt: string) {
  return new NoteWidget({
    key: JSON.stringify([source, alt]),
    kind: "image",
    onRemove: (dom) => {
      removeRendered(blocks, dom);
    },
    toDom: (view) => {
      const dom = document.createElement("span");
      dom.className = "note-image";
      rememberImageSize(dom);
      measureWhenResized(view, dom);
      return dom;
    },
    update: (dom) => {
      reserveImageSize(dom, source);
      blocks.show(dom, source, "image", { alt });
    },
  });
}

const resizeObservers = new WeakMap<HTMLElement, ResizeObserver>();

/** 図を、読む形で出す。押すと、元の文を書き換えられる。 */
export function createRendered(blocks: RenderedBlocks, text: string) {
  return new NoteWidget({
    key: text,
    kind: "rendered",
    onRemove: (dom) => {
      removeRendered(blocks, dom);
    },
    toDom: (view) => {
      const dom = createRenderedDom(view);
      dom.addEventListener("click", (event) => {
        if (event.target instanceof Element && event.target.closest("a") !== null) return;
        view.dispatch({ scrollIntoView: true, selection: { anchor: view.posAtDOM(dom) } });
        view.focus();
      });
      return dom;
    },
    // 書いているあいだも前の図を残せるよう、作り直さない。
    update: (dom) => {
      reserveBlockHeight(dom, text);
      blocks.show(dom, text, "preview");
    },
  });
}

/** 表を、読む形で出す。押したセルを、その場で書き換えられる。 */
export function createTable(blocks: RenderedBlocks, text: string, cell: CellDraft | undefined) {
  return new NoteWidget({
    key: JSON.stringify([text, cell]),
    kind: "table",
    onRemove: (dom) => {
      removeRendered(blocks, dom);
    },
    toDom: (view) => {
      const dom = createRenderedDom(view);
      dom.addEventListener("click", (event) => {
        const place = findPressedCell(event);
        if (place !== undefined) editCell(view, view.posAtDOM(dom), place);
      });
      return dom;
    },
    // 書く欄にフォーカスしたまま書けるよう、作り直さない。
    update: (dom) => {
      reserveBlockHeight(dom, text);
      blocks.show(dom, text, "table", { cell });
    },
  });
}

function createRenderedDom(view: EditorView): HTMLElement {
  const dom = document.createElement("div");
  dom.className = "note-rendered";
  measureWhenResized(view, dom);
  return dom;
}

/** 図と画像は後から描かれ、表は書くと伸びて、高さが変わるので、行の位置を測り直す。 */
function measureWhenResized(view: EditorView, dom: HTMLElement) {
  const observer = new ResizeObserver(() => {
    rememberBlockHeight(dom);
    view.requestMeasure();
  });
  observer.observe(dom);
  resizeObservers.set(dom, observer);
}

function removeRendered(blocks: RenderedBlocks, dom: HTMLElement) {
  resizeObservers.get(dom)?.disconnect();
  blocks.remove(dom);
}

/** コードをコピーするボタンの置き場所。 */
export function createCopyButton(blocks: RenderedBlocks, code: string) {
  return new NoteWidget({
    key: code,
    kind: "copy",
    onRemove: blocks.remove,
    toDom: () => {
      const dom = document.createElement("span");
      dom.className = "note-copy-code";
      // 書いている途中で押しても、カーソルを動かさない。
      dom.addEventListener("mousedown", (event) => {
        event.preventDefault();
      });
      return dom;
    },
    update: (dom) => {
      blocks.show(dom, code, "copy");
    },
  });
}
