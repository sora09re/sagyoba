import { useDeferredValue, type ComponentProps } from "react";
import { toSearchWords } from "../../model/file-search/comparable-text";
import { StudioFileList } from "./studio-file-list";
import { FoundFileList } from "./found-file-list";

type SearchableFileListProps = Omit<ComponentProps<typeof FoundFileList>, "words"> & {
  readonly query: string;
};

/** 検索の欄が空ならいつもの一覧、文字があれば見つかったファイルを出す。 */
export function SearchableFileList({
  onOpenThread,
  query,
  receivedFiles,
  ...list
}: SearchableFileListProps) {
  // 探すのに時間がかかっても、文字の入力を待たせない。
  const words = toSearchWords(useDeferredValue(query));
  return words.length === 0 ? (
    <StudioFileList {...list} />
  ) : (
    <FoundFileList
      {...list}
      receivedFiles={receivedFiles}
      words={words}
      onOpenThread={onOpenThread}
    />
  );
}
