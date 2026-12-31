import { Button } from "@mantine/core";
import { Check, ListPlus } from "lucide-react";
import { use, useState, type ComponentProps } from "react";
import type { CommentMessage } from "#shared/comment-log.ts";
import { t } from "../../../../shared/lib/i18n";
import { CopyButton } from "../../../../shared/ui/copy-button";
import { toAuthorName } from "./author-name";
import { CommentReactions } from "./comment-reactions";
import { KeepInScrapContext } from "./start-comment-context";

/** 発言の下に並べる、コピーとリアクション。 */
export function CommentMessageActions(props: ComponentProps<typeof CommentReactions>) {
  return (
    <div className="comment-message-actions">
      <CopyButton label={t("メッセージをコピー")} text={props.message.text} />
      <CommentReactions {...props} />
      {props.message.by === "ai" && <KeepInScrapButton message={props.message} />}
    </div>
  );
}

/** AI の返事を、スクラップの投稿として残すボタン。自分で書いた投稿と見分けられるよう、AI の名前を付ける。 */
function KeepInScrapButton({ message }: { readonly message: CommentMessage }) {
  const keep = use(KeepInScrapContext);
  const [isKept, setIsKept] = useState(false);
  return (
    keep !== undefined && (
      <Button
        disabled={isKept}
        leftSection={isKept ? <Check size={14} /> : <ListPlus size={14} />}
        size="compact-xs"
        variant="default"
        onClick={() => {
          keep(`**${toAuthorName(message)}**\n\n${message.text}`);
          setIsKept(true);
        }}
      >
        {isKept ? t("投稿に残しました") : t("投稿に残す")}
      </Button>
    )
  );
}
