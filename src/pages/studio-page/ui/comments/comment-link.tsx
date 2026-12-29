import { use, type ComponentPropsWithoutRef } from "react";
import { toImageName } from "#shared/image-paths.ts";
import { SyncedFileNameSchema } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { findLinkedFile } from "../../model/comments/linked-files";
import { isExternalLink, toLinkedFileName, toLinkedFilePath } from "../../../../shared/ui/controls";
import { AttachedFile } from "./attached-file";
import { CommentFilesContext } from "./comment-files-context";

/** 外のリンクは新しいタブで、フォルダの中のファイルは画面の中で開く。添えたファイルは、中身を重ねて見せる。 */
export function CommentLink({ children, href = "", ...props }: ComponentPropsWithoutRef<"a">) {
  const attached = toImageName(href);
  if (attached !== undefined) return <AttachedFile name={attached}>{children}</AttachedFile>;
  if (!isExternalLink(href)) return <FileLink href={href}>{children}</FileLink>;
  return (
    <a {...props} href={href} rel="noreferrer" target="_blank">
      {children}
    </a>
  );
}

/** フォルダの中のファイルへのリンク。ファイルがなければ、そう分かる文字にする。 */
function FileLink({ children, href = "" }: ComponentPropsWithoutRef<"a">) {
  const { files, openFile } = use(CommentFilesContext);
  const name = toLinkedFileName(href);
  const file = findLinkedFile(files, name);
  if (file !== undefined) {
    return (
      <a
        href={href}
        title={file.name}
        onClick={(event) => {
          // フォルダの中のファイルは、このサーバーからは直接開けない。
          event.preventDefault();
          openFile(file.name);
        }}
      >
        {children}
      </a>
    );
  }
  // ソースコードなど、この画面で開かないものへのリンクは、文字のまま見せる。
  if (!SyncedFileNameSchema.safeParse(toLinkedFilePath(href)).success)
    return <span>{children}</span>;
  return (
    <span className="comment-missing-file" title={name}>
      {children}
      {t("（ファイルが見つかりません）")}
    </span>
  );
}
