import { ActionIcon, FileButton } from "@mantine/core";
import { Paperclip } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "../../../../shared/lib/i18n";
import { acceptedTypes } from "../../model/comments/comment-images";

type AddImages = (files: readonly File[]) => void;

/** 貼り付けたファイルと、ドロップしたファイルを受け取る、コメントを書く欄。 */
export function ImageDropTarget({
  children,
  onAdd,
}: {
  readonly children: ReactNode;
  readonly onAdd: AddImages;
}) {
  return (
    <div
      className="comment-form"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDrop={(event) => {
        if (event.dataTransfer.files.length === 0) return;
        event.preventDefault();
        onAdd([...event.dataTransfer.files]);
      }}
      onPaste={(event) => {
        const { files, types } = event.clipboardData;
        // 表計算などからの貼り付けには、文と、その見た目の画像の両方が入っている。文のほうを使う。
        if (files.length === 0 || types.includes("text/plain")) return;
        event.preventDefault();
        onAdd([...files]);
      }}
    >
      {children}
    </div>
  );
}

/** 添える画像やファイルを選ぶボタン。 */
export function AttachImagesButton({
  disabled,
  onAdd,
}: {
  readonly disabled: boolean;
  readonly onAdd: AddImages;
}) {
  return (
    <FileButton multiple accept={acceptedTypes} onChange={onAdd}>
      {(props) => (
        <ActionIcon
          {...props}
          aria-label={t("ファイルを添付")}
          disabled={disabled}
          size={32}
          title={t("ファイルを添付")}
          color="gray"
          variant="subtle"
        >
          <Paperclip size={16} />
        </ActionIcon>
      )}
    </FileButton>
  );
}
