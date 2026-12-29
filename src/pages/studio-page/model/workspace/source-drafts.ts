import { z } from "zod";

const storagePrefix = "sagyoba.source-draft.";

const SourceDraftSchema = z.object({
  /** 直し始めたときの、ファイルの中身。今のファイルと違えば、ほかで変わっている。 */
  base: z.string(),
  text: z.string(),
});

export type SourceDraft = Readonly<z.infer<typeof SourceDraftSchema>>;

/** まだ保存していない、元のファイルの直し。別のファイルを見て戻っても、読み直しても残す。 */
export function readSourceDraft(id: string): SourceDraft | undefined {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(storagePrefix + id) ?? "");
    return SourceDraftSchema.safeParse(stored).data;
  } catch {
    return undefined;
  }
}

export function storeSourceDraft(id: string, draft: SourceDraft | undefined): void {
  try {
    if (draft === undefined) sessionStorage.removeItem(storagePrefix + id);
    else sessionStorage.setItem(storagePrefix + id, JSON.stringify(draft));
  } catch {
    // 大きすぎて残せなくても、開いているあいだは画面の状態で直せる。
  }
}
