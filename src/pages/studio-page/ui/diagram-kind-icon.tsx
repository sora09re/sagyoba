import {
  FileCode,
  FileDiff,
  MessagesSquare,
  NotebookText,
  SquareKanban,
  Table2,
  Workflow,
} from "lucide-react";
import type { StudioFileSummary } from "../../../entities/flowchart";
import { t } from "../../../shared/lib/i18n";
import "./diagram-kind-icon.css";

type FileKind = "chat" | "diagram" | "diff" | "html" | "kanban" | "note" | "table";

const icons = {
  chat: MessagesSquare,
  diagram: Workflow,
  diff: FileDiff,
  html: FileCode,
  kanban: SquareKanban,
  note: NotebookText,
  table: Table2,
} as const satisfies Record<FileKind, typeof Workflow>;

/** 一覧の名前の左に出す印。会話、カンバン、ノート、表、差分、HTML、それ以外の図を、形と色で見分ける。 */
export function DiagramKindIcon({ diagram }: { readonly diagram: StudioFileSummary }) {
  const { kind, label } = toKind(diagram);
  const Icon = icons[kind];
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
  const Icon = icons[kind];
  return <Icon aria-hidden="true" className="file-kind-icon" data-kind={kind} size={14} />;
}

function toKind({ isChat, isKanban, type }: StudioFileSummary): {
  readonly kind: FileKind;
  readonly label: string;
} {
  if (isChat === true) return { kind: "chat", label: t("会話") };
  if (isKanban === true) return { kind: "kanban", label: t("カンバン") };
  if (type === "markdown") return { kind: "note", label: t("ノート") };
  if (type === "table") return { kind: "table", label: t("テーブル") };
  if (type === "diff") return { kind: "diff", label: t("差分") };
  if (type === "html") return { kind: "html", label: "HTML" };
  return { kind: "diagram", label: t("図") };
}
