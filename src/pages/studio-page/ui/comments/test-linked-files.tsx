import type { ReactNode } from "react";
import { SyncedFileNameSchema } from "#shared/values.ts";
import { CommentFilesContext } from "../../../../shared/ui/file-links";

const files = [
  { name: SyncedFileNameSchema.parse("order.mmd"), title: "注文の流れ" },
  { name: SyncedFileNameSchema.parse("guide.md"), title: "使い方" },
];

/** テストのために、リンクできるファイルを2つ渡す。 */
export function TestLinkedFiles({
  children,
  openFile,
}: {
  readonly children: ReactNode;
  readonly openFile: (name: string) => boolean;
}) {
  return (
    <CommentFilesContext value={{ files, linkable: files, openFile }}>
      {children}
    </CommentFilesContext>
  );
}
