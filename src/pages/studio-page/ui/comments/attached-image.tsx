import { Modal, UnstyledButton } from "@mantine/core";
import { Suspense, use, useState } from "react";
import type { ImageContent, ImageName } from "#shared/values.ts";
import { t } from "@/shared/lib/i18n";
import { toPictureUrl } from "../../model/comments/comment-images";
import { CommentImagesContext } from "./comment-images-context";

type AttachedImageProps = {
  readonly label: string;
  readonly name: ImageName;
};

/** コメントに添えた画像。読み終わっても会話がずれないよう、高さは決めておく。 */
export function AttachedImage({ label, name }: AttachedImageProps) {
  const { load } = use(CommentImagesContext);
  return (
    <Suspense fallback={<span className="comment-image" />}>
      <LoadedImage content={load(name)} label={label} name={name} />
    </Suspense>
  );
}

/** 押すと大きく見せる。 */
function LoadedImage({
  content,
  label,
  name,
}: AttachedImageProps & { readonly content: Promise<ImageContent | undefined> }) {
  const [isLarge, setIsLarge] = useState(false);
  const loaded = use(content);
  const title = label === "" ? t("画像") : label;
  if (loaded === undefined) {
    return (
      <span className="comment-missing-file" title={name}>
        {title}
        {t("（ファイルが見つかりません）")}
      </span>
    );
  }
  const url = toPictureUrl(name, loaded);
  return (
    <>
      <UnstyledButton
        aria-label={t("画像「{0}」を大きく見る", title)}
        className="comment-image"
        onClick={() => {
          setIsLarge(true);
        }}
      >
        <img alt="" src={url} />
      </UnstyledButton>
      <Modal
        centered
        closeButtonProps={{ "aria-label": t("閉じる") }}
        opened={isLarge}
        size="auto"
        title={title}
        onClose={() => {
          setIsLarge(false);
        }}
      >
        <img alt={title} className="comment-image-large" src={url} />
      </Modal>
    </>
  );
}
