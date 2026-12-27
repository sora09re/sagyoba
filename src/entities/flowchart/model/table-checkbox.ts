/**
 * チェックボックスのセルに、印が付いているか。空のセルは、付いていないと読む。
 * 真偽値でも空でもないセルは undefined で、文のまま出す。
 */
export function readChecked(text: string): boolean | undefined {
  const value = text.toLowerCase();
  if (value === "true") return true;
  return value === "false" || value === "" ? false : undefined;
}

/** 値が真偽値だけの列か。空のセルは数えず、空のセルしかなければ、真偽値の列とは見なさない。 */
export function isBooleanColumn(values: readonly string[]): boolean {
  const written = values.filter((value) => value !== "");
  return written.length > 0 && written.every((value) => readChecked(value) !== undefined);
}

/** ファイルに書く真偽値。`TRUE` と書く表計算ソフトの表では、その書き方に合わせる。 */
export function toCheckedText(isChecked: boolean, values: readonly string[]): string {
  const text = String(isChecked);
  const sample = values.find((value) => value !== "" && readChecked(value) !== undefined) ?? text;
  if (sample === sample.toUpperCase()) return text.toUpperCase();
  return sample === sample.toLowerCase() ? text : `${text[0].toUpperCase()}${text.slice(1)}`;
}
