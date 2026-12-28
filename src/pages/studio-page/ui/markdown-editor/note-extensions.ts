import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import type { Extension } from "@codemirror/state";
import { drawSelection, EditorView, keymap } from "@codemirror/view";
import { isTouchScreen } from "../../../../shared/ui/layout";
import { commentedText } from "../quotes/note-marks";
import { liveMarkdown } from "./live-markdown";
import { keepCaretAfterMark, noteKeymap } from "./note-commands";
import { pasteImages, type SaveNoteImages } from "./note-images";
import type { RenderedBlocks } from "../../../../shared/ui/markdown-preview";

type NoteActions = {
  readonly onOpenLink: (href: string) => void;
  readonly onSaveImages: SaveNoteImages;
};

/** ノートの書き方。書いたその場で、読む形になる。 */
export function toNoteExtensions(
  blocks: RenderedBlocks,
  { onOpenLink, onSaveImages }: NoteActions,
): Extension {
  return [
    pasteImages(onSaveImages),
    EditorView.contentAttributes.of({ "aria-label": "Markdown" }),
    EditorView.lineWrapping,
    drawSelection(),
    EditorView.scrollMargins.of(readCoveredHeight),
    history(),
    keymap.of([...noteKeymap, ...defaultKeymap, ...historyKeymap]),
    markdown({ addKeymap: false, base: markdownLanguage, pasteURLAsLink: true }),
    liveMarkdown(blocks),
    commentedText,
    keepCaretAfterMark,
    openLinks(onOpenLink),
    startAtTappedText,
  ];
}

/**
 * 指で書き始めるとき、押した所にカーソルを置く。
 * フォーカスが移ると前のカーソルの行を描き直すので、ブラウザに任せると、押した所が忘れられる。
 */
const startAtTappedText = EditorView.domEventHandlers({
  mousedown: ({ clientX, clientY, target }, view) => {
    const isText =
      target instanceof Element && target.closest("button, input, a, .note-rendered") === null;
    if (view.hasFocus || !isText || !isTouchScreen()) return false;
    const anchor = view.posAtCoords({ x: clientX, y: clientY });
    if (anchor !== null) view.dispatch({ selection: { anchor } });
    return false;
  },
});

/** キーボードの上に付く、変換の候補などの帯の高さ。ブラウザからは分からないので、大きめに見ておく。 */
const keyboardBarHeight = 56;

/** 上のボタンと、下のキーボードに隠れている高さ。書いている行を、そのあいだに出す。 */
function readCoveredHeight({ dom, scrollDOM }: EditorView) {
  const toolbar = dom.closest(".canvas-pane")?.querySelector(".note-toolbar");
  const viewport = window.visualViewport;
  if (toolbar?.checkVisibility() !== true || viewport === null) return {};
  const shown = scrollDOM.getBoundingClientRect();
  const keyboardTop = viewport.offsetTop + viewport.height - keyboardBarHeight;
  return {
    bottom: Math.max(0, shown.bottom - keyboardTop),
    top: Math.max(0, toolbar.getBoundingClientRect().bottom - shown.top),
  };
}

/** リンクは、押すと開く。文を直すときは、となりを押すか、矢印キーで中に入る。 */
function openLinks(onOpenLink: (href: string) => void): Extension {
  return EditorView.domEventHandlers({
    click: (event) => {
      const href = findHref(event);
      if (href === undefined) return false;
      event.preventDefault();
      onOpenLink(href);
      return true;
    },
    mousedown: (event) => {
      if (event.button !== 0 || findHref(event) === undefined) return false;
      event.preventDefault();
      return true;
    },
  });
}

function findHref({ target }: MouseEvent): string | undefined {
  const link = target instanceof Element ? target.closest(".note-link") : undefined;
  return link?.getAttribute("href") ?? undefined;
}
