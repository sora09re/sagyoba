import { t } from "../i18n";

export const untitledImportTitles = {
  class: t("インポートしたクラス図"),
  diff: t("インポートした差分"),
  er: t("インポートしたER図"),
  flowchart: t("インポートしたフローチャート"),
  html: t("インポートしたHTML"),
  markdown: t("インポートしたMarkdown"),
  sequence: t("インポートしたシーケンス図"),
  state: t("インポートした状態遷移図"),
  table: t("インポートしたテーブル"),
} as const;

export type UntitledImportType = keyof typeof untitledImportTitles;

export function isUntitledImport(diagram: {
  readonly title: string;
  readonly type: UntitledImportType;
}): boolean {
  return diagram.title === untitledImportTitles[diagram.type];
}
