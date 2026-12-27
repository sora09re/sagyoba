import { toTextWidth } from "./class-diagram-text-width";
import type { ClassDiagramClass } from "./class-diagram-types";
import type { BoxPosition } from "../../../shared/lib/box-geometry";

/** キャンバスのクラスの箱の幅と高さの見積もり。キャンバスの CSS（.class-node）と合わせる。 */
const classMinWidth = 200;
const classMaxWidth = 360;
const classInlinePadding = 40;
const classHeaderHeight = 44;
const classStereotypeHeight = 16;
const classSectionHeight = 30;
const classMemberHeight = 22;

/** 位置が保存されていないクラス（テンプレートなど）は、並び順から決めた位置に置く。 */
export function toClassPosition(classItem: ClassDiagramClass): BoxPosition {
  return (
    classItem.position ?? {
      x: 32 + ((classItem.order - 1) % 2) * 288,
      y: 64 + Math.floor((classItem.order - 1) / 2) * 226,
    }
  );
}

/** クラスの箱のおおよその大きさ。自動で並べるときに使う（キャンバスでは実際の大きさを測る）。 */
export function toClassNodeSize(classItem: ClassDiagramClass): {
  readonly height: number;
  readonly width: number;
} {
  const members = [...classItem.attributes, ...classItem.methods];
  const texts = [
    classItem.name,
    ...members.map(
      (member) => `+ ${member.name}${member.type === undefined ? "" : ` ${member.type}`}`,
    ),
  ];
  const width = Math.min(
    classMaxWidth,
    Math.max(
      classMinWidth,
      Math.max(...texts.map((text) => toTextWidth(text))) + classInlinePadding,
    ),
  );
  const sections = classItem.stereotype === "enumeration" ? 1 : 2;
  const stereotype =
    classItem.stereotype === undefined || classItem.stereotype === "class"
      ? 0
      : classStereotypeHeight;
  const height =
    classHeaderHeight +
    stereotype +
    sections * classSectionHeight +
    Math.max(sections, members.length) * classMemberHeight;
  return { height, width };
}
