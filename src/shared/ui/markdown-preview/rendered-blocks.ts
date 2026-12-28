/** 書いているセルに置く目印。表を描くときに、書く欄に替える。 */
export const editedCellHref = "#sagyoba-edited-cell";
export const editedCellMark = `[cell](${editedCellHref})`;

/** 表のまま書いているセル。key は、セルが変わると変わる。 */
export type CellDraft = { readonly key: string; readonly text: string };

/** ノートの中に React で描く部品。読む形で出す塊（図と表）、画像（text は場所）、コードをコピーするボタン。置く場所と文だけを渡す。 */
export type RenderedBlock = {
  /** 画像の説明。 */
  readonly alt?: string | undefined;
  readonly cell: CellDraft | undefined;
  readonly dom: HTMLElement;
  readonly key: string;
  readonly kind: "copy" | "image" | "preview" | "table";
  readonly text: string;
};

export type RenderedBlocks = ReturnType<typeof createRenderedBlocks>;

export function createRenderedBlocks() {
  let blocks: readonly RenderedBlock[] = [];
  let count = 0;
  const listeners = new Set<() => void>();
  const change = (next: readonly RenderedBlock[]) => {
    blocks = next;
    for (const listener of listeners) listener();
  };

  return {
    read: () => blocks,
    remove: (dom: HTMLElement) => {
      change(blocks.filter((block) => block.dom !== dom));
    },
    /** dom に出す文を決める。はじめての dom なら、置く場所に加える。 */
    show: (
      dom: HTMLElement,
      text: string,
      kind: RenderedBlock["kind"],
      { alt, cell }: { readonly alt?: string; readonly cell?: CellDraft | undefined } = {},
    ) => {
      const shown = blocks.find((block) => block.dom === dom);
      if (shown !== undefined) {
        change(blocks.map((block) => (block === shown ? { ...shown, alt, cell, text } : block)));
        return;
      }
      count += 1;
      change([...blocks, { alt, cell, dom, key: `block-${count}`, kind, text }]);
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
