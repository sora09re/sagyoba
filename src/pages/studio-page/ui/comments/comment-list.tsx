import type { CommentId } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { ActionIcon, Tooltip, UnstyledButton } from "@mantine/core";
import { Check, RotateCcw } from "lucide-react";
import { useRef } from "react";
import { isUnreadByAi, isWaitingForUser, type CommentThread } from "#shared/comment-log.ts";
import { useNow } from "../../model/comments/clock";
import { findWorkingAiNames } from "../../model/comments/working-ais";
import { WorkingMark } from "../file-list/file-marks";
import { toShortText } from "../../model/comments/comment-images";
import { CommentAuthorIcon, ReadMark } from "./comment-message";

type CommentListProps = {
  readonly canSend: boolean;
  readonly onOpen: (threadId: CommentId) => void;
  readonly onSetResolved: (threadId: CommentId, isResolved: boolean) => void;
  readonly threads: readonly CommentThread[];
  readonly toTitle: (thread: CommentThread) => string;
  readonly unreadableLines: readonly number[];
};

/** 開いている図の会話の一覧。解決済みのものは後ろにまとめる。 */
export function CommentList({
  canSend,
  onOpen,
  onSetResolved,
  threads,
  toTitle,
  unreadableLines,
}: CommentListProps) {
  const now = useNow();
  const listRef = useRef<HTMLDivElement>(null);
  const open = threads.filter((thread) => !thread.isResolved);
  const resolved = threads.filter((thread) => thread.isResolved);
  const toRows = (shown: readonly CommentThread[]) =>
    shown.toReversed().map((thread) => (
      <li key={thread.id} className="comment-list-row">
        <UnstyledButton
          className="comment-list-item"
          data-waiting={isWaitingForUser(thread)}
          onClick={() => {
            onOpen(thread.id);
          }}
        >
          <strong>
            {toTitle(thread)}
            <WorkingMark workingAis={findWorkingAiNames([thread], now)} />
          </strong>
          <span className="comment-list-text">
            <CommentAuthorIcon by={thread.messages.at(-1)?.by ?? "user"} />
            <span>{toShortText(thread.messages.at(-1)?.text)}</span>
            {isUnreadByAi(thread) && <ReadMark isRead={false} />}
          </span>
        </UnstyledButton>
        <ResolveButton
          disabled={!canSend}
          isResolved={thread.isResolved}
          title={toTitle(thread)}
          onClick={() => {
            // 押した行は別のまとまりへ移って消えるので、フォーカスを一覧に残す。
            listRef.current?.focus();
            onSetResolved(thread.id, !thread.isResolved);
          }}
        />
      </li>
    ));

  return (
    <div ref={listRef} className="comment-list" tabIndex={-1}>
      {threads.length === 0 && (
        <p className="comment-list-empty">{t("まだコメントはありません。")}</p>
      )}
      <ul>{toRows(open)}</ul>
      {resolved.length > 0 && (
        <details>
          <summary>{t("解決済み（{0}件）", resolved.length)}</summary>
          <ul>{toRows(resolved)}</ul>
        </details>
      )}
      {unreadableLines.length > 0 && (
        <p className="comment-list-problem">
          {t(
            "コメントのファイルの {0} 行目は、形式が正しくないため読めません。",
            unreadableLines.join(t("、")),
          )}
        </p>
      )}
    </div>
  );
}

/** 会話を開かずに、解決済みにしたり、未解決に戻したりするボタン。 */
function ResolveButton({
  disabled,
  isResolved,
  onClick,
  title,
}: {
  readonly disabled: boolean;
  readonly isResolved: boolean;
  readonly onClick: () => void;
  readonly title: string;
}) {
  return (
    <Tooltip label={isResolved ? t("未解決に戻す") : t("解決済みにする")}>
      <ActionIcon
        aria-label={
          isResolved
            ? t("{0}のコメントを未解決に戻す", title)
            : t("{0}のコメントを解決済みにする", title)
        }
        className="comment-list-resolve"
        disabled={disabled}
        size="md"
        variant={isResolved ? "subtle" : "default"}
        onClick={onClick}
      >
        {isResolved ? <RotateCcw size={14} /> : <Check size={16} />}
      </ActionIcon>
    </Tooltip>
  );
}
