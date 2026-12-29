import { t } from "@/shared/lib/i18n";
import { NoteWidget } from "../markdown-editor/note-widget";

/**
 * コメントの付いた文の後ろに出す、会話を開く印。指で使う画面でだけ見せる（note.css）。
 * 文を押したら書く、印を押したら会話を開く、と分けるためのもの。
 */
export function createCommentButton(id: string) {
  return new NoteWidget({
    key: id,
    kind: "comment",
    toDom: (view) => {
      const button = document.createElement("button");
      button.className = "note-comment-button";
      button.dataset.commentId = id;
      button.type = "button";
      button.setAttribute("aria-label", t("この文のコメントを開く"));
      // 押してもノートにフォーカスを移さず、書いている途中ならキーボードを閉じる。会話が隠れないようにする。
      button.addEventListener("mousedown", (event) => {
        event.preventDefault();
      });
      button.addEventListener("click", () => {
        view.contentDOM.blur();
      });
      return button;
    },
  });
}
