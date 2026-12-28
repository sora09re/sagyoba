import { useEffect } from "react";
import type { SyncedFileName } from "#shared/values.ts";
import type { AnswerStore } from "./answer-store";
import { readAnswers, restoreAnswers } from "./html-answers";

export type HtmlAnswers = {
  /** 同期のサーバーにつながるまでは undefined。残しておいた内容も、つながったときに届く。 */
  readonly fileName: SyncedFileName | undefined;
  readonly store: AnswerStore;
};

/** HTML の中で選んだものや書いたものを残し、開き直したときに戻す。 */
export function useHtmlAnswers(page: Document | undefined, { fileName, store }: HtmlAnswers): void {
  useEffect(() => {
    if (page === undefined || fileName === undefined) return () => {};
    restoreAnswers(page, store.read(fileName));
    const save = ({ target }: Event) => {
      store.write({ answers: readAnswers(page, target), name: fileName });
    };
    const saveAll = () => {
      // 知らせが届いた時点では、まだ元に戻っていない。
      setTimeout(() => {
        store.write({ answers: readAnswers(page), name: fileName });
      });
    };
    page.addEventListener("input", save);
    page.addEventListener("reset", saveAll);
    return () => {
      page.removeEventListener("input", save);
      page.removeEventListener("reset", saveAll);
    };
  }, [fileName, page, store]);
}
