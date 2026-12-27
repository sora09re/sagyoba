import { isChatDocument, isKanbanDocument, type StudioFile } from "../../../entities/flowchart";
import { ChatSample } from "./chat-note/chat-sample";
import { DiffSample } from "./diff-document/diff-sample";
import { DiagramSample } from "./diagram-sample";
import { KanbanSample } from "./kanban/kanban-sample";
import { MarkdownPreview } from "./markdown-editor/markdown-preview";
import { TableSample } from "./table/table-sample";
import "./markdown-editor/markdown-editor.css";

const ignoreLink = () => false;

/** 「新規作成」の見本。名前は隣に書くので、読み上げには出さない。 */
export function CreationSample({
  sample,
  type,
}: {
  readonly sample: string;
  readonly type: StudioFile["type"];
}) {
  if (type === "diff") return <DiffSample text={sample} />;
  if (type === "table") return <TableSample text={sample} />;
  if (isChatDocument({ text: sample, type })) return <ChatSample />;
  if (isKanbanDocument({ text: sample, type })) return <KanbanSample text={sample} />;
  return type === "markdown" ? (
    <div aria-hidden="true" className="markdown-sample" inert>
      <MarkdownPreview text={sample} onOpenFile={ignoreLink} />
    </div>
  ) : (
    <DiagramSample code={sample} />
  );
}
