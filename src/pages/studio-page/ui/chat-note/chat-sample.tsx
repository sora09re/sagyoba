import { t } from "@/shared/lib/i18n";
import { CommentAuthorIcon } from "../comments/comment-message";
import "./chat-note.css";

/** 「新規作成」に出す、会話の見本。 */
export function ChatSample() {
  return (
    <div aria-hidden="true" className="chat-sample">
      <p data-by="user">
        <CommentAuthorIcon by="user" />
        {t("在庫がないときは、どうなる？")}
      </p>
      <p data-by="ai">
        <CommentAuthorIcon by="ai" />
        {t("取り寄せてから発送します。図にしましょうか？")}
      </p>
    </div>
  );
}
