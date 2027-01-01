import { ActionIcon, Button, Menu } from "@mantine/core";
import { Check, CircleCheck, Ellipsis, RotateCcw, Trash2 } from "lucide-react";
import type { CommentThread } from "#shared/comment-log.ts";
import { t } from "../../../../shared/lib/i18n";
import type { Comments } from "../../model/comments/comments";
import type { ResolutionFocus } from "./use-resolution-focus";

type ThreadActionsProps = {
  readonly comments: Comments;
  /** 押したボタンが別の所のボタンに替わるとき、フォーカスを引き継ぐ。 */
  readonly focus: ResolutionFocus;
  readonly thread: CommentThread;
};

/** 題名の横に置く、会話を片付けるボタン。文を送るボタンとは離す。 */
export function ThreadActions({
  comments,
  focus: { keepNext, takeOver },
  thread: { id, isResolved },
}: ThreadActionsProps) {
  return (
    <>
      {!isResolved && (
        <ActionIcon
          ref={takeOver}
          aria-label={t("解決済みにする")}
          color="gray"
          disabled={!comments.canSend}
          size={32}
          title={t("解決済みにする")}
          variant="subtle"
          onClick={() => {
            keepNext();
            comments.setResolved(id, true);
          }}
        >
          <Check size={16} />
        </ActionIcon>
      )}
      <Menu position="bottom-end" shadow="md">
        <Menu.Target>
          <ActionIcon
            aria-label={t("会話の操作")}
            color="gray"
            size={32}
            title={t("会話の操作")}
            variant="subtle"
          >
            <Ellipsis size={16} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            color="red"
            disabled={!comments.canSend}
            leftSection={<Trash2 size={14} />}
            onClick={() => {
              comments.setDeleted(id, true);
            }}
          >
            {t("会話を削除")}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </>
  );
}

/** 解決した会話だと分かるよう、題名の下に出す帯。 */
export function ResolvedBanner({
  comments,
  focus: { keepNext, takeOver },
  thread: { id, isResolved },
}: ThreadActionsProps) {
  return (
    isResolved && (
      <div className="comment-resolution">
        <output className="comment-resolved">
          <CircleCheck aria-hidden="true" size={16} />
          {t("解決済み")}
        </output>
        <Button
          ref={takeOver}
          disabled={!comments.canSend}
          h={32}
          leftSection={<RotateCcw size={14} />}
          size="compact-sm"
          variant="subtle"
          onClick={() => {
            keepNext();
            comments.setResolved(id, false);
          }}
        >
          {t("未解決に戻す")}
        </Button>
      </div>
    )
  );
}
