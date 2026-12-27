import { t } from "../../../shared/lib/i18n";
import type { ClassDiagram } from "./class-diagram-types";

export const classDiagramTemplate: ClassDiagram = {
  id: "class-diagram-template",
  title: t("クラス図"),
  type: "class",
  classModel: {
    classes: [
      {
        id: "class_user",
        name: "User",
        stereotype: "class",
        attributes: [
          { id: "member_user_id", name: "id", order: 1, type: "string", visibility: "public" },
          { id: "member_user_name", name: "name", order: 2, type: "string", visibility: "public" },
        ],
        methods: [],
        order: 1,
        position: { x: 32, y: 96 },
      },
      {
        id: "class_order",
        name: "Order",
        stereotype: "class",
        attributes: [
          { id: "member_order_id", name: "id", order: 1, type: "string", visibility: "public" },
        ],
        methods: [{ id: "method_submit", name: "submit()", order: 1, visibility: "public" }],
        order: 2,
        position: { x: 320, y: 112 },
      },
    ],
    relations: [
      {
        fromCardinality: "1",
        fromClassId: "class_user",
        id: "relation_user_order",
        label: "places",
        order: 1,
        toCardinality: "many",
        toClassId: "class_order",
        type: "association",
      },
    ],
  },
  createdAt: "2026-07-09T00:00:00.000Z",
  updatedAt: "2026-07-09T00:00:00.000Z",
};
