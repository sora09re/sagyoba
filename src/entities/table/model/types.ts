/** 1行が1件の表（tsv）。1行目が列の名前になる。 */
export type TableDocument = {
  readonly createdAt: string;
  readonly id: string;
  /** ファイルに書く文そのもの。 */
  readonly text: string;
  /** 付けた名前。なければファイルの名前。 */
  readonly title: string;
  readonly type: "table";
  readonly updatedAt: string;
};
