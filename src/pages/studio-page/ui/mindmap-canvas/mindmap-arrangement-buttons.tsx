import { ActionIcon, Tooltip } from "@mantine/core";
import { NodeToolbar, Position } from "@xyflow/react";
import type { MindmapArrangement } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";

const options = [
  {
    arrangement: "both",
    iconPath: "M9 9h6v6H9zM9 12H6M6 5v14M6 5H2M6 19H2M15 12h3M18 5v14M18 5h4M18 19h4",
    label: t("左右に広げる"),
  },
  {
    arrangement: "right",
    iconPath: "M3 9h6v6H3zM9 12h12M14 5v14M14 5h7M14 19h7",
    label: t("すべて右に並べる"),
  },
] as const satisfies readonly {
  readonly arrangement: MindmapArrangement;
  readonly iconPath: string;
  readonly label: string;
}[];

export function MindmapArrangementButtons({
  arrangement,
  onArrange,
  rootId,
}: {
  readonly arrangement: MindmapArrangement;
  readonly onArrange: (arrangement: MindmapArrangement) => void;
  readonly rootId: string;
}) {
  return (
    <NodeToolbar isVisible className="nopan" nodeId={rootId} offset={16} position={Position.Top}>
      <ActionIcon.Group aria-label={t("枝の並べ方")} data-prompt-obstacle>
        {options.map((option) => (
          <Tooltip key={option.arrangement} label={option.label}>
            <ActionIcon
              aria-label={option.label}
              aria-pressed={option.arrangement === arrangement}
              size="lg"
              variant={option.arrangement === arrangement ? "filled" : "default"}
              onClick={() => {
                onArrange(option.arrangement);
              }}
              onMouseDown={(event) => {
                event.preventDefault();
              }}
            >
              <svg
                aria-hidden="true"
                fill="none"
                height={20}
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                viewBox="0 0 24 24"
                width={20}
              >
                <path d={option.iconPath} />
              </svg>
            </ActionIcon>
          </Tooltip>
        ))}
      </ActionIcon.Group>
    </NodeToolbar>
  );
}
