import { use, useState } from "react";
import { isPicture } from "#shared/image-paths.ts";
import { maxImageMegabytes } from "#shared/values.ts";
import { t } from "@/shared/lib/i18n";
import { readDraftImage, toTextWithImages } from "../../model/comments/comment-images";
import { CommentImagesContext } from "../comments/comment-images-context";

/** ノートに貼り付けた画像の保存。1つでも保存できなければ、どれも入れずに理由を出す。 */
export function useNoteImages() {
  const { save } = use(CommentImagesContext);
  const [problem, setProblem] = useState<string>();

  const saveImages = async (files: readonly File[]): Promise<string | undefined> => {
    setProblem(undefined);
    const read = await Promise.all(files.map((file) => readDraftImage(file)));
    const images = read
      .filter((image) => image !== undefined)
      .filter(({ name }) => isPicture(name));
    if (images.length < files.length) {
      setProblem(
        t(
          "ノートに貼れるのは、1つ {0} MB までの画像（PNG、JPEG、GIF、WebP）です。",
          maxImageMegabytes,
        ),
      );
      return undefined;
    }
    const results = await Promise.all(images.map(({ content, name }) => save({ content, name })));
    if (results.includes(false)) {
      setProblem(t("画像を保存できませんでした。もう一度貼り付けてください。"));
      return undefined;
    }
    return toTextWithImages("", images);
  };

  return {
    clearProblem: () => {
      setProblem(undefined);
    },
    problem,
    saveImages,
  };
}
