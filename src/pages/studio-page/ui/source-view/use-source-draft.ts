import { useState } from "react";
import type { SourceWriteResult } from "../../model/file-sync/file-sync-entry";
import {
  readSourceDraft,
  storeSourceDraft,
  type SourceDraft,
} from "../../model/workspace/source-drafts";

type SourceDraftInput = {
  readonly id: string;
  readonly onWrite: (shown: string, next: string) => Promise<SourceWriteResult>;
  readonly source: string;
};

const noProblem = undefined;
const toUnixLines = (text: string) => text.replaceAll("\r\n", "\n");

/** 元のファイルの直し。直していなければ、いつも今のファイルの中身を見せる。 */
export function useSourceDraft({ id, onWrite, source }: SourceDraftInput) {
  const [draft, setDraft] = useState(() => readSourceDraft(id));
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<SourceWriteResult>();
  const change = (next?: SourceDraft) => {
    setDraft(next);
    storeSourceDraft(id, next);
  };
  const isChanged = draft !== undefined && draft.text !== source;
  const shownText = isChanged ? draft.text : source;

  return {
    discard: () => {
      change();
      setProblem(noProblem);
    },
    isChanged,
    isSaving,
    /** 直しているあいだに、ほかでファイルが変わった。 */
    isOutdated: isChanged && draft.base !== source,
    /** ほかの変更を捨てて、直したもので書けるようにする。 */
    keepDraft: () => {
      if (draft !== undefined) change({ base: source, text: draft.text });
    },
    problem,
    save: async () => {
      if (!isChanged || isSaving || draft.base !== source) return;
      setIsSaving(true);
      const result = await onWrite(draft.base, draft.text);
      setIsSaving(false);
      setProblem(result.kind === "written" ? undefined : result);
      if (result.kind !== "written") return;
      // 保存を待つあいだに書き足した分は、残す。
      setDraft((current) => {
        const rest = current?.text === draft.text ? undefined : current;
        const next = rest && { base: draft.text, text: rest.text };
        storeSourceDraft(id, next);
        return next;
      });
    },
    /** 欄に出す、改行を LF にそろえた中身。 */
    text: toUnixLines(shownText),
    write: (text: string) => {
      // 欄に入れた中身がそのまま届いたときは、直しとみなさない。
      if (text === toUnixLines(shownText)) return;
      setProblem(noProblem);
      // CRLF のファイルは、CRLF のまま書く。
      const next = source.includes("\r\n") ? text.replaceAll("\n", "\r\n") : text;
      change(next === source ? undefined : { base: isChanged ? draft.base : source, text: next });
    },
  };
}
