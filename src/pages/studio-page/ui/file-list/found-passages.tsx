import { Text, UnstyledButton } from "@mantine/core";
import type { CommentId, SyncedFileName } from "#shared/values.ts";
import { t } from "@/shared/lib/i18n";
import type { Passage } from "../../model/file-search/passages";
import type { FoundFile } from "../../model/file-search/search-files";
import { toSnippet } from "../../model/file-search/snippet";
import { toFileName } from "../../model/file-sync/file-identity";
import { toPlaceLabel } from "../comments/place-label";

export type FoundPassageActions = {
  readonly onOpenThread: (place: {
    readonly fileName: SyncedFileName;
    readonly threadId: CommentId;
  }) => void;
  readonly onSelectFile: (id: string) => void;
};

type FoundPassagesProps = FoundPassageActions & {
  readonly found: FoundFile;
  readonly words: readonly string[];
};

/** ファイルの行の下に出す、探した言葉のある所。押すと、そのファイルか会話を開く。 */
export function FoundPassages({
  found: { file, hiddenCount, passages },
  onOpenThread,
  onSelectFile,
  words,
}: FoundPassagesProps) {
  const fileName = toFileName(file.id);
  const open = (passage: Passage) => {
    if (passage.kind === "comment" && fileName !== undefined)
      onOpenThread({ fileName, threadId: passage.threadId });
    else onSelectFile(file.id);
  };
  return (
    passages.length > 0 && (
      <ul className="found-passages" aria-label={t("「{0}」の検索結果", file.title)}>
        {passages.map((passage, index) => (
          // 同じコメントの別の行もあるので、順番で見分ける。
          // oxlint-disable-next-line react/no-array-index-key
          <li key={index}>
            <UnstyledButton
              className="found-passage"
              onClick={() => {
                open(passage);
              }}
            >
              <small>{toPlaceLabel(passage)}</small>
              <span className="found-passage-text">
                {toSnippet(passage, words).map(({ isMatch, start, text }) =>
                  isMatch ? <mark key={start}>{text}</mark> : text,
                )}
              </span>
            </UnstyledButton>
          </li>
        ))}
        {hiddenCount > 0 && (
          <Text c="dimmed" className="found-passages-more" component="li" size="xs">
            {t("ほか{0}件", hiddenCount)}
          </Text>
        )}
      </ul>
    )
  );
}
