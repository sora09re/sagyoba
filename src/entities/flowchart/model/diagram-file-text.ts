import { toTitleLine } from "./class-diagram-mermaid";
import { toLayoutId } from "./diagram-file-format";
import { toKeptDiagramLines } from "./diagram-file-kept-lines";
import { toDiagramFileElements } from "./diagram-file-merge";
import { generateDiagramMermaid } from "./diagram-mermaid";
import {
  directivePattern,
  frontmatterPattern,
  moveFlowchartFileText,
  toFlowchartContentKey,
  toFlowchartFileKey,
  writeFlowchartFileText,
} from "./flowchart-file-text";
import { writeLayoutComments, type LayoutCommentItem } from "./layout-comments";
import { arrangeMindmap, writeMindmapArrangement } from "./mindmap-arrangement";
import { toSequenceTextId } from "./sequence-mermaid-text";
import { toStateId } from "./state-diagram-mermaid";
import {
  isWrittenDocument,
  type StudioFile,
  type SequenceDiagram,
  type TextDiagram,
  type WrittenDocument,
} from "./types";

/** 箱と線でできた図（ノート以外）。 */
type GraphDiagram = Exclude<StudioFile, WrittenDocument>;

/** 前に見たファイルのテキストと、それを読んだ図。図の ID は、今の図とそろえておく。 */
export type DiagramFileSource = { readonly diagram: StudioFile; readonly text: string };

type OtherDiagram = SequenceDiagram | TextDiagram;

const titleLinePattern = /^title\s*:.*$/mu;
const sequenceTitlePattern = /^\s*title(?:\s|:)/u;

/** 位置を除いた図の中身。同じなら、違いは箱の位置か、マインドマップの並べ方だけ。 */
export function toGraphContentKey(diagram: GraphDiagram): string {
  return diagram.type === "flowchart"
    ? toFlowchartContentKey(diagram)
    : `${diagram.title}\n${generateDiagramMermaid(withoutArrangement(diagram))}`;
}

function withoutArrangement(diagram: OtherDiagram): OtherDiagram {
  return diagram.type === "mindmap" ? arrangeMindmap(diagram, "both") : diagram;
}

/** 図の中身と箱の位置。ファイルに書く内容が変わったかどうかを比べるのに使う。 */
export function toGraphFileKey(diagram: GraphDiagram): string {
  if (diagram.type === "flowchart") return toFlowchartFileKey(diagram);
  if (diagram.type === "mindmap") {
    return `${diagram.title}\n${generateDiagramMermaid(diagram)}`;
  }
  const positions = toLayoutItems(diagram)
    .map(({ id, position }) => `${id} ${Math.round(position.x)} ${Math.round(position.y)}`)
    .toSorted((left, right) => left.localeCompare(right));

  return [toGraphContentKey(diagram), ...positions].join("\n");
}

/** 中身が同じテキストの位置の行と、マインドマップの並べ方の行だけを書き直す。ほかの行は、書き方も含めてそのまま残す。 */
export function moveGraphFileText(text: string, diagram: GraphDiagram): string {
  if (diagram.type === "flowchart") return moveFlowchartFileText(text, diagram);
  if (diagram.type === "mindmap") return writeMindmapArrangement(text, diagram.mindmapModel);
  return diagram.type === "sequence" ? text : writeLayoutComments(text, toLayoutItems(diagram));
}

/** 図をファイルのテキストに書き出す。図が持たない行（コメント、設定、色やリンクの指定）は、前のテキストから引き継ぐ。 */
export function writeGraphFileText(diagram: GraphDiagram, source?: DiagramFileSource): string {
  // ファイルの図の種類が変わっていたら、前の種類の行は残さない。
  const previous = source?.diagram.type === diagram.type ? source : undefined;
  if (diagram.type === "flowchart") {
    return writeFlowchartFileText(
      diagram,
      previous?.text,
      previous?.diagram.type === "flowchart" ? previous.diagram.edges : [],
    );
  }

  return writeLayoutComments(
    toCode(diagram, previous),
    diagram.type === "sequence" ? [] : toLayoutItems(diagram),
  );
}

function toCode(diagram: OtherDiagram, previous: DiagramFileSource | undefined): string {
  const generated = generateDiagramMermaid(diagram);
  if (previous === undefined) return generated;
  const [typeLine, ...body] = generated.replace(frontmatterPattern, "").trimStart().split("\n");
  const kept = toKeptDiagramLines(previous.text, diagram.type, toKeyResolver(diagram, previous));
  const isRenamed = previous.diagram.title !== diagram.title;
  const frontmatter = frontmatterPattern.exec(previous.text)?.[0];
  const title = isRenamed ? writeTitle(frontmatter, diagram.title) : frontmatter;

  return [
    ...(title === undefined ? [] : [title]),
    ...previous.text.split(/\r?\n/u).filter((line) => directivePattern.test(line)),
    typeLine,
    ...kept.header,
    ...toBody(diagram, body, previous.text),
    // タイトルを変えたら、フロントマターに書いたほうを使う。
    ...kept.footer.filter((line) => !(isRenamed && sequenceTitlePattern.test(line))),
  ].join("\n");
}

/** 番号の始まりと間隔（`autonumber 10 5`）は図が持たないので、前の行を使う。 */
function toBody(
  diagram: OtherDiagram,
  body: readonly string[],
  previousText: string,
): readonly string[] {
  const numbering = /^\s*autonumber\s+\d.*$/mu.exec(previousText)?.[0];
  return diagram.type === "sequence" && numbering !== undefined
    ? body.map((line) => (line.trim() === "autonumber" ? numbering : line))
    : body;
}

function writeTitle(frontmatter: string | undefined, title: string): string {
  const titleLine = toTitleLine(title);
  if (frontmatter === undefined) return ["---", titleLine, "---"].join("\n");
  return titleLinePattern.test(frontmatter)
    ? frontmatter.replace(titleLinePattern, () => titleLine)
    : frontmatter.replace(/^---\s*?\n/u, () => `---\n${titleLine}\n`);
}

/** 前のテキストの名前を、同じ ID の箱の今の名前にする。画面で名前を変えても、色やリンクの行が付いてくる。 */
function toKeyResolver(
  diagram: OtherDiagram,
  previous: DiagramFileSource,
): (rawName: string) => string | undefined {
  const names = new Map(
    toDiagramFileElements(diagram).boxes.map((box) => [box.id, box.group] as const),
  );
  const previousBoxes =
    previous.diagram.type === "flowchart" || isWrittenDocument(previous.diagram)
      ? []
      : toDiagramFileElements(previous.diagram).boxes;
  const nextNames = new Map(previousBoxes.map((box) => [box.group, names.get(box.id)] as const));

  return (rawName) => nextNames.get(toPlainKey(rawName, diagram.type));
}

function toPlainKey(rawName: string, type: OtherDiagram["type"]): string {
  const name = rawName.trim().replaceAll('"', "");
  if (type === "sequence") return toSequenceTextId(name);
  return type === "state" ? toStateId(name) : name;
}

function toLayoutItems(diagram: OtherDiagram): readonly LayoutCommentItem[] {
  return toDiagramFileElements(diagram).boxes.flatMap((box) =>
    box.position === undefined ? [] : [{ id: toLayoutId(box), position: box.position }],
  );
}
