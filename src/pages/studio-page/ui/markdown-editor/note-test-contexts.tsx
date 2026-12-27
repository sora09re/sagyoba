import type { ComponentProps } from "react";
import type { CommentImage } from "#shared/comment-images.ts";
import type { ImageContent, ImageName } from "#shared/values.ts";
import { CommentImagesContext } from "../comments/comment-images-context";
import { TestLinkedFiles } from "../comments/test-linked-files";

const saved = new Map<ImageName, Promise<ImageContent | undefined>>();
const images = {
  load: (name: ImageName) => {
    const content = saved.get(name) ?? Promise.resolve<ImageContent | undefined>(void 0);
    saved.set(name, content);
    return content;
  },
  save: ({ content, name }: CommentImage) => {
    saved.set(name, Promise.resolve(content));
    return Promise.resolve(true);
  },
};

/** テストのために、ノートで使える画像と、リンクできるファイルを渡す。 */
export function NoteTestContexts(props: ComponentProps<typeof TestLinkedFiles>) {
  return (
    <CommentImagesContext value={images}>
      <TestLinkedFiles {...props} />
    </CommentImagesContext>
  );
}
