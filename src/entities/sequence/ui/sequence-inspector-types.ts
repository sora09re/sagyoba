import type {
  SequenceArrowType,
  SequenceDiagram,
  SequenceParticipantKind,
} from "../model/sequence-diagram-types";
import type { SequenceExtensionInput } from "../model/sequence-diagram-extension";
import type { SequenceSelectionItem } from "../model/sequence-selection";
import type { ParticipantOptions } from "./sequence-message-fields";

export type SequenceInspectorProps = {
  readonly diagram: SequenceDiagram;
  /** 参加者が処理中の期間（Activation）を足す。 */
  readonly onAddActivation: (participantId: string) => void;
  readonly onChangeMessage: (
    messageId: string,
    input: {
      readonly fromParticipantId: string;
      readonly label: string;
      readonly toParticipantId: string;
      readonly type: SequenceArrowType;
    },
  ) => void;
  readonly onChangeParticipantLabel: (participantId: string, label: string) => void;
  readonly onChangeParticipantKind: (participantId: string, kind: SequenceParticipantKind) => void;
  readonly onChangeSequenceExtension: (extensionId: string, input: SequenceExtensionInput) => void;
  /** 図で選んでいるものを外す。 */
  readonly onClearSelection: () => void;
  readonly onRemoveSequenceExtension: (extensionId: string) => void;
  readonly onRemoveMessage: (messageId: string) => void;
  readonly onRemoveParticipant: (participantId: string) => void;
  readonly selection: SequenceSelectionItem;
};

/** 欄の選択肢を足したもの。 */
export type SequenceInspectorFieldsProps = SequenceInspectorProps & {
  readonly messageOptions: readonly { readonly label: string; readonly value: string }[];
  readonly participantOptions: ParticipantOptions;
};
