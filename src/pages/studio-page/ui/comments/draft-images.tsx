import { ActionIcon } from "@mantine/core";
import { FileText, X } from "lucide-react";
import { isPicture } from "#shared/image-paths.ts";
import { t } from "../../../../shared/lib/i18n";
import type { DraftImage } from "../../../../shared/ui/file-links";

type DraftImagesProps = {
  readonly disabled: boolean;
  readonly images: readonly DraftImage[];
  readonly onRemove: (name: string) => void;
};

/** 送る前の画像やファイルの一覧。 */
export function DraftImages({ disabled, images, onRemove }: DraftImagesProps) {
  return (
    images.length > 0 && (
      <ul aria-label={t("添付するファイル")} className="comment-draft-images">
        {images.map(({ label, name, url }) => (
          <li key={name}>
            {isPicture(name) ? (
              <img alt={label} src={url} title={label} />
            ) : (
              <span className="comment-file" title={label}>
                <FileText aria-hidden size={16} />
                <span>{label}</span>
              </span>
            )}
            <ActionIcon
              aria-label={t("「{0}」を外す", label)}
              color="dark"
              disabled={disabled}
              radius="xl"
              size={20}
              variant="filled"
              onClick={() => {
                onRemove(name);
              }}
            >
              <X size={12} />
            </ActionIcon>
          </li>
        ))}
      </ul>
    )
  );
}
