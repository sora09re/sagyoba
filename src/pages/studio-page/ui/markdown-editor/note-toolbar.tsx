import { undo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { ActionIcon } from "@mantine/core";
import {
  Heading,
  KeyboardOff,
  Link,
  List,
  ListIndentDecrease,
  ListIndentIncrease,
  ListTodo,
  MessageSquarePlus,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { use, useEffect } from "react";
import { t } from "../../../../shared/lib/i18n";
import { StartCommentContext } from "../../../../shared/ui/comment-ports";
import { nest, unnest } from "./note-commands";
import { startFileLink } from "./note-file-links";
import { selectLineText, toggleLineMark } from "./note-line-marks";

type NoteTool = {
  readonly Icon: LucideIcon;
  readonly label: string;
  readonly run: (view: EditorView) => unknown;
};

const tools: readonly NoteTool[] = [
  {
    Icon: ListTodo,
    label: t("ToDo にする"),
    run: (view) => {
      toggleLineMark(view, "todo");
    },
  },
  {
    Icon: List,
    label: t("箇条書きにする"),
    run: (view) => {
      toggleLineMark(view, "list");
    },
  },
  {
    Icon: Heading,
    label: t("見出しにする"),
    run: (view) => {
      toggleLineMark(view, "heading");
    },
  },
  { Icon: ListIndentDecrease, label: t("段を上げる"), run: unnest },
  { Icon: ListIndentIncrease, label: t("段を下げる"), run: nest },
  { Icon: Link, label: t("ファイルへのリンクを入れる"), run: startFileLink },
  { Icon: Undo2, label: t("元に戻す"), run: undo },
];

const hideKeyboard: NoteTool = {
  Icon: KeyboardOff,
  label: t("キーボードを閉じる"),
  run: (view) => {
    view.contentDOM.blur();
  },
};

/** 文を選んでいなければ、書いている行に付ける。 */
function toCommentTool(start: () => void): NoteTool {
  return {
    Icon: MessageSquarePlus,
    label: t("コメントを付ける"),
    run: (view) => {
      if (view.state.selection.main.empty) selectLineText(view);
      start();
    },
  };
}

/**
 * スマホのキーボードでは打ちにくい記号と Tab の代わり。書いているあいだ、ノートの上の帯に出す。
 * キーボードの上に付く帯の高さはブラウザから分からず、下に置くと隠れるので、上に置く。
 * 指で使う画面でだけ見せる（note.css）。
 */
export function NoteToolbar({ readView }: { readonly readView: () => EditorView | undefined }) {
  const startComment = use(StartCommentContext);
  const commentTools = startComment === undefined ? [] : [toCommentTool(startComment)];

  useEffect(() => {
    // キーボードが出て狭くなったら、書いている行が見える所まで送る。
    const showCaret = () => {
      const view = readView();
      view?.dispatch({ effects: EditorView.scrollIntoView(view.state.selection.main.head) });
    };
    window.visualViewport?.addEventListener("resize", showCaret);
    return () => {
      window.visualViewport?.removeEventListener("resize", showCaret);
    };
  }, [readView]);

  return (
    <div aria-label={t("ノートの書式")} className="note-toolbar" role="toolbar">
      {[...tools, ...commentTools, hideKeyboard].map(({ Icon, label, run }) => (
        <ActionIcon
          key={label}
          aria-label={label}
          color="gray"
          size={44}
          variant="subtle"
          onClick={() => {
            const view = readView();
            if (view !== undefined) run(view);
          }}
          onMouseDown={(event) => {
            // フォーカスを移すと、キーボードが閉じてしまう。
            event.preventDefault();
          }}
        >
          <Icon size={20} />
        </ActionIcon>
      ))}
    </div>
  );
}
