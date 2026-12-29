import {
  moveGraphFileText,
  toGraphContentKey,
  toGraphFileKey,
  writeGraphFileText,
  type DiagramFileSource,
} from "../studio-file/diagram-file-text";
import { toTextKey } from "./markdown-document";
import { isWrittenDocument } from "./markdown-types";
import type { StudioFile } from "../studio-file/types";

/** 位置を除いた図の中身。ノートと HTML は文そのものを書くので、前の書き方を覚えておかなくてよい。 */
export function toDiagramContentKey(diagram: StudioFile): string {
  return isWrittenDocument(diagram) ? diagram.type : toGraphContentKey(diagram);
}

/** ファイルに書く内容が変わったかどうかを比べる鍵。 */
export function toDiagramFileKey(diagram: StudioFile): string {
  return isWrittenDocument(diagram) ? toTextKey(diagram) : toGraphFileKey(diagram);
}

/** 中身が同じテキストの、箱の位置だけを書き直す。 */
export function moveDiagramFileText(text: string, diagram: StudioFile): string {
  return isWrittenDocument(diagram) ? diagram.text : moveGraphFileText(text, diagram);
}

/** ファイルに書くテキストにする。 */
export function writeDiagramFileText(diagram: StudioFile, source?: DiagramFileSource): string {
  return isWrittenDocument(diagram) ? diagram.text : writeGraphFileText(diagram, source);
}
