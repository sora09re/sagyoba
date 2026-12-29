import { Suspense, use } from "react";
import { isPicture, toImageName } from "#shared/image-paths.ts";
import type { ImageContent, ImageName } from "#shared/values.ts";
import { t } from "@/shared/lib/i18n";
import { toPictureUrl } from "../../model/comments/comment-images";
import { CommentImagesContext } from "../comments/comment-images-context";

type NoteImageProps = {
  readonly alt?: string | undefined;
  readonly src?: string | undefined;
};

/** ノートの中の画像。貼り付けた画像はサーバーから読み、ほかの場所の画像はそのまま出す。 */
export function NoteImage({ alt = "", src }: NoteImageProps) {
  const { load } = use(CommentImagesContext);
  const name = toImageName(src);
  if (name === undefined || !isPicture(name)) return <img alt={alt} src={src} />;
  return (
    <Suspense>
      <SavedImage alt={alt} content={load(name)} name={name} />
    </Suspense>
  );
}

function SavedImage({
  alt,
  content,
  name,
}: {
  readonly alt: string;
  readonly content: Promise<ImageContent | undefined>;
  readonly name: ImageName;
}) {
  const loaded = use(content);
  if (loaded !== undefined) return <img alt={alt} src={toPictureUrl(name, loaded)} />;
  return (
    <span className="note-muted" title={name}>
      {alt === "" ? t("画像") : alt}
      {t("（ファイルが見つかりません）")}
    </span>
  );
}
