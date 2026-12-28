import { isSequenceFragment } from "../model/sequence-extension";
import { resolveSequenceFragmentKind } from "../model/sequence-fragment-kinds";
import type {
  SequenceDiagram,
  SequenceExtension,
  SequenceFragment,
} from "../model/sequence-diagram-types";
import { type SequenceTreeNode, toSequenceFragmentBranches } from "../model/sequence-fragment-tree";
import type { SequenceFragmentBox } from "./sequence-canvas-geometry";
import type { SequenceContainerRows } from "./sequence-canvas-timeline";
import { fragmentTabFrameInset, toFragmentTabWidth } from "./sequence-fragment-geometry";

export type { SequenceFragmentBox } from "./sequence-canvas-geometry";

type Span = { readonly left: number; readonly right: number };

const contentPadding = 36;
const nestedPadding = 14;
const frameTopInset = 4;
const frameBottomInset = 4;

export type FragmentSpanContext = {
  readonly messageSpan: (message: SequenceDiagram["messages"][number]) => Span;
  readonly noteSpan: (noteId: string) => Span | undefined;
  readonly participantX: (participantId: string) => number;
};

export function toFragmentSpans(
  tree: readonly SequenceTreeNode[],
  context: FragmentSpanContext,
): ReadonlyMap<string, Span> {
  const spans = new Map<string, Span>();
  const visit = (node: SequenceTreeNode): Span | undefined => {
    if (node.type === "message") {
      return context.messageSpan(node.item);
    }

    if (node.type === "note") {
      return context.noteSpan(node.id);
    }

    const childSpans = node.sections.flatMap((section) =>
      section.children.flatMap((child) => {
        const span = visit(child);

        return span === undefined ? [] : [{ child, span }];
      }),
    );

    if (node.item.kind === "activation") {
      return union(childSpans.map((entry) => entry.span));
    }

    const span = toFrameSpan(node.item, childSpans, context);

    spans.set(node.id, span);

    return span;
  };

  tree.forEach((node) => {
    visit(node);
  });

  return spans;
}

function toFrameSpan(
  fragment: SequenceFragment,
  childSpans: readonly { readonly child: SequenceTreeNode; readonly span: Span }[],
  context: FragmentSpanContext,
): Span {
  const padded = childSpans.map(({ child, span }) => {
    const padding =
      child.type === "container" && child.item.kind !== "activation"
        ? nestedPadding
        : contentPadding;

    return { left: span.left - padding, right: span.right + padding };
  });
  const fallbackX = [
    context.participantX(fragment.participantId),
    context.participantX(fragment.secondParticipantId ?? fragment.participantId),
  ];
  const span = union(padded) ?? {
    left: Math.min(...fallbackX) - contentPadding * 2,
    right: Math.max(...fallbackX) + contentPadding * 2,
  };
  const minWidth =
    toFragmentTabWidth(toFragmentTabLabel(fragment), Number.POSITIVE_INFINITY) +
    fragmentTabFrameInset * 2 +
    24;

  return span.right - span.left >= minWidth ? span : { ...span, right: span.left + minWidth };
}

function union(spans: readonly Span[]): Span | undefined {
  return spans.length === 0
    ? undefined
    : {
        left: Math.min(...spans.map((span) => span.left)),
        right: Math.max(...spans.map((span) => span.right)),
      };
}

export function toFragmentTabLabel(fragment: SequenceFragment): string {
  const { keyword } = resolveSequenceFragmentKind(fragment.kind);

  return fragment.label.trim() === "" ? keyword : `${keyword} ${fragment.label}`;
}

export function toFragmentBoxes({
  containers,
  extensions,
  offset,
  rowBottom,
  rowTop,
  spans,
}: {
  readonly containers: ReadonlyMap<string, SequenceContainerRows>;
  readonly extensions: readonly SequenceExtension[];
  readonly offset: number;
  readonly rowBottom: (row: number) => number;
  readonly rowTop: (row: number) => number;
  readonly spans: ReadonlyMap<string, Span>;
}): ReadonlyMap<string, SequenceFragmentBox> {
  const boxes = new Map<string, SequenceFragmentBox>();

  extensions
    .filter((extension) => isSequenceFragment(extension))
    .forEach((fragment) => {
      const rows = containers.get(fragment.id);
      const span = spans.get(fragment.id);

      if (rows === undefined || span === undefined) {
        return;
      }

      const y = rowTop(rows.startRow) + frameTopInset;
      const width = span.right - span.left;
      const tabLabel = toFragmentTabLabel(fragment);
      const labelById = new Map(
        toSequenceFragmentBranches(fragment).map((branch) => [branch.id, branch.label]),
      );

      boxes.set(fragment.id, {
        branches: rows.branchRows.map((branch) => ({
          branchId: branch.branchId,
          label: labelById.get(branch.branchId) ?? "",
          y: rowTop(branch.row) + 4,
        })),
        depth: rows.depth,
        height: rowBottom(rows.endRow) - frameBottomInset - y,
        id: fragment.id,
        kind: fragment.kind,
        label: fragment.label,
        tabLabel,
        tabWidth: toFragmentTabWidth(tabLabel, width),
        width,
        x: span.left + offset,
        y,
      });
    });

  return boxes;
}
