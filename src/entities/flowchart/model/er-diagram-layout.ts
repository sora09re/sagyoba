import { arrangeCompact } from "./compact-layout";
import { moveErDiagramEntities } from "./er-diagram-editing";
import { toErEntitySize } from "./er-diagram-geometry";
import type { TextDiagram } from "./types";

const rootMargin = 80;

/** エンティティを、関係が追いやすいように並べる。位置だけを変え、ほかの中身は変えない。 */
export function layoutErDiagram(diagram: TextDiagram): TextDiagram {
  const model = diagram.erModel;
  if (model === undefined || model.entities.length === 0) return diagram;
  const boxes = model.entities
    .toSorted((left, right) => left.order - right.order)
    .map((entity) => {
      const { height, width } = toErEntitySize(entity);
      return { height, id: entity.id, width };
    });
  const edges = model.relationships
    .toSorted((left, right) => left.order - right.order)
    .map((relationship) => ({
      id: relationship.id,
      labelHeight: 20 * relationship.label.split("\n").length,
      labelWidth: 96,
      source: relationship.fromEntityId,
      target: relationship.toEntityId,
    }));
  const centers = arrangeCompact(boxes, edges, {
    direction: "LR",
    edgesep: 24,
    nodesep: 64,
    ranksep: 120,
    rotatable: true,
    wrappable: true,
  });
  const positions = new Map(
    boxes.map((box) => {
      const center = centers.get(box.id) ?? { x: 0, y: 0 };
      return [
        box.id,
        {
          x: Math.round(center.x - box.width / 2 + rootMargin),
          y: Math.round(center.y - box.height / 2 + rootMargin),
        },
      ] as const;
    }),
  );
  return moveErDiagramEntities(diagram, positions);
}
