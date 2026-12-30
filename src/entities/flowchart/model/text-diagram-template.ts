import { t } from "../../../shared/lib/i18n";
import type { ClassDiagram, ErDiagram, MindmapDiagram, MindmapTopic, StateDiagram } from "./types";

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

export const stateDiagramTemplate: StateDiagram = {
  id: "state-diagram-template",
  title: t("状態遷移図"),
  type: "state",
  stateModel: {
    states: [
      { id: "state_start", kind: "start", label: t("開始"), order: 1 },
      { id: "state_draft", kind: "state", label: "Draft", order: 2 },
      { id: "state_review", kind: "state", label: "Review", order: 3 },
      { id: "state_approved", kind: "state", label: "Approved", order: 4 },
      { id: "state_end", kind: "end", label: t("終了"), order: 5 },
    ],
    transitions: [
      {
        fromStateId: "state_start",
        id: "transition_start_draft",
        order: 1,
        toStateId: "state_draft",
      },
      {
        fromStateId: "state_draft",
        id: "transition_draft_review",
        label: "submit",
        order: 2,
        toStateId: "state_review",
      },
      {
        fromStateId: "state_review",
        id: "transition_review_approved",
        label: "approve",
        order: 3,
        toStateId: "state_approved",
      },
      {
        fromStateId: "state_review",
        id: "transition_review_draft",
        label: "request changes",
        order: 4,
        toStateId: "state_draft",
      },
      {
        fromStateId: "state_approved",
        id: "transition_approved_end",
        order: 5,
        toStateId: "state_end",
      },
    ],
  },
  createdAt: "2026-07-09T00:00:00.000Z",
  updatedAt: "2026-07-09T00:00:00.000Z",
};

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

function toTemplateTopic(
  id: string,
  label: string,
  children: readonly MindmapTopic[] = [],
): MindmapTopic {
  return { children, id, label, shape: "default" };
}

export const mindmapTemplate: MindmapDiagram = {
  id: "mindmap-template",
  title: t("マインドマップ"),
  type: "mindmap",
  mindmapModel: {
    root: {
      ...toTemplateTopic("topic_1", t("週末の旅行"), [
        toTemplateTopic("topic_2", t("行き先"), [
          toTemplateTopic("topic_3", t("海")),
          toTemplateTopic("topic_4", t("温泉")),
        ]),
        toTemplateTopic("topic_5", t("持ち物"), [
          toTemplateTopic("topic_6", t("着替え")),
          toTemplateTopic("topic_7", t("カメラ")),
        ]),
        toTemplateTopic("topic_8", t("予算")),
      ]),
      shape: "rounded",
    },
  },
  createdAt: "2026-12-30T00:00:00.000Z",
  updatedAt: "2026-12-30T00:00:00.000Z",
};
