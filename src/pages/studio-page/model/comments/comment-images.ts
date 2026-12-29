import type { CommentImage } from "#shared/comment-images.ts";
import { imageFolder, isPicture, toImagePath } from "#shared/image-paths.ts";
import {
  type ImageContent,
  ImageContentSchema,
  type ImageName,
  ImageNameSchema,
  maxImageMegabytes,
} from "#shared/values.ts";
import { t } from "@/shared/lib/i18n";

/** 添えられる画像の種類と、保存するときの拡張子。 */
const extensions: ReadonlyMap<string, string> = new Map([
  ["image/gif", "gif"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

/** 画像のほかに添えられるファイルの拡張子。種類の名前は OS によって違うので、拡張子で決める。 */
const fileExtensions: ReadonlySet<string> = new Set([
  "csv",
  "json",
  "jsonl",
  "log",
  "md",
  "pdf",
  "toml",
  "tsv",
  "txt",
  "xml",
  "yaml",
  "yml",
]);

export const acceptedTypes = [
  ...extensions.keys(),
  ...[...fileExtensions].map((extension) => `.${extension}`),
].join(",");

/** 送る前の、コメントに添える画像やファイル。 */
export type DraftImage = CommentImage & {
  /** 人が付けたファイルの名前。 */
  readonly label: string;
  readonly url: string;
};

const attachedPattern = new RegExp(
  String.raw`(!?)\[([^\]]*)\]\(${imageFolder.replaceAll(".", String.raw`\.`)}/[\w.-]+\)`,
  "gu",
);

/** 添えられない種類か、大きすぎるか、読めなければ undefined。 */
export async function readDraftImage(file: File): Promise<DraftImage | undefined> {
  const extension = extensions.get(file.type) ?? toFileExtension(file.name);
  if (extension === undefined || file.size > maxImageMegabytes * 1024 * 1024) return undefined;
  const url = await readDataUrl(file);
  const { data: content } = ImageContentSchema.safeParse(url.slice(url.indexOf(",") + 1));
  if (content === undefined) return undefined;
  const name = ImageNameSchema.parse(`${crypto.randomUUID()}.${extension}`);
  return { content, label: file.name, name, url };
}

function toFileExtension(name: string): string | undefined {
  const extension = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
  return name.includes(".") && fileExtensions.has(extension) ? extension : undefined;
}

/** 読めなければ空。 */
function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      resolve(typeof reader.result === "string" ? reader.result : "");
    });
    reader.addEventListener("error", () => {
      resolve("");
    });
    reader.readAsDataURL(file);
  });
}

/** 文の後ろに、画像は Markdown の画像で、ほかのファイルはリンクで足す。AI は、書いてある場所のファイルを開いて見る。 */
export function toTextWithImages(
  text: string,
  images: readonly Pick<DraftImage, "label" | "name">[],
): string {
  const links = images.map(
    ({ label, name }) =>
      `${isPicture(name) ? "!" : ""}[${label.replaceAll(/[[\]\\*`<\s]+/gu, " ").trim()}](${toImagePath(name)})`,
  );
  return [text, ...links].filter((part) => part !== "").join("\n\n");
}

/** 保存した画像を、img に出せる形にする。 */
export function toPictureUrl(name: ImageName, content: ImageContent): string {
  const extension = name.slice(name.lastIndexOf(".") + 1);
  return `data:image/${extension === "jpg" ? "jpeg" : extension};base64,${content}`;
}

/** 一覧などに短く出す文。添えたものの場所の代わりに、画像があることか、ファイルの名前だけを出す。 */
export function toShortText(text = ""): string {
  return text.replaceAll(attachedPattern, (_, mark: string, label: string) =>
    mark === "!" ? t("（画像）") : t("（ファイル：{0}）", label),
  );
}
