import { t } from "../../../../shared/lib/i18n";
import { Button } from "@mantine/core";
import { Check, CircleCheck, Play, RotateCcw, Trash2 } from "lucide-react";
import type { CommentThread } from "#shared/comment-log.ts";
import { toUpdatedAtLabel } from "../../model/updated-at-label";
import type { Comments } from "../../model/comments/comments";
import { findSuggestedMessage } from "../../model/comments/suggested-message";
import { findInterruptedAi } from "../../model/comments/interrupted-ai";
import { AiActivityNote } from "../ai-activity-note";
import { CommentFormAt } from "./comment-form-at";
import { CommentMessages } from "./comment-messages";

export { DeletedComment } from "./deleted-comment";

/** 吹き出しの中の、会話と返信の欄。 */
export function CommentThreadView({
  comments,
  isFocusedWhenShown,
  thread,
}: {
  readonly comments: Comments;
  readonly isFocusedWhenShown: boolean;
  readonly thread: CommentThread;
}) {
  const { id, messages } = thread;
  return (
    <>
      <CommentMessages
        comments={comments}
        findFirstIndex={() => comments.findFirstToRead(thread)}
        messages={messages}
        // はじめのコメントは、下の「会話を削除」で会話ごと消す。
        threadIds={[id]}
      />
      <ThreadProgress comments={comments} thread={thread} />
      <CommentFormAt
        comments={comments}
        isFocusedWhenShown={isFocusedWhenShown}
        label={t("返信する")}
        place={{ kind: "reply", thread: id }}
        suggestion={findSuggestedMessage(thread)}
        onSend={(text) => {
          comments.reply(id, text);
        }}
      />
      <ThreadActions comments={comments} thread={thread} />
    </>
  );
}

function ThreadActions({
  comments,
  thread: { id, isResolved },
}: {
  readonly comments: Comments;
  readonly thread: CommentThread;
}) {
  return (
    <div className="comment-card-actions">
      <div className="comment-resolution" data-resolved={isResolved}>
        {isResolved && (
          <output className="comment-resolved">
            <CircleCheck aria-hidden="true" size={18} />
            {t("解決済み")}
          </output>
        )}
        <Button
          disabled={!comments.canSend}
          leftSection={isResolved ? <RotateCcw size={14} /> : <Check size={14} />}
          size="compact-sm"
          variant={isResolved ? "subtle" : "default"}
          onClick={() => {
            comments.setResolved(id, !isResolved);
          }}
        >
          {isResolved ? t("未解決に戻す") : t("解決済みにする")}
        </Button>
      </div>
      <Button
        color="red"
        disabled={!comments.canSend}
        leftSection={<Trash2 size={14} />}
        size="compact-sm"
        variant="subtle"
        onClick={() => {
          comments.setDeleted(id, true);
        }}
      >
        {t("会話を削除")}
      </Button>
    </div>
  );
}

/** 会話に応えている途中の AI か、途中で止まった作業の再開。 */
export function ThreadProgress({
  comments,
  thread,
}: {
  readonly comments: Comments;
  readonly thread: CommentThread;
}) {
  const interruptedAi = findInterruptedAi(comments.interrupted, thread);
  if (interruptedAi === undefined) return <ClaimNote ais={comments.ais} claim={thread.claim} />;
  return (
    <div className="comment-interrupted">
      <span>{t("{0} の作業が途中で止まりました", interruptedAi)}</span>
      <Button
        disabled={!comments.canSend}
        leftSection={<Play size={14} />}
        size="compact-sm"
        variant="default"
        onClick={() => {
          comments.resume(thread.id);
        }}
      >
        {t("作業を再開")}
      </Button>
    </div>
  );
}

/** 会話に応えている途中の AI と、今していること。止まっていても気づけるよう、最後に印を付けた時刻も出す。 */
function ClaimNote({
  ais,
  claim,
}: Pick<Comments, "ais"> & { readonly claim: CommentThread["claim"] }) {
  const activity = ais.find(({ name }) => name === claim?.name)?.activity;
  return (
    claim !== undefined && (
      <div className="comment-claim-note">
        <output className="comment-claim">
          {t("{0} が対応中です", claim.name)}
          {claim.at !== undefined && <time dateTime={claim.at}>{toUpdatedAtLabel(claim.at)}</time>}
        </output>
        {/* 次々に変わるので、読み上げが続かないよう output の外に出す。 */}
        {activity !== undefined && <AiActivityNote activity={activity} />}
      </div>
    )
  );
}
