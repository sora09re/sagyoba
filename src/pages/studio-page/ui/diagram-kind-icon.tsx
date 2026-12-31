import {
  FileCode,
  FileDiff,
  MessagesSquare,
  NotebookText,
  ScrollText,
  SquareKanban,
  Table2,
  Workflow,
} from "lucide-react";
import type { FileKind, StudioFileSummary } from "../../../entities/flowchart";
import { t } from "../../../shared/lib/i18n";
import "./diagram-kind-icon.css";

const kinds = {
  chat: { Icon: MessagesSquare, label: t("会話") },
  diagram: { Icon: Workflow, label: t("図") },
  diff: { Icon: FileDiff, label: t("差分") },
  html: { Icon: FileCode, label: "HTML" },
  kanban: { Icon: SquareKanban, label: t("カンバン") },
  note: { Icon: NotebookText, label: t("ノート") },
  scrap: { Icon: ScrollText, label: t("スクラップ") },
  table: { Icon: Table2, label: t("テーブル") },
} as const satisfies Record<FileKind, { Icon: typeof Workflow; label: string }>;

/** 一覧の名前の左に出す印。会話、カンバン、ノート、スクラップ、表、差分、HTML、それ以外の図を、形と色で見分ける。 */
export function DiagramKindIcon({ diagram }: { readonly diagram: StudioFileSummary }) {
  const { kind } = diagram;
  const { Icon, label } = kinds[kind];
  return (
    <Icon
      aria-label={label}
      className="file-kind-icon diagram-list-kind"
      data-kind={kind}
      size={14}
    />
  );
}

/** 種類の名前の横に添える印。一覧の印と、形と色をそろえる。 */
export function FileKindIcon({ kind }: { readonly kind: FileKind }) {
  const { Icon } = kinds[kind];
  return <Icon aria-hidden="true" className="file-kind-icon" data-kind={kind} size={14} />;
}
