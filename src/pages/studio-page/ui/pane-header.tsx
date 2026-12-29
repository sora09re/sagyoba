import { ActionIcon, Tooltip } from "@mantine/core";
import { ArrowLeftRight, X } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { t } from "../../../shared/lib/i18n";
import type { FileTrailSteps } from "../model/workspace/use-file-trail";
import { EditableTitle } from "../../../shared/ui/controls";
import { FileTrailButtons } from "./file-list/file-trail-buttons";
import "./pane-header.css";

export type PaneHeaderProps = {
  /** 並べていないときに右端へ出す、右に新規作成するボタン。 */
  readonly createInSide?: ReactNode;
  /** 狭い画面で左端に出す、メニューを開くボタン。 */
  readonly menuButton?: ReactNode;
  readonly name: "main" | "side";
  /** これを閉じて並べるのをやめ、もう片方だけを開いたままにする。並べていなければ undefined。 */
  readonly onClose: (() => void) | undefined;
  readonly onRename: (title: string) => void;
  /** 左右を入れ替える。2つの間に1つだけ出すので、右のものでは undefined。 */
  readonly onSwap?: (() => void) | undefined;
  /** 元のファイルの中身を見るボタン。 */
  readonly sourceButton?: ReactNode;
  readonly title: string;
  /** 前に開いていたファイルとの行き来。左のものだけにある。 */
  readonly trail?: FileTrailSteps;
};

/** 画面の上の帯。左から、行き来のボタン、名前、中身ごとのボタン、並べ方のボタン。 */
export function PaneHeader({
  createInSide,
  menuButton,
  name,
  onClose,
  onRename,
  onSwap,
  sourceButton,
  title,
  toolsRef,
  trail,
}: PaneHeaderProps & { readonly toolsRef: Ref<HTMLDivElement> }) {
  return (
    <header className="canvas-pane-header">
      {menuButton}
      {trail !== undefined && (
        <div className="canvas-pane-trail">
          <FileTrailButtons {...trail} />
        </div>
      )}
      <h2 className="canvas-pane-title">
        <EditableTitle key={title} title={title} onRename={onRename} />
      </h2>
      <div ref={toolsRef} className="canvas-pane-tools" />
      <div className="canvas-pane-layout">
        {sourceButton}
        {createInSide}
        {onSwap !== undefined && (
          <Tooltip label={t("左右を入れ替える")}>
            <ActionIcon
              aria-label={t("左右を入れ替える")}
              color="gray"
              size="md"
              variant="subtle"
              onClick={onSwap}
            >
              <ArrowLeftRight size={16} />
            </ActionIcon>
          </Tooltip>
        )}
        {onClose !== undefined && (
          <ActionIcon
            aria-label={
              name === "main" ? t("左の「{0}」を閉じる", title) : t("右の「{0}」を閉じる", title)
            }
            color="gray"
            size="md"
            variant="subtle"
            onClick={onClose}
          >
            <X size={16} />
          </ActionIcon>
        )}
      </div>
    </header>
  );
}
