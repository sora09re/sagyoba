import { tokenize } from "@tanstack/highlight";
import { Markdown } from "@tanstack/markdown/react";
import { isValidElement, type ComponentPropsWithoutRef } from "react";
import { isPicture, toImageName } from "#shared/image-paths.ts";
import type { AiName } from "#shared/values.ts";
import { CodeTokens } from "../../../../shared/ui/code-tokens";
import { CopyCodeButton } from "../../../../shared/ui/copy-button";
import { AttachedImage } from "./attached-image";
import { CommentLink } from "./comment-link";
import { createMentionExtension } from "./mention-extension";

const components = { a: CommentLink, img: CommentImage, pre: CommentCode };

type CommentTextProps = {
  /** 「@名前」に色を付ける AI の名前。 */
  readonly aiNames: readonly AiName[];
  readonly text: string;
};

/**
 * コメントの本文を Markdown として出す。HTML は文字のまま出す。
 * 1つの改行も、書いたとおりに改行して見せる（CSS の pre-wrap）。
 */
export function CommentText({ aiNames, text }: CommentTextProps) {
  const extensions = [createMentionExtension(aiNames)];
  return (
    <div className="comment-message-text">
      <Markdown components={components} extensions={extensions}>
        {text}
      </Markdown>
    </div>
  );
}

/** 添えた画像は、その場に出す。外の画像は読み込まない。コメントを開いただけで、外へ通信しないようにする。 */
function CommentImage({ alt = "", src = "" }: ComponentPropsWithoutRef<"img">) {
  const name = toImageName(src);
  if (name !== undefined && isPicture(name)) return <AttachedImage label={alt} name={name} />;
  return <CommentLink href={typeof src === "string" ? src : ""}>{alt || src}</CommentLink>;
}

type CodeProps = ComponentPropsWithoutRef<"pre"> & { readonly "data-lang"?: string };

/** コードには、言語の色とコピーのボタンを添える。ボタンは、長い行に重ならないよう、横に並べる。 */
function CommentCode({ children, ...props }: CodeProps) {
  const code = isValidElement<{ readonly children?: unknown }>(children)
    ? children.props.children
    : undefined;
  if (typeof code !== "string") return <pre {...props}>{children}</pre>;
  const { tokens } = tokenize(code, { lang: props["data-lang"] ?? "" });
  return (
    <div className="comment-code">
      <pre {...props}>
        <code>
          <CodeTokens tokens={tokens} />
        </code>
      </pre>
      {code.trim() !== "" && <CopyCodeButton code={code.replace(/\n$/u, "")} />}
    </div>
  );
}
