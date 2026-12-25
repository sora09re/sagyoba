import type { ReactNode } from "react";
import type { SequenceDiagram } from "../../../entities/flowchart";
import { toExtraLinesHeight } from "./sequence-canvas-geometry";
import { isAdditiveClick, type SequenceCanvasPointerHandlers } from "./sequence-message-types";
import { SequenceTextLines } from "./sequence-text-lines";

/**
 * メッセージの線と文字をまとめる。線か文字をクリックすると選び、ダブルクリックで文字を直す。
 * 端の丸（送信元・送信先を変えるドラッグ）は、選んだときかマウスを乗せたときだけ見せる。
 */
export function SequenceMessageFrame({
  children,
  className = "",
  handlers,
  isDotted,
  isSelected,
  label,
  labelAnchor = "middle",
  labelX,
  labelY,
  messageId,
  type,
}: {
  readonly children: ReactNode;
  readonly className?: string;
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly isDotted: boolean;
  readonly isSelected: boolean;
  readonly label: string;
  readonly labelAnchor?: "middle" | "start";
  readonly labelX: number;
  /** 最後の行の文字の下端。行が増えると、線から離れる上の向きへ伸ばす。 */
  readonly labelY: number;
  readonly messageId: string;
  readonly type: SequenceDiagram["messages"][number]["type"];
}) {
  const classNames = [
    "sequence-message",
    `sequence-message-${type}`,
    className,
    isDotted ? "sequence-message-dotted" : "",
    isSelected ? "is-selected" : "",
  ].filter((name) => name !== "");

  return (
    <g
      className={classNames.join(" ")}
      data-message-id={messageId}
      onClick={(event) => {
        event.stopPropagation();
        handlers.onSelect({ id: messageId, kind: "message" }, isAdditiveClick(event));
      }}
      onDoubleClick={(event) => {
        event.stopPropagation();
        handlers.onStartEditing({ id: messageId, kind: "message" });
      }}
      onPointerDown={(event) => {
        if (event.button === 0) {
          handlers.onBeginItemDrag(event, messageId);
        }
      }}
    >
      {children}
      <text className="sequence-message-label" textAnchor={labelAnchor}>
        <SequenceTextLines
          lines={label.split("\n")}
          x={labelX}
          y={labelY - toExtraLinesHeight(label)}
        />
      </text>
    </g>
  );
}
