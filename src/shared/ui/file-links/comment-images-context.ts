import { createContext } from "react";
import type { CommentImage } from "#shared/comment-images.ts";
import type { ImageContent, ImageName } from "#shared/values.ts";
import { loadImage, saveImage } from "../../api";

type CommentImages = {
  /** 画像がなければ undefined。 */
  readonly load: (name: ImageName) => Promise<ImageContent | undefined>;
  /** 保存できたかどうかを返す。 */
  readonly save: (image: CommentImage) => Promise<boolean>;
};

/** コメントに添えた画像の、読み方と保存の仕方。 */
export const CommentImagesContext = createContext<CommentImages>({
  load: loadImage,
  save: saveImage,
});
