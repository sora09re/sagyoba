import { escapeHtmlTags, escapeMermaidText, toLineBreakTags } from "./mermaid-text";
import type {
  StateDiagramModel,
  StateDiagramState,
  StateDiagramTransition,
  TextDiagram,
} from "./types";

export function generateStateDiagramMermaid(diagram: TextDiagram): string {
  const model = diagram.stateModel;

  if (model === undefined) {
    return diagram.source.trimEnd();
  }

  return ["stateDiagram-v2", ...toStateScopeLines(diagram)].join("\n");
}

/**
 * 1つの階層（ルートか複合状態の中）の行を作る。複合状態は中身を入れ子のブロックで書く。
 * 中身のない複合状態は、Mermaid が空のブロックを描けないため、ふつうの状態として書く。
 * 遷移は、両端の親が同じならその中に、違えばルートに書く（state-diagram-scope の決まり）。
 */
function toStateScopeLines(diagram: TextDiagram, parentStateId?: string): string[] {
  const model = diagram.stateModel;
  if (model === undefined) return [];
  const declarations = model.states
    .toSorted(byOrder)
    .filter(
      (state) =>
        state.parentStateId === parentStateId && state.kind !== "start" && state.kind !== "end",
    )
    .flatMap((state) => {
      const children = toStateScopeLines(diagram, state.id);
      const declaration = toStateDeclarationLine(state);
      if (state.kind !== "composite" || children.length === 0) return [declaration];
      const direction = state.direction === undefined ? [] : [`  direction ${state.direction}`];
      return [`${declaration} {`].concat(
        [...direction, ...children].map((line) => `  ${line}`),
        "  }",
      );
    });
  const transitions = model.transitions
    .toSorted(byOrder)
    .filter((transition) => {
      const from = model.states.find((state) => state.id === transition.fromStateId);
      const to = model.states.find((state) => state.id === transition.toStateId);
      const scope = from?.parentStateId === to?.parentStateId ? from?.parentStateId : undefined;
      return scope === parentStateId;
    })
    .map((transition) => toStateTransitionLine(model, transition));
  return [...declarations, ...transitions];
}

/** ファイルに中身のブロックを書く複合状態か。つながっていない開始や終了だけなら、書ける中身がない。 */
export function isWrittenAsBlock(diagram: TextDiagram, state: StateDiagramState): boolean {
  return state.kind === "composite" && toStateScopeLines(diagram, state.id).length > 0;
}

export function toStateDeclarationLine(state: StateDiagramState): string {
  if (state.kind === "choice" || state.kind === "fork" || state.kind === "join") {
    return `  state ${toStateId(state.id)} <<${state.kind}>>`;
  }

  // Mermaid は空の引用符を読めず、名前のない状態には ID を出す。
  const label = escapeStateText(state.label.replaceAll('"', "'")) || toStateId(state.id);
  return `  state "${label}" as ${toStateId(state.id)}`;
}

export function toStateTransitionLine(
  model: StateDiagramModel,
  transition: StateDiagramTransition,
): string {
  return `  ${toStateEndpoint(model, transition.fromStateId)} --> ${toStateEndpoint(model, transition.toStateId)}${toStateTransitionLabel(transition)}`;
}

function toStateEndpoint(model: StateDiagramModel, stateId: string): string {
  const state = model.states.find((candidate) => candidate.id === stateId);

  if (state?.kind === "start" || state?.kind === "end") {
    return "[*]";
  }

  return toStateId(state?.id ?? stateId);
}

function toStateTransitionLabel(transition: {
  readonly action?: string;
  readonly guard?: string;
  readonly label?: string;
}): string {
  const event = transition.label ?? "";
  const guard =
    transition.guard === undefined || transition.guard === "" ? "" : ` [${transition.guard}]`;
  const action =
    transition.action === undefined || transition.action === "" ? "" : ` / ${transition.action}`;
  const label = `${event}${guard}${action}`.trim();

  return label === "" ? "" : ` : ${escapeStateText(label)}`;
}

export function toStateId(id: string): string {
  return id.replaceAll(/[^\p{L}\p{N}_]/gu, "_");
}

function escapeStateText(text: string): string {
  return toLineBreakTags(escapeHtmlTags(escapeMermaidText(text)));
}

function byOrder(left: { readonly order: number }, right: { readonly order: number }): number {
  return left.order - right.order;
}
