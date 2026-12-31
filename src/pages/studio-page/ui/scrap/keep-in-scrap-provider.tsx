import type { ReactNode } from "react";
import { toFileKind, type StudioFile } from "../../../../entities/flowchart";
import { addScrapPost, type ScrapEdit } from "../../../../entities/scrap";
import { KeepInScrapContext } from "../comments/start-comment-context";

/** スクラップを開いているあいだ、AI の返事を投稿に残せるようにする。 */
export function KeepInScrapProvider({
  children,
  file,
  onEdit,
}: {
  readonly children: ReactNode;
  readonly file: StudioFile;
  readonly onEdit: (edit: ScrapEdit) => Promise<void>;
}) {
  const keep = (text: string) => {
    void onEdit(addScrapPost(text, new Date()));
  };
  return (
    <KeepInScrapContext value={toFileKind(file) === "scrap" ? keep : undefined}>
      {children}
    </KeepInScrapContext>
  );
}
