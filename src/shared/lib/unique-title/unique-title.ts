/**
 * 同じ名前がもうあれば、名前（1行目）の後ろに番号を付ける。
 * カードや表の行のコメントは、名前で付く先を決めるので、同じ名前だと、前のもののコメントが新しいものに移ってしまう。
 * 今の名前（currentTitle）を変えていなければ、もともと同じ名前があっても付けない。
 */
export function toUniqueTitle(
  text: string,
  titles: readonly string[],
  currentTitle?: string,
): string {
  const [firstLine, ...note] = text.trim().split("\n");
  const title = firstLine.trim();
  let unique = title;
  for (let count = 2; unique !== currentTitle && titles.includes(unique); count += 1)
    unique = `${title} (${count})`;
  return [unique, ...note].join("\n");
}
