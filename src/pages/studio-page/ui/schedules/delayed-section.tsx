import { Text } from "@mantine/core";
import type { DelayedComment, DelayedCommentChange } from "#shared/delayed-comments.ts";
import { t } from "../../../../shared/lib/i18n";
import type { LinkedFile } from "../../../../shared/ui/file-links";
import { DelayedComments } from "../comments/delayed-comments";

export type DelayedSectionProps = {
  readonly delayedComments: readonly DelayedComment[];
  readonly files: readonly LinkedFile[];
  readonly onChangeDelayedComment: (change: DelayedCommentChange) => void;
};

/** 全部のファイルの、後で送るコメント。 */
export function DelayedSection({
  delayedComments,
  files,
  onChangeDelayedComment,
}: DelayedSectionProps) {
  return (
    delayedComments.length > 0 && (
      <>
        <Text component="h3" fw={600} size="sm">
          {t("送信予定のコメント")}
        </Text>
        <DelayedComments
          comments={delayedComments}
          toTitle={({ name }) => files.find((file) => file.name === name)?.title ?? name}
          onChange={onChangeDelayedComment}
        />
      </>
    )
  );
}
