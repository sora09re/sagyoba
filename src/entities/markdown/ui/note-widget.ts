import { type EditorView, WidgetType } from "@codemirror/view";

type NoteWidgetParts = {
  /** 同じ鍵なら、描き直さない。 */
  readonly key: string;
  readonly kind: string;
  readonly onRemove?: (dom: HTMLElement) => void;
  readonly toDom: (view: EditorView) => HTMLElement;
  /** 今の要素を、次の中身に合わせる。なければ作り直す。 */
  readonly update?: (dom: HTMLElement) => void;
};

/** ノートの文の代わりに出す部品。 */
export class NoteWidget extends WidgetType {
  private readonly parts: NoteWidgetParts;

  constructor(parts: NoteWidgetParts) {
    super();
    this.parts = parts;
  }

  eq({ parts }: NoteWidget) {
    return parts.kind === this.parts.kind && parts.key === this.parts.key;
  }

  toDOM(view: EditorView) {
    const dom = this.parts.toDom(view);
    dom.dataset.widget = this.parts.kind;
    this.parts.update?.(dom);
    return dom;
  }

  updateDOM(dom: HTMLElement) {
    if (this.parts.update === undefined || dom.dataset.widget !== this.parts.kind) return false;
    this.parts.update(dom);
    return true;
  }

  destroy(dom: HTMLElement) {
    this.parts.onRemove?.(dom);
  }
}
