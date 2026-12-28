/** AI が作った HTML。ファイルの中身を、そのまま画面に出す。 */
export type HtmlDocument = {
  readonly createdAt: string;
  readonly id: string;
  /** ファイルに書く文そのもの。 */
  readonly text: string;
  /** title 要素の文。なければファイルの名前。 */
  readonly title: string;
  readonly type: "html";
  readonly updatedAt: string;
};
