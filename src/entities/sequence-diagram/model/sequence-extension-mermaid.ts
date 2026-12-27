import { resolveSequenceFragmentKind } from "./sequence-fragment-kinds";
import { toSequenceFragmentBranches, type SequenceTreeNode } from "./sequence-fragment-tree";
import { escapeSequenceText, toSequenceTextId } from "./sequence-mermaid-text";
import type {
  SequenceActivation,
  SequenceFragment,
  SequenceMessage,
  SequenceNote,
} from "./sequence-diagram-types";

type RenderMessageLine = (message: SequenceMessage) => string;

/** 木を、Mermaid の行にする。枠の中は、深さに合わせて字下げする。 */
export function toSequenceTreeLines(
  nodes: readonly SequenceTreeNode[],
  renderMessageLine: RenderMessageLine,
  depth = 1,
): readonly string[] {
  const indent = "  ".repeat(depth);

  return nodes.flatMap((node) => {
    if (node.type === "message") {
      return [`${indent}${renderMessageLine(node.item)}`];
    }

    if (node.type === "note") {
      return [`${indent}${toNoteLine(node.item)}`];
    }

    return toContainerLines(node, renderMessageLine, depth);
  });
}

/** 枠の始まりと区切りの行。中のものは含めない。 */
export function toContainerHeaderLines(
  extension: SequenceActivation | SequenceFragment,
): readonly string[] {
  if (extension.kind === "activation") {
    return [`activate ${toSequenceTextId(extension.participantId)}`];
  }
  const kind = resolveSequenceFragmentKind(extension.kind);
  return [
    withText(kind.keyword, extension.label),
    ...toSequenceFragmentBranches(extension).map((branch) =>
      withText(kind.branchKeyword ?? "else", branch.label),
    ),
  ];
}

function toContainerLines(
  node: Extract<SequenceTreeNode, { type: "container" }>,
  renderMessageLine: RenderMessageLine,
  depth: number,
): readonly string[] {
  const indent = "  ".repeat(depth);
  const extension = node.item;
  const [main, ...branches] = node.sections;
  const toBody = (children: readonly SequenceTreeNode[]) =>
    toSequenceTreeLines(children, renderMessageLine, depth + 1);
  const mainBody = toBody(main?.children ?? []);

  if (extension.kind === "activation") {
    const participant = toSequenceTextId(extension.participantId);

    return [`${indent}activate ${participant}`, ...mainBody, `${indent}deactivate ${participant}`];
  }

  const kind = resolveSequenceFragmentKind(extension.kind);

  return [
    `${indent}${withText(kind.keyword, extension.label)}`,
    ...mainBody,
    ...branches.flatMap((branch) =>
      toBranchLines(`${indent}${withText(kind.branchKeyword ?? "else", branch.label)}`, () =>
        toBody(branch.children),
      ),
    ),
    `${indent}end`,
  ];
}

function toBranchLines(header: string, toBody: () => readonly string[]): readonly string[] {
  return [header, ...toBody()];
}

function withText(keyword: string, text: string): string {
  const escaped = escapeSequenceText(text).trim();

  return escaped === "" ? keyword : `${keyword} ${escaped}`;
}

export function toNoteLine(extension: SequenceNote): string {
  const participant = toSequenceTextId(extension.participantId);
  const secondParticipant = toSequenceTextId(
    extension.secondParticipantId ?? extension.participantId,
  );
  const participants =
    extension.notePlacement === "over" || extension.notePlacement === undefined
      ? `${participant},${secondParticipant}`
      : participant;

  return `Note ${toNotePlacement(extension)} ${participants}: ${escapeSequenceText(extension.label)}`;
}

function toNotePlacement(extension: SequenceNote): string {
  if (extension.notePlacement === "left-of") {
    return "left of";
  }

  if (extension.notePlacement === "right-of") {
    return "right of";
  }

  return "over";
}
