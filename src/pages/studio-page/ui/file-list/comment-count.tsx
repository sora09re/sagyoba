import { VisuallyHidden } from "@mantine/core";
import { MessageSquare } from "lucide-react";
import { t } from "@/shared/lib/i18n";

/** 一覧の名前の下に出す、未解決のコメントの数と、AI からの新着の数。 */
export function CommentCount({
  open = 0,
  unread = 0,
}: {
  readonly open?: number;
  readonly unread?: number;
}) {
  return (
    open > 0 && (
      <span className="diagram-list-comments">
        <MessageSquare aria-hidden="true" size={12} />
        <VisuallyHidden>{t("未解決のコメント")}</VisuallyHidden>
        {open}
        {unread > 0 && <span className="diagram-list-unread">{t("AI から {0}件", unread)}</span>}
      </span>
    )
  );
}
