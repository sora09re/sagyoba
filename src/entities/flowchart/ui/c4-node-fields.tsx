import { t } from "../../../shared/lib/i18n";
import type { FlowchartDiagram } from "../model/types";
import type { FlowchartNodeKindDefinition } from "../model/c4-node-kind-definitions";
import { CommitTextInput, CommitTextarea } from "../../../shared/ui/inputs";

export type NodeDetailsChange = {
  readonly description?: string;
  readonly technology?: string;
};

type C4NodeFieldsProps = {
  /** 要素の種類。C4 ではコンテナやコンポーネントの仲間だけが技術を持つ。 */
  readonly kind: FlowchartNodeKindDefinition;
  readonly node: FlowchartDiagram["nodes"][number];
  readonly onChangeNodeDetails: (nodeId: string, details: NodeDetailsChange) => void;
};

/** C4 の要素の技術と説明。 */
export function C4NodeFields({ kind, node, onChangeNodeDetails }: C4NodeFieldsProps) {
  return (
    <>
      {kind.hasTechnology && (
        <CommitTextInput
          label={t("技術")}
          placeholder={t("例: React、PostgreSQL")}
          syncKey={`${node.id}:technology`}
          value={node.technology ?? ""}
          onCommit={(technology) => {
            onChangeNodeDetails(node.id, { technology });
          }}
        />
      )}
      <CommitTextarea
        label={t("説明")}
        placeholder={t("何をするものか")}
        syncKey={`${node.id}:description`}
        value={node.description ?? ""}
        onCommit={(description) => {
          onChangeNodeDetails(node.id, { description });
        }}
      />
    </>
  );
}
