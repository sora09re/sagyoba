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
