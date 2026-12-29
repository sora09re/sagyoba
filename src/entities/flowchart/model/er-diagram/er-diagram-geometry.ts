import type { FlowSize } from "../flowchart/flowchart-node-geometry";
import type { ErDiagramEntity, TextDiagramPosition } from "../studio-file/types";

const entityWidth = 280;
const entityHeaderHeight = 46;
const attributeHeight = 32;

/** エンティティの箱の大きさ。キャンバスの CSS（.er-entity-node）と合わせる。 */
export function toErEntitySize(entity: Pick<ErDiagramEntity, "attributes">): FlowSize {
  return {
    height: entityHeaderHeight + entity.attributes.length * attributeHeight,
    width: entityWidth,
  };
}

/** 位置が保存されていないエンティティ（テンプレートなど）は、並び順から決めた位置に置く。 */
export function toErEntityPosition(
  entity: Pick<ErDiagramEntity, "order" | "position">,
): TextDiagramPosition {
  return (
    entity.position ?? {
      x: 32 + ((entity.order - 1) % 3) * 400,
      y: 32 + Math.floor((entity.order - 1) / 3) * 224,
    }
  );
}
