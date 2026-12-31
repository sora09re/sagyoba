import type { FileKind } from "../../../entities/flowchart";
import { ChatSample } from "./chat-note/chat-sample";
import { DiffSample } from "./diff-document/diff-sample";
import { DiagramSample } from "./diagram-sample";
import { KanbanSample } from "./kanban/kanban-sample";
import { MarkdownPreview } from "./markdown-editor/markdown-preview";
import { ScrapSample } from "./scrap/scrap-sample";
import { TableSample } from "./table/table-sample";
import "./markdown-editor/markdown-editor.css";

const ignoreLink = () => false;

/** 「新規作成」の見本。名前は隣に書くので、読み上げには出さない。 */
export function CreationSample({
  kind,
  sample,
}: {
  readonly kind: FileKind;
  readonly sample: string;
}) {
  if (kind === "diff") return <DiffSample text={sample} />;
  if (kind === "table") return <TableSample text={sample} />;
  if (kind === "chat") return <ChatSample />;
  if (kind === "kanban") return <KanbanSample text={sample} />;
  if (kind === "scrap") return <ScrapSample text={sample} />;
  return kind === "note" ? (
    <div aria-hidden="true" className="markdown-sample" inert>
      <MarkdownPreview text={sample} onOpenFile={ignoreLink} />
    </div>
  ) : (
    <DiagramSample code={sample} />
  );
}
