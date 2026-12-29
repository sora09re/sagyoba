import { t } from "../../../../shared/lib/i18n";
import type { DiagramElements } from "../workspace/diagram-elements";
import type { CommentedLink, CommentTarget } from "#shared/comment-log.ts";
import { findDiffLineId, toDiffLinesLabel } from "./diff-line-places";
import { ElementNameSchema, LinkLabelSchema } from "#shared/values.ts";

/** 画面の要素を、ファイルに書いた名前で指す。図の要素でなければ undefined。 */
export function toCommentTarget(elements: DiagramElements, id: string): CommentTarget {
  const box = [...elements.boxes, ...elements.groups].find((element) => element.id === id);
  if (box !== undefined) return ElementNameSchema.parse(box.name);
  const link = elements.links.find((element) => element.id === id);
  if (link === undefined) return undefined;
  return {
    from: ElementNameSchema.parse(link.from),
    ...(link.label === "" ? {} : { label: LinkLabelSchema.parse(link.label) }),
    to: ElementNameSchema.parse(link.to),
  };
}

/** コメントを付けた要素の、画面の ID。今の図になければ undefined。 */
export function findCommentedId(elements: DiagramElements, on: CommentTarget): string | undefined {
  if (typeof on === "string") return findNamedId(elements, on);
  if (on === undefined) return undefined;
  if ("path" in on) return findDiffLineId(elements.diffFiles, on);
  return "quote" in on ? findQuotedCardId(elements, on.quote) : findLinkId(elements, on);
}

/** AI が見出しのほうを書くこともあるので、名前になければ見出しで探す。 */
function findNamedId({ boxes, groups }: DiagramElements, name: string): string | undefined {
  const named = [...boxes, ...groups];
  const match =
    named.find((element) => element.name === name) ??
    named.find((element) => element.label === name);
  return match?.id;
}

/** AI は、カンバンのカードを、ノートと同じように文で指すこともある。 */
function findQuotedCardId({ boxes }: DiagramElements, quote: string): string | undefined {
  const title = quote
    .trimStart()
    .replace(/^[-*+][ \t]+(?:\[[ xX]\][ \t]+)?/u, "")
    .split("\n")[0]
    .trim();
  if (title === "") return undefined;
  const match =
    boxes.find(({ name }) => name === title) ?? boxes.find(({ name }) => name.includes(title));
  return match?.id;
}

function findLinkId({ links }: DiagramElements, on: CommentedLink): string | undefined {
  const between = links.filter(({ from, to }) => from === on.from && to === on.to);
  // 線の名前を変えた後も、同じ箱を結ぶ線が残っていればそこに付ける。
  return (between.find(({ label }) => label === on.label) ?? between.at(0))?.id;
}

/** 画面に出す、コメントを付けた所の名前。 */
export function toTargetTitle(elements: DiagramElements, on: CommentTarget): string {
  const label = toTargetLabel(elements, on);
  if (label === undefined) return t("全体");
  const isQuote = typeof on === "object" && "quote" in on;
  return isQuote || findCommentedId(elements, on) !== undefined
    ? label
    : t("{0}（見つかりません）", label);
}

function toTargetLabel({ boxes, groups }: DiagramElements, on: CommentTarget): string | undefined {
  if (on === undefined) return undefined;
  const toLabel = (name: string) => {
    const label = [...boxes, ...groups].find((element) => element.name === name)?.label;
    return label === undefined || label === "" ? name : label.replaceAll(/\s+/gu, " ");
  };
  if (typeof on === "string") return toLabel(on);
  if ("quote" in on) return t("「{0}」", on.quote);
  if ("path" in on) return toDiffLinesLabel(on);
  const ends = `${toLabel(on.from)} → ${toLabel(on.to)}`;
  return on.label === undefined ? ends : t("{0}（{1}）", on.label, ends);
}
