/** PR などの差分。先頭に PR の情報を書ける。画面では、名前のほかは書き換えない。 */
export type DiffDocument = {
  readonly createdAt: string;
  readonly id: string;
  /** ファイルに書く文そのもの。 */
  readonly text: string;
  /** 先頭の title の欄。なければファイルの名前。 */
  readonly title: string;
  readonly type: "diff";
  readonly updatedAt: string;
};
