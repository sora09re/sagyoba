import { t } from "../../../../shared/lib/i18n";
import { Button } from "@mantine/core";
import { ListChecks, MessageSquarePlus, MessagesSquare } from "lucide-react";
import type { CommentThread } from "#shared/comment-log.ts";
import { useNow } from "../../model/comments/clock";
import { findWorkingAiNames } from "../../model/comments/working-ais";
import { FileReferencesButton } from "./file-references-button";
import type { CommentControls } from "./use-comment-view";

type CommentToolsProps = {
  readonly controls: CommentControls;
  /** ためている、レビューの下書きの数。 */
  readonly draftCount: number;
  readonly threads: readonly CommentThread[];
};

/** コメントを付けるボタンと、一覧を開くボタン。 */
export function CommentTools({ controls, draftCount, threads }: CommentToolsProps) {
  const { canStartAnywhere, close, openReview, start, view } = controls;

  if (view.kind === "picking") {
    return (
      <div className="comment-tools">
        <output className="comment-picking">{t("コメントを付ける場所を選んでください")}</output>
        <Button size="compact-sm" variant="default" onClick={close}>
          {t("やめる")}
        </Button>
      </div>
    );
  }
  return (
    <div className="comment-tools">
      {draftCount > 0 && (
        <Button
          aria-expanded={view.kind === "review"}
          className="review-open-button"
          leftSection={<ListChecks size={14} />}
          size="compact-sm"
          title={t("下書きを見直して、まとめて頼む")}
          variant="default"
          onClick={view.kind === "review" ? close : openReview}
        >
          {t("レビュー中 {0}件", draftCount)}
        </Button>
      )}
      {canStartAnywhere && <StartButton onStart={start} />}
      {threads.length > 0 && <ListButton controls={controls} threads={threads} />}
      <FileReferencesButton />
    </div>
  );
}

function StartButton({ onStart }: { readonly onStart: () => void }) {
  return (
    <Button
      aria-keyshortcuts="C"
      aria-label={t("コメント")}
      className="comment-start-button"
      leftSection={<MessageSquarePlus size={14} />}
      size="compact-sm"
      title={t("コメントを付ける（C）")}
      variant="default"
      onClick={onStart}
    >
      {t("コメント")}
    </Button>
  );
}

function ListButton({ controls, threads }: Pick<CommentToolsProps, "controls" | "threads">) {
  const { close, openList, view } = controls;
  const openCount = threads.filter((thread) => !thread.isResolved).length;
  const workingAis = findWorkingAiNames(threads, useNow());
  const listLabel = t("コメントの一覧（未解決 {0}件）", openCount);
  return (
    <Button
      aria-expanded={view.kind === "list"}
      aria-label={
        workingAis === undefined
          ? listLabel
          : `${listLabel}${t("、")}${t("{0} が対応中です", workingAis.join(t("、")))}`
      }
      className="comment-list-button"
      leftSection={<MessagesSquare size={14} />}
      size="compact-sm"
      variant="default"
      onClick={view.kind === "list" ? close : openList}
    >
      {openCount}
      {workingAis !== undefined && <span className="comment-pin-working" />}
    </Button>
  );
}
