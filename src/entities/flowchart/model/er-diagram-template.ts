import { t } from "../../../shared/lib/i18n";
import type { ErDiagram } from "./er-diagram-types";

export const erDiagramTemplate: ErDiagram = {
  id: "er-diagram-template",
  title: t("ER 図"),
  type: "er",
  erModel: {
    entities: [
      {
        attributes: [
          { id: "attribute_user_id", key: "PK", name: "id", order: 1, type: "string" },
          { id: "attribute_user_name", name: "name", order: 2, type: "string" },
        ],
        id: "entity_user",
        name: "USER",
        order: 1,
      },
      {
        attributes: [
          { id: "attribute_order_id", key: "PK", name: "id", order: 1, type: "string" },
          { id: "attribute_ordered_at", name: "ordered_at", order: 2, type: "datetime" },
        ],
        id: "entity_order",
        name: "ORDER",
        order: 2,
      },
    ],
    relationships: [
      {
        fromCardinality: "one",
        fromEntityId: "entity_user",
        id: "relationship_user_order",
        label: "places",
        order: 1,
        toCardinality: "zero-or-more",
        toEntityId: "entity_order",
      },
    ],
  },
  createdAt: "2026-07-09T00:00:00.000Z",
  updatedAt: "2026-07-09T00:00:00.000Z",
};
