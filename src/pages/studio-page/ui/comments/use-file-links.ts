import type { KeyboardEvent } from "react";
import { useMentionList } from "./use-mention-list";
import { isTypingKey } from "../../../../shared/lib/keyboard";

const noAis: readonly string[] = [];

/** ファイルの文を書く欄で、@ からほかのファイルへのリンクを入れる操作。 */
export function useFileLinks(onChange: (text: string) => void) {
  const links = useMentionList({ aiNames: noAis, onChange });
  return {
    ...links,
    /** 一覧を動かすキーなら、欄のほかの操作には渡さず true を返す。 */
    handleKey: (event: KeyboardEvent<HTMLTextAreaElement>): boolean => {
      if (isTypingKey(event.nativeEvent) || !links.handleKey(event)) return false;
      event.preventDefault();
      event.stopPropagation();
      return true;
    },
  };
}
