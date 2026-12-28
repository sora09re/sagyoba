import type { CommentImage, ImageSaveResult, LoadedImage } from "#shared/comment-images.ts";
import type { ImageContent, ImageName } from "#shared/values.ts";
import { createKeptLoader } from "./kept-loader";

type ImageRequests = {
  /** 送れたかどうかを返す。 */
  readonly sendRead: (name: ImageName) => boolean;
  readonly sendSave: (image: CommentImage) => boolean;
};

/** コメントに添えた画像を、サーバーに保存し、サーバーから読む。同じ名前の画像は変わらないので、1回だけ読む。 */
export function createImageExchange({ sendRead, sendSave }: ImageRequests) {
  const { load, receive, reconnect } = createKeptLoader<ImageName, ImageContent>(sendRead);
  const savings = new Map<ImageName, (isSaved: boolean) => void>();
  const finishSaving = ({ isSaved, name }: ImageSaveResult) => {
    savings.get(name)?.(isSaved);
    savings.delete(name);
  };

  return {
    /** 切れた。保存できたか分からないので、できなかったことにする。読むものは、つながったら頼み直す。 */
    disconnect: () => {
      for (const name of savings.keys()) finishSaving({ isSaved: false, name });
    },
    finishSaving,
    /** 画像がなければ undefined。つながっていなければ、つながるまで待つ。 */
    load,
    receive: ({ content, name }: LoadedImage) => {
      receive(name, content);
    },
    reconnect,
    /** 保存できたかどうかを返す。 */
    save: (image: CommentImage): Promise<boolean> =>
      new Promise((resolve) => {
        savings.set(image.name, resolve);
        if (!sendSave(image)) finishSaving({ isSaved: false, name: image.name });
      }),
  };
}
