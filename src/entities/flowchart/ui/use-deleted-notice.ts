import { useState } from "react";
import type { FlowchartDiagram } from "../model/types";
import { t } from "../../../shared/lib/i18n";
import type { RemoveCanvasElementsInput } from "./flow-canvas-types";

type Deletion = {
  readonly diagramId: string;
  readonly ids: ReadonlySet<string>;
  readonly message: string;
  /** 消した直後の図の版。まだ消えていなければ undefined。 */
  readonly updatedAt?: string;
};

/** 消した直後の知らせ。図がその後に変わると「元に戻す」が別の編集を戻すので、知らせも消す。 */
export function useDeletedNotice(diagram: FlowchartDiagram) {
  const [deletion, setDeletion] = useState<Deletion>();

  if (
    deletion !== undefined &&
    deletion.updatedAt === undefined &&
    deletion.diagramId === diagram.id &&
    ![...diagram.nodes, ...diagram.edges].some(({ id }) => deletion.ids.has(id))
  ) {
    setDeletion({ ...deletion, updatedAt: diagram.updatedAt });
  }

  return {
    dismiss: () => {
      setDeletion(undefined);
    },
    message:
      deletion?.diagramId === diagram.id && deletion.updatedAt === diagram.updatedAt
        ? deletion.message
        : undefined,
    noteDeletion: ({ edgeIds, nodeIds }: RemoveCanvasElementsInput) => {
      const ids = new Set([...nodeIds, ...edgeIds]);
      setDeletion({ diagramId: diagram.id, ids, message: toMessage(diagram, ids) });
    },
  };
}

function toMessage(diagram: FlowchartDiagram, ids: ReadonlySet<string>): string {
  if (ids.size > 1) return t("{0} 個を削除しました", ids.size);
  const label = [...diagram.nodes, ...diagram.edges].find(({ id }) => ids.has(id))?.label.trim();
  return label === undefined || label === ""
    ? t("線を削除しました")
    : t("「{0}」を削除しました", label);
}
