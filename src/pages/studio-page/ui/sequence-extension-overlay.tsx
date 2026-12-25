import { t } from "../../../shared/lib/i18n";
import type { MouseEvent, ReactNode } from "react";
import type { SequenceExtension } from "../../../entities/flowchart";
import {
  participantCenterX,
  rowBottomY,
  rowTopY,
  type SequenceCanvasMetrics,
} from "./sequence-canvas-geometry";
import type { SequenceTimelineLayout } from "./sequence-canvas-timeline";
import { fragmentTabFrameInset, toFragmentTabHeight } from "./sequence-fragment-geometry";
import type { SequenceFragmentBox } from "./sequence-fragment-layout";
import {
  isAdditiveClick,
  isSameSelection,
  type SequenceCanvasPointerHandlers,
  type SequenceCanvasSelection,
} from "./sequence-message-types";
import { SequenceNoteShape } from "./sequence-note-overlay";
import { SequenceTextLines } from "./sequence-text-lines";

type SequenceExtensionOverlayProps = {
  readonly dropTargetId: string | undefined;
  readonly extensions: readonly SequenceExtension[];
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly metrics: SequenceCanvasMetrics;
  readonly participants: readonly { readonly id: string }[];
  readonly selection: readonly SequenceCanvasSelection[];
  readonly timelineLayout: SequenceTimelineLayout;
};

/** 枠は外側から先に描き、内側の枠を上に重ねる。ノートと活性化は枠の上に描く。 */
export function SequenceFragmentLayer({
  dropTargetId,
  handlers,
  metrics,
  selection,
}: Pick<SequenceExtensionOverlayProps, "dropTargetId" | "handlers" | "metrics" | "selection">) {
  const boxes = [...metrics.fragmentBoxById.values()].toSorted(
    (left, right) => left.depth - right.depth,
  );

  return (
    <g className="sequence-fragment-layer">
      {boxes.map((box) => (
        <SequenceFragmentShape
          box={box}
          handlers={handlers}
          isDropTarget={dropTargetId === box.id}
          isSelected={isSameSelection(selection, "fragment", box.id)}
          key={box.id}
        />
      ))}
    </g>
  );
}

export function SequenceExtensionOverlay({
  extensions,
  handlers,
  metrics,
  participants,
  selection,
  timelineLayout,
}: Omit<SequenceExtensionOverlayProps, "dropTargetId">) {
  const participantIndexById = new Map(
    participants.map((participant, index) => [participant.id, index]),
  );

  return (
    <g className="sequence-extension-overlay">
      {extensions.map((extension) => {
        if (extension.kind === "note") {
          return (
            <SequenceNoteShape
              extension={extension}
              handlers={handlers}
              isSelected={isSameSelection(selection, "note", extension.id)}
              key={extension.id}
              metrics={metrics}
            />
          );
        }

        return extension.kind === "activation" ? (
          <SequenceActivationShape
            extension={extension}
            key={extension.id}
            metrics={metrics}
            participantIndex={participantIndexById.get(extension.participantId) ?? 0}
            timelineLayout={timelineLayout}
          />
        ) : undefined;
      })}
    </g>
  );
}

function SequenceFragmentShape({
  box,
  handlers,
  isDropTarget,
  isSelected,
}: {
  readonly box: SequenceFragmentBox;
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly isDropTarget: boolean;
  readonly isSelected: boolean;
}) {
  const select = (event: MouseEvent) => {
    event.stopPropagation();
    handlers.onSelect({ id: box.id, kind: "fragment" }, isAdditiveClick(event));
  };
  const classNames = [
    "sequence-fragment",
    `sequence-fragment-${box.kind}`,
    isSelected ? "is-selected" : "",
    isDropTarget ? "is-drop-target" : "",
  ].filter((name) => name !== "");

  return (
    <g className={classNames.join(" ")} data-fragment-id={box.id}>
      <rect
        className="sequence-fragment-frame"
        height={box.height}
        rx={8}
        width={box.width}
        x={box.x}
        y={box.y}
      />
      <rect
        aria-label={t("枠「{0}」の線（クリックで選ぶ）", box.tabLabel)}
        className="sequence-fragment-hit"
        height={box.height}
        rx={8}
        width={box.width}
        x={box.x}
        y={box.y}
        onClick={select}
      />
      <FragmentTab box={box} handlers={handlers} onSelect={select} />
      {box.branches.map((branch) => (
        <FragmentBranch
          box={box}
          branch={branch}
          handlers={handlers}
          key={branch.branchId}
          onSelect={select}
        />
      ))}
    </g>
  );
}

/** 枠の見出し。ドラッグで枠ごと動かし、ダブルクリックで条件を直す。 */
function FragmentTab({
  box,
  handlers,
  onSelect,
}: {
  readonly box: SequenceFragmentBox;
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly onSelect: (event: MouseEvent) => void;
}) {
  const tabX = box.x + fragmentTabFrameInset;
  const tabY = box.y + fragmentTabFrameInset;
  const tabHeight = toFragmentTabHeight(box.tabLabel);

  return (
    <g
      className="sequence-fragment-tab"
      onClick={onSelect}
      onDoubleClick={(event) => {
        event.stopPropagation();
        handlers.onStartEditing({ id: box.id, kind: "fragment" });
      }}
      onPointerDown={(event) => {
        if (event.button === 0) {
          handlers.onBeginItemDrag(event, box.id);
        }
      }}
    >
      <title>{t("枠「{0}」（ドラッグで動かす・ダブルクリックで条件を直す）", box.tabLabel)}</title>
      <path
        d={`M ${tabX} ${tabY + tabHeight} H ${tabX + box.tabWidth - 14} L ${tabX + box.tabWidth} ${tabY} H ${tabX} Z`}
      />
      <text>
        <SequenceTextLines lines={box.tabLabel.split("\n")} x={tabX + 12} y={tabY + 20} />
      </text>
    </g>
  );
}

/** else・and・option の区切りの線と文字。文字はダブルクリックで直す。 */
function FragmentBranch({
  box,
  branch,
  handlers,
  onSelect,
}: {
  readonly box: SequenceFragmentBox;
  readonly branch: SequenceFragmentBox["branches"][number];
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly onSelect: (event: MouseEvent) => void;
}) {
  return (
    <g className="sequence-fragment-branch">
      <line x1={box.x} x2={box.x + box.width} y1={branch.y} y2={branch.y} />
      <text
        className="sequence-fragment-branch-label"
        data-branch-id={branch.branchId}
        onClick={onSelect}
        onDoubleClick={(event) => {
          event.stopPropagation();
          handlers.onStartEditing({ branchId: branch.branchId, id: box.id, kind: "fragment" });
        }}
      >
        <SequenceTextLines
          lines={`[${branch.label}]`.split("\n")}
          x={box.x + 12}
          y={branch.y + 22}
        />
      </text>
    </g>
  );
}

function SequenceActivationShape({
  extension,
  metrics,
  participantIndex,
  timelineLayout,
}: {
  readonly extension: SequenceExtension;
  readonly metrics: SequenceCanvasMetrics;
  readonly participantIndex: number;
  readonly timelineLayout: SequenceTimelineLayout;
}): ReactNode {
  const rows = timelineLayout.containers.get(extension.id);
  const width = 12;
  const x = participantCenterX(metrics, participantIndex) - width / 2;
  const y = rowTopY(metrics, rows?.contentFirstRow ?? 0) + 14;
  const height = Math.max(48, rowBottomY(metrics, rows?.contentLastRow ?? 0) - y - 8);

  return rows === undefined ? undefined : (
    <g className="sequence-activation">
      <rect height={height} rx={3} width={width} x={x} y={y} />
    </g>
  );
}
