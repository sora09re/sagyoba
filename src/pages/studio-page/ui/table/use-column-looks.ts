import { useState } from "react";
import { AnswerKeySchema, type AnswerKey } from "#shared/values.ts";
import type { HtmlAnswers } from "../html-document/use-html-answers";

/** 列の見せ方。checkbox はチェックボックスで出すか、tint は値に色を付けるか。 */
export type ColumnLook = "checkbox" | "tint";

const looks: readonly ColumnLook[] = ["checkbox", "tint"];

/** 列の見せ方。TSV には書けないので、HTML の中で選んだものと同じ所に、列の名前で残す。 */
export function useColumnLooks({ fileName, store }: HtmlAnswers) {
  const [changed, setChanged] = useState<ReadonlyMap<AnswerKey, boolean>>(new Map());
  const saved = fileName === undefined ? {} : store.read(fileName);
  /** 人が選んでいなければ undefined。 */
  const read = (look: ColumnLook, columnName: string): boolean | undefined => {
    const key = toKey(look, columnName);
    const value = changed.get(key) ?? saved[key];
    return typeof value === "boolean" ? value : undefined;
  };
  const write = (look: ColumnLook, columnName: string, isOn: boolean) => {
    const key = toKey(look, columnName);
    setChanged((current) => new Map(current).set(key, isOn));
    if (fileName !== undefined) store.write({ answers: { [key]: isOn }, name: fileName });
  };
  return {
    /** 列の名前を変えたときに、選んだ見せ方を新しい名前に引き継ぐ。 */
    keep: (from: string, to: string) => {
      for (const look of looks) {
        const isOn = read(look, from);
        if (isOn !== undefined) write(look, to, isOn);
      }
    },
    read,
    write,
  };
}

function toKey(look: ColumnLook, columnName: string): AnswerKey {
  return AnswerKeySchema.parse(`${look}:${columnName}`.slice(0, 500));
}
