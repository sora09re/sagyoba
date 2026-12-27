import { t } from "../../../shared/lib/i18n";
import type { StateDiagram } from "./state-diagram-types";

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
