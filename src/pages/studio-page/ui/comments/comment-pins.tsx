import type { AiName, CommentId } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { Tooltip } from "@mantine/core";
import { isWaitingForUser } from "#shared/comment-log.ts";
import { toShortText } from "../../model/comments/comment-images";
import { toTargetTitle } from "../../model/comments/comment-targets";
import { useNow } from "../../model/comments/clock";
import { findWorkingAi } from "../../model/comments/working-ais";
import type { DiagramElements } from "../../model/workspace/diagram-elements";
import { CommentAuthorIcon } from "./comment-message";
import type { Pin } from "./to-pins";

type CommentPinsProps = {
  readonly elements: DiagramElements;
  /** カードの中に置くか。図の上に重ねるときは、毎フレーム要素の位置に合わせる。 */
  readonly isInCard?: boolean;
  readonly onOpen: (threadId: CommentId) => void;
  readonly openId: string | undefined;
  readonly pins: readonly Pin[];
};

/** 付けた要素の印。 */
export function CommentPins({
  elements,
  isInCard = false,
  onOpen,
  openId,
  pins,
}: CommentPinsProps) {
  const now = useNow();
  return pins.map((pin) => (
    <CommentPin
      key={pin.thread.id}
      anchorId={isInCard ? undefined : pin.anchorId}
      isOpen={pin.thread.id === openId}
      pin={pin}
      title={toTargetTitle(elements, pin.thread.on)}
      workingAi={findWorkingAi(pin.thread, now)}
      onOpen={() => {
        onOpen(pin.thread.id);
      }}
    />
  ));
}

/** AI の返事が待っているものは色を変え、AI が対応しているものはオレンジの点を付ける。 */
function CommentPin({
  anchorId,
  isOpen,
  onOpen,
  pin: { stack, thread },
  title,
  workingAi,
}: {
  /** 位置を合わせる要素。カードの中に置くときは undefined。 */
  readonly anchorId: string | undefined;
  readonly isOpen: boolean;
  readonly onOpen: () => void;
  readonly pin: Pin;
  readonly title: string;
  readonly workingAi: AiName | undefined;
}) {
  const isWaiting = isWaitingForUser(thread);
  const last = thread.messages.at(-1);
  const label = t(
    "{0}のコメント（{1}件{2}）",
    title,
    thread.messages.length,
    isWaiting ? t("、AI から") : "",
  );
  return (
    <Tooltip
      multiline
      label={<span className="comment-pin-preview">{toShortText(last?.text)}</span>}
      maw={280}
    >
      <button
        aria-expanded={isOpen}
        aria-label={
          workingAi === undefined ? label : `${label}${t("、")}${t("{0} が対応中です", workingAi)}`
        }
        className="comment-pin"
        data-anchor={anchorId}
        data-stack={stack}
        data-waiting={isWaiting}
        type="button"
        onClick={onOpen}
      >
        <CommentAuthorIcon by={last?.by ?? "user"} />
        {thread.messages.length > 1 && <span>{thread.messages.length}</span>}
        {workingAi !== undefined && <span className="comment-pin-working" />}
      </button>
    </Tooltip>
  );
}
