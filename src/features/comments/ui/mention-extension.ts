import type { MarkdownExtension } from "@tanstack/markdown";
import { toMentionPattern } from "#shared/mentions.ts";
import type { AiName } from "#shared/values.ts";

/** AI を呼ぶ「@名前」を見分けられるようにする。コードの中は、文字のまま残る。 */
export function createMentionExtension(names: readonly AiName[]): MarkdownExtension {
  // y を付けると、lastIndex の所から始まるものだけに合う。
  const pattern = new RegExp(toMentionPattern(names), "iuy");
  return {
    inlineParser: {
      markers: "@",
      parse: ({ index, inLink, source }) => {
        pattern.lastIndex = index;
        const call = inLink ? undefined : pattern.exec(source)?.[0];
        return call === undefined
          ? undefined
          : {
              length: call.length,
              node: {
                attributes: {},
                children: [{ type: "text", value: call }],
                name: "mention",
                properties: { className: "comment-mention" },
                tagName: "span",
                type: "inlineComponent",
              },
            };
      },
    },
    name: "mention",
  };
}
