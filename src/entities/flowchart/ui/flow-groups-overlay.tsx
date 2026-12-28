import { t } from "../../../shared/lib/i18n";
import { ViewportPortal } from "@xyflow/react";
import { use, useEffect, useRef, useState } from "react";
import { getGroupNotation, type FlowchartGroupNotation } from "../model/flowchart-node-kinds";
import { getGroupTypeLabel, toGroupInstancesLabel } from "../model/c4-labels";
import type { FlowchartDiagram, FlowchartGroup } from "../model/types";
import { handleInlineTextareaKeyDown } from "../../../shared/lib/keyboard";
import { LabelTextarea, toLineCount } from "../../../shared/ui/inputs";
import { FlowChangeHighlightContext } from "./flow-change-highlight-context";
import { toGroupBoundsList } from "./flow-group-layout";
import type { GroupOverlayActions } from "./use-canvas-groups";

type FlowGroupsOverlayProps = {
  readonly diagram: FlowchartDiagram;
  readonly dropTargetGroupId: string | undefined;
  /** false のときは、タイトルを編集できない。 */
  readonly editable: boolean;
  readonly editingGroupId: string | undefined;
  readonly groupActions: GroupOverlayActions;
  readonly selectedGroupId: string | undefined;
};

export function FlowGroupsOverlay({
  diagram,
  dropTargetGroupId,
  editable,
  editingGroupId,
  groupActions,
  selectedGroupId,
}: FlowGroupsOverlayProps) {
  const boundsList = toGroupBoundsList(diagram);
  const changedGroupIds = use(FlowChangeHighlightContext).groupIds;
  const groupElements = boundsList.flatMap((bounds) => {
    const group = diagram.groups?.find((candidate) => candidate.id === bounds.groupId);

    if (group === undefined) {
      return [];
    }

    const instancesLabel = toGroupInstancesLabel(group, diagram.mode);

    return [
      <div
        key={group.id}
        className={toGroupClassName({
          isDropTarget: group.id === dropTargetGroupId,
          isFileChanged: changedGroupIds.includes(group.id),
          isSelected: group.id === selectedGroupId,
          notation: getGroupNotation(group, diagram.mode),
        })}
        data-group-id={group.id}
        style={{
          height: bounds.height,
          transform: `translate(${bounds.x}px, ${bounds.y}px)`,
          width: bounds.width,
        }}
      >
        {group.id === editingGroupId ? (
          <GroupLabelEditor actions={groupActions} group={group} />
        ) : (
          <GroupLabel
            actions={groupActions}
            editable={editable}
            typeLabel={getGroupTypeLabel(group, diagram.groups ?? [], diagram.mode)}
            group={group}
            selected={group.id === selectedGroupId}
          />
        )}
        {instancesLabel !== undefined && (
          // c4model.com の見本と同じく、台数（「x1..10」）を枠の右下に書く。
          <span aria-label={t("台数 {0}", instancesLabel)} className="flow-group-instances">
            {instancesLabel}
          </span>
        )}
      </div>,
    ];
  });

  return <ViewportPortal>{groupElements}</ViewportPortal>;
}

function GroupLabel({
  actions,
  editable,
  group,
  selected,
  typeLabel,
}: {
  readonly actions: GroupOverlayActions;
  readonly editable: boolean;
  readonly typeLabel: string | undefined;
  readonly group: FlowchartGroup;
  readonly selected: boolean;
}) {
  return (
    <button
      aria-label={t("グループ「{0}」", group.label)}
      aria-pressed={selected}
      className="flow-group-label nodrag nopan"
      title={editable ? t("クリックで選択、ダブルクリックでタイトルを編集") : undefined}
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        actions.onSelectGroup(group.id);
      }}
      onDoubleClick={(event) => {
        event.stopPropagation();
        if (editable) actions.onBeginEditGroup(group.id);
      }}
    >
      {group.label}
      {typeLabel !== undefined && <span className="flow-group-boundary-label">[{typeLabel}]</span>}
    </button>
  );
}

function GroupLabelEditor({
  actions,
  group,
}: {
  readonly actions: GroupOverlayActions;
  readonly group: FlowchartGroup;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [lineCount, setLineCount] = useState(() => toLineCount(group.label));

  useEffect(() => {
    textareaRef.current?.focus();
    textareaRef.current?.select();
  }, []);

  return (
    <LabelTextarea
      ref={textareaRef}
      aria-label={t("グループのタイトル")}
      className="flow-group-label flow-group-label-input nodrag nopan"
      defaultValue={group.label}
      lineCount={lineCount}
      size={Math.max(8, ...group.label.split("\n").map((line) => line.length + 2))}
      onBlur={(event) => {
        actions.onCommitGroupLabel(group.id, event.currentTarget.value);
      }}
      onChange={(event) => {
        setLineCount(toLineCount(event.currentTarget.value));
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        handleInlineTextareaKeyDown(event);
      }}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
    />
  );
}

/** C4 の枠の線は、枠が表すものに合わせる（境界は破線、デプロイメントノードは実線、範囲のグループは点線）。 */
const groupNotationClassNames = {
  boundary: "flow-group-boundary",
  "deployment-node": "flow-group-deployment-node",
  group: "flow-group-scope",
} as const satisfies Record<FlowchartGroupNotation, string>;

function toGroupClassName({
  isDropTarget,
  isFileChanged,
  isSelected,
  notation,
}: {
  readonly isDropTarget: boolean;
  readonly isFileChanged: boolean;
  readonly isSelected: boolean;
  readonly notation: FlowchartGroupNotation | undefined;
}): string {
  return [
    "flow-group",
    "flow-group-overlay",
    notation === undefined ? "" : groupNotationClassNames[notation],
    isDropTarget ? "flow-group-drop-target" : "",
    isFileChanged ? "flow-file-changed" : "",
    isSelected ? "flow-group-selected" : "",
  ]
    .filter((className) => className !== "")
    .join(" ");
}
