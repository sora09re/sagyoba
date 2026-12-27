import { use, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { findLinkedFiles, toFileLink, type LinkedFile } from "../../model/comments/linked-files";
import { toMentionQuery } from "../../model/comments/mention-query";
import { CommentFilesContext } from "./comment-files-context";

const steps: ReadonlyMap<string, number> = new Map([
  ["ArrowDown", 1],
  ["ArrowUp", -1],
]);
const chooseKeys: ReadonlySet<string> = new Set(["Enter", "Tab"]);

type UseMentionListInput = {
  readonly aiNames: readonly string[];
  readonly onChange: (text: string) => void;
};

/** @ の一覧の1行。選ぶと、書きかけの「@Ha」が text に置き換わる。 */
export type MentionCandidate = {
  /** ファイルなら、そのファイル。AI なら undefined。 */
  readonly file: LinkedFile | undefined;
  readonly text: string;
};

/** 入力欄で @ を打つと出る、相手の AI とファイルの一覧。 */
export function useMentionList({ aiNames, onChange }: UseMentionListInput) {
  const { linkable: files } = use(CommentFilesContext);
  const [query, setQuery] = useState<string>();
  const [activeIndex, setActiveIndex] = useState(0);
  const candidates = toCandidates(aiNames, files, query);
  const close = () => {
    setQuery(undefined);
  };

  /** 書きかけの「@Ha」を、選んだ AI の名前か、ファイルへのリンクに置き換える。 */
  const choose = (input: HTMLTextAreaElement, text: string) => {
    const { selectionStart, value } = input;
    // 一覧を出した後にカーソルを動かしていることがあるので、今の場所で読み直す。
    const written = toMentionQuery(value.slice(0, selectionStart));
    if (written === undefined) {
      close();
      return;
    }
    const start = selectionStart - written.length - "@".length;
    const before = `${value.slice(0, start)}${text} `;
    flushSync(() => {
      onChange(before + value.slice(selectionStart));
      close();
    });
    input.setSelectionRange(before.length, before.length);
  };

  return {
    activeIndex,
    candidates,
    choose,
    close,
    /** 一覧を動かすキーなら true。 */
    handleKey: ({ currentTarget, key, shiftKey }: KeyboardEvent<HTMLTextAreaElement>): boolean => {
      if (candidates.length === 0 || shiftKey) return false;
      const step = steps.get(key);
      if (step !== undefined) {
        setActiveIndex((activeIndex + step + candidates.length) % candidates.length);
      } else if (key === "Escape") close();
      else if (chooseKeys.has(key)) {
        choose(currentTarget, (candidates[activeIndex] ?? candidates[0]).text);
      } else return false;
      return true;
    },
    read: ({ selectionStart, value }: HTMLTextAreaElement) => {
      setQuery(toMentionQuery(value.slice(0, selectionStart)));
      setActiveIndex(0);
    },
  };
}

function toCandidates(
  aiNames: readonly string[],
  files: readonly LinkedFile[],
  query: string | undefined,
): readonly MentionCandidate[] {
  if (query === undefined) return [];
  const start = query.toLocaleLowerCase();
  return [
    ...aiNames
      .filter((name) => name.toLocaleLowerCase().startsWith(start))
      .map((name) => ({ file: undefined, text: `@${name}` })),
    ...findLinkedFiles(files, query).map((file) => ({ file, text: toFileLink(file) })),
  ];
}
