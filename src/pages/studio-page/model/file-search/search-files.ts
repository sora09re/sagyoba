import type { SyncedFileName } from "#shared/values.ts";
import type { StudioFileSummary } from "../../../../entities/studio-file";
import { readCommentLog } from "../comments/read-comment-log";
import type { CommentLogs } from "../../../../shared/api";
import { toFileName } from "../file-sync/file-identity";
import type { ReceivedFiles } from "../file-sync/listed-files";
import { toComparable } from "../../../../shared/lib/storage";
import { readCommentPassages, readTextPassages, type Passage } from "./passages";

/** 1つのファイルにつき、一覧に出す行の数。 */
const maxShownPassages = 3;

export type FoundFile = {
  readonly file: StudioFileSummary;
  /** 出しきれなかった行の数。 */
  readonly hiddenCount: number;
  /** 言葉を含む行。多く含むものから並べる。 */
  readonly passages: readonly Passage[];
};

type SearchFilesInput = {
  readonly commentLogs: CommentLogs;
  readonly files: readonly StudioFileSummary[];
  readonly receivedFiles: ReceivedFiles;
  /** toSearchWords で分けた言葉。 */
  readonly words: readonly string[];
};

/** 名前、中身、コメントのどこかに、すべての言葉を含むファイル。名前に含むものを先に並べる。 */
export function searchFiles({
  commentLogs,
  files,
  receivedFiles,
  words,
}: SearchFilesInput): readonly FoundFile[] {
  const found = files.flatMap((file) => {
    const name = toFileName(file.id);
    const names = toComparable(`${file.title}\n${name ?? ""}`);
    const sources = readSources(name, { commentLogs, receivedFiles });
    const isFound = words.every((word) =>
      [names, ...sources.map(({ comparable }) => comparable)].some((text) => text.includes(word)),
    );
    if (!isFound) return [];
    const isNamed = words.every((word) => names.includes(word));
    return [{ file, isNamed, ...findPassages(sources, file.title, words) }];
  });
  return [...found.filter(({ isNamed }) => isNamed), ...found.filter(({ isNamed }) => !isNamed)];
}

type Source = ReturnType<typeof readTextPassages>;

function readSources(
  name: SyncedFileName | undefined,
  { commentLogs, receivedFiles }: Pick<SearchFilesInput, "commentLogs" | "receivedFiles">,
): readonly Source[] {
  if (name === undefined) return [];
  const text = readTextPassages(receivedFiles.get(name));
  const log = commentLogs.get(name);
  return log === undefined ? [text] : [text, readCommentPassages(readCommentLog(name, log))];
}

function findPassages(
  sources: readonly Source[],
  title: string,
  words: readonly string[],
): Pick<FoundFile, "hiddenCount" | "passages"> {
  const shownTitle = title.normalize("NFC");
  const matches = sources
    .filter(({ comparable }) => words.some((word) => comparable.includes(word)))
    .flatMap(({ lines }) => lines)
    .map((passage) => ({
      count: words.filter((word) => passage.comparable.includes(word)).length,
      passage,
    }))
    // 名前はすぐ上に出ているので、見出しは繰り返さない。
    .filter(({ count, passage }) => count > 0 && passage.readable !== shownTitle)
    .toSorted((left, right) => right.count - left.count);
  return {
    hiddenCount: Math.max(0, matches.length - maxShownPassages),
    passages: matches.slice(0, maxShownPassages).map(({ passage }) => passage),
  };
}
