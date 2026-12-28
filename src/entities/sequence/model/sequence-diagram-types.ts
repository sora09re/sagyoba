export type SequenceArrowType =
  | "async"
  | "bidirectional-dotted-arrow"
  | "bidirectional-solid-arrow"
  | "dotted-cross"
  | "dotted-line"
  | "dotted-open-arrow"
  | "reply"
  | "solid-cross"
  | "solid-line"
  | "solid-open-arrow"
  | "sync";

export type SequenceParticipantKind =
  | "actor"
  | "boundary"
  | "collections"
  | "control"
  | "database"
  | "entity"
  | "participant"
  | "queue";

/** 枠（Mermaid の loop・alt などのブロック）の種類。 */
export type SequenceFragmentKind = "alt" | "break" | "critical" | "loop" | "opt" | "parallel";

export type SequenceNotePlacement = "left-of" | "over" | "right-of";

export type SequenceDiagram = {
  readonly id: string;
  readonly title: string;
  readonly type: "sequence";
  readonly showSequenceNumbers?: boolean;
  readonly participants: readonly SequenceParticipant[];
  readonly messages: readonly SequenceMessage[];
  readonly extensions?: readonly SequenceExtension[];
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type SequenceParticipant = {
  readonly id: string;
  readonly kind?: SequenceParticipantKind;
  readonly label: string;
  readonly order: number;
};

/**
 * 枠（Loop・Alt など）の中にあるものが、どの枠のどの区切りに入っているか。
 * sectionId がないときは、枠の最初の区切り（条件の欄のすぐ下）に入る。
 */
export type SequenceFragmentMembership = {
  readonly parentId?: string;
  readonly sectionId?: string;
};

export type SequenceMessage = SequenceFragmentMembership & {
  readonly id: string;
  readonly fromParticipantId: string;
  readonly label: string;
  readonly order: number;
  readonly toParticipantId: string;
  readonly type: SequenceArrowType;
};

/** Alt の else、Par の and、Critical の option で分けた、2つ目以降の区切り。 */
export type SequenceFragmentBranch = {
  readonly id: string;
  readonly label: string;
};

type SequenceExtensionBase = SequenceFragmentMembership & {
  readonly id: string;
  readonly order: number;
  readonly label: string;
  readonly participantId: string;
};

export type SequenceNote = SequenceExtensionBase & {
  readonly kind: "note";
  readonly notePlacement?: SequenceNotePlacement;
  readonly secondParticipantId?: string;
};

export type SequenceActivation = SequenceExtensionBase & { readonly kind: "activation" };

export type SequenceFragment = SequenceExtensionBase & {
  readonly kind: SequenceFragmentKind;
  readonly branches?: readonly SequenceFragmentBranch[];
  readonly secondParticipantId?: string;
};

export type SequenceExtension = SequenceActivation | SequenceFragment | SequenceNote;

export type SequenceExtensionKind = SequenceExtension["kind"];

export type SequenceDiagramEdit = (diagram: SequenceDiagram) => SequenceDiagram;
