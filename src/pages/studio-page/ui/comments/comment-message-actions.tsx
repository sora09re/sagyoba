import type { ComponentProps } from "react";
import { t } from "../../../../shared/lib/i18n";
import { CopyButton } from "../../../../shared/ui/copy-button";
import { CommentReactions } from "./comment-reactions";

/** 発言の下に並べる、コピーとリアクション。 */
export function CommentMessageActions(props: ComponentProps<typeof CommentReactions>) {
  return (
    <div className="comment-message-actions">
      <CopyButton label={t("メッセージをコピー")} text={props.message.text} />
      <CommentReactions {...props} />
    </div>
  );
}
