/** Markdown のノート。図と同じように、ファイルと同期し、一覧に並べる。 */
export type MarkdownDocument = {
  readonly createdAt: string;
  readonly id: string;
  /** ファイルに書く文そのもの。 */
  readonly text: string;
  /** 最初の見出し。なければファイルの名前。 */
  readonly title: string;
  readonly type: "markdown";
  readonly updatedAt: string;
};

/** AI が作った HTML。ファイルの中身を、そのまま画面に出す。 */
export type HtmlDocument = Omit<MarkdownDocument, "type"> & { readonly type: "html" };

/** PR などの差分。先頭に PR の情報を書ける。画面では、名前のほかは書き換えない。 */
export type DiffDocument = Omit<MarkdownDocument, "type"> & { readonly type: "diff" };

/** 1行が1件の表（tsv）。1行目が列の名前になる。 */
export type TableDocument = Omit<MarkdownDocument, "type"> & { readonly type: "table" };

/** 箱や線ではなく、文でできているもの。 */
export type WrittenDocument = DiffDocument | HtmlDocument | MarkdownDocument | TableDocument;

export function isWrittenDocument<TDiagram extends { readonly type: string }>(
  diagram: TDiagram,
): diagram is Extract<TDiagram, WrittenDocument> {
  return ["diff", "html", "markdown", "table"].includes(diagram.type);
}
