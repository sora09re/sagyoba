/** シーケンス図で選べるもの1つ。 */
export type SequenceSelectionItem = {
  readonly id: string;
  readonly kind: "fragment" | "message" | "note" | "participant";
};

/**
 * シーケンス図で選んでいるもの。図のキャンバスと編集の吹き出しが、同じものを見る。
 * 先頭が主に選んでいるもので、2つ目以降は、Shift・⌘ クリックで足したもの。
 */
export type SequenceSelection = {
  readonly diagramId: string;
  readonly items: readonly SequenceSelectionItem[];
};

/** 開いている図で選んでいるもの。ほかの図で選んだものは数えない。 */
export function toSequenceSelectionItems(
  selection: SequenceSelection | undefined,
  diagramId: string,
): readonly SequenceSelectionItem[] {
  return selection?.diagramId === diagramId ? selection.items : [];
}
