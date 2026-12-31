import { parseCommentLog } from "#shared/comment-log.ts";
import { forEachInOrder } from "#shared/in-order.ts";
import type { DelayedComment, DelayedCommentChange } from "#shared/delayed-comments.ts";
import type { CommentId } from "#shared/values.ts";
import type { Clock } from "../../../shared/clock.ts";
import { runInBackground } from "../../../shared/run-in-background.ts";
import type { RunInOrder } from "../../../shared/run-in-order.ts";
import { MillisecondsSchema, toWrittenAt } from "../../../shared/values.ts";
import type { Comments } from "../../comments/public.ts";
import type { Files } from "../../files/public.ts";
import { toDelivery } from "../domain/delivery.ts";
import type { DelayedCommentRepository } from "./ports.ts";

/** 時刻が来たかを確かめる間隔。 */
const checkInterval = MillisecondsSchema.parse(2000);

interface DelayedCommentsOptions {
  readonly clock: Clock;
  readonly comments: Pick<Comments, "appendByPerson" | "read">;
  readonly files: Pick<Files, "read">;
  readonly onError: (error: unknown) => void;
  readonly repository: DelayedCommentRepository;
  readonly runInOrder: RunInOrder;
}

/** 決めた時刻に、人のコメントとして書き足す。閉じていたあいだに過ぎたものは、次に開いたときに送る。 */
export const createDelayedComments = ({
  clock,
  comments,
  files,
  onError,
  repository,
  runInOrder,
}: DelayedCommentsOptions) => {
  const deliver = async (comment: DelayedComment): Promise<void> => {
    const { id, name } = comment;
    // 消したファイルにはコメントを付けられない。元に戻されたら送る。
    if ((await files.read(name)) === undefined) {
      return;
    }
    const { text } = await comments.read(name);
    const delivery = toDelivery(comment, parseCommentLog(text), toWrittenAt(clock.now()));
    if (delivery.kind === "sent") {
      await repository.remove(id);
    }
    if (delivery.kind === "send") {
      await repository.take(id, async () => {
        await comments.appendByPerson({ name, text: delivery.lines });
      });
    }
  };

  const deliverAll = async (isChosen: (comment: DelayedComment) => boolean): Promise<void> => {
    await runInOrder(async () => {
      const waiting = await repository.list();
      await forEachInOrder(
        waiting.filter((one) => isChosen(one)),
        async (comment) => {
          try {
            // 同じ会話に書くことがあるので、時刻の順に送る。
            await deliver(comment);
          } catch (error) {
            // 1件送れなくても、残りは送る。
            onError(error);
          }
        },
      );
    });
  };

  const check = async (): Promise<void> => {
    const now = clock.now();
    await deliverAll(({ sendAt }) => Date.parse(sendAt) <= now);
  };

  const sendNow = async (id: CommentId): Promise<void> => {
    await deliverAll((comment) => comment.id === id);
  };

  return {
    change: async (change: DelayedCommentChange): Promise<void> => {
      if (change.action === "add") {
        await repository.add(change.comment);
        return;
      }
      await (change.action === "send" ? sendNow(change.id) : repository.remove(change.id));
    },
    list: repository.list,
    /** 時刻を確かめ始める。返した関数で止める。 */
    start: (): (() => void) => {
      runInBackground(async () => {
        await repository.recover();
        await check();
      }, onError);
      return clock.repeat(checkInterval, () => {
        runInBackground(check, onError);
      });
    },
  };
};

export type DelayedComments = ReturnType<typeof createDelayedComments>;
