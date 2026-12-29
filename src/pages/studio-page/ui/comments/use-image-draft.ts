import { use, useState } from "react";
import { maxImageMegabytes } from "#shared/values.ts";
import { t } from "@/shared/lib/i18n";
import {
  readDraftImage,
  toTextWithImages,
  type DraftImage,
} from "../../model/comments/comment-images";
import { CommentImagesContext } from "./comment-images-context";

/** コメントに添える画像やファイル。外したものが残らないよう、送るときに保存する。 */
export function useImageDraft() {
  const { save } = use(CommentImagesContext);
  const [images, setImages] = useState<readonly DraftImage[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<string>();

  const clearProblem = () => {
    setProblem(undefined);
  };

  return {
    add: async (files: readonly File[]) => {
      const read = await Promise.all(files.map((file) => readDraftImage(file)));
      const added = read.filter((image) => image !== undefined);
      setImages((current) => [...current, ...added]);
      setProblem(
        added.length === files.length
          ? undefined
          : t(
              "添付できるのは、1つ {0} MB までの画像（PNG、JPEG、GIF、WebP）、PDF、テキスト（txt、json、csv、md など）です。",
              maxImageMegabytes,
            ),
      );
    },
    clearProblem,
    images,
    isSaving,
    problem,
    remove: (name: string) => {
      setImages((current) => current.filter((image) => image.name !== name));
      clearProblem();
    },
    /** 画像を保存し、画像を足した文を返す。保存できなければ、画像を残して undefined を返す。 */
    saveWith: async (text: string): Promise<string | undefined> => {
      clearProblem();
      if (images.length === 0) return text;
      setIsSaving(true);
      const results = await Promise.all(images.map(({ content, name }) => save({ content, name })));
      setIsSaving(false);
      if (results.includes(false)) {
        setProblem(t("ファイルを保存できませんでした。もう一度送ってください。"));
        return undefined;
      }
      setImages([]);
      return toTextWithImages(text, images);
    },
  };
}
