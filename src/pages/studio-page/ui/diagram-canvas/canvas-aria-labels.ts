import { t } from "../../../../shared/lib/i18n";
import type { ReactFlowProps } from "@xyflow/react";

const directionLabel: Readonly<Record<string, string>> = {
  down: t("下"),
  left: t("左"),
  right: t("右"),
  up: t("上"),
};

/** React Flow が付ける、読み上げ用の名前と説明。 */
export const canvasAriaLabels: ReactFlowProps["ariaLabelConfig"] = {
  "controls.ariaLabel": t("表示の操作"),
  "controls.fitView.ariaLabel": t("全体を表示"),
  "controls.interactive.ariaLabel": t("キャンバスの操作を固定・解除"),
  "controls.zoomIn.ariaLabel": t("拡大"),
  "controls.zoomOut.ariaLabel": t("縮小"),
  "edge.a11yDescription.default": t(
    "Enter かスペースで線を選びます。Delete で削除、Escape で選択を外します。",
  ),
  "handle.ariaLabel": t("接続点"),
  "node.a11yDescription.ariaLiveMessage": ({ direction, x, y }) =>
    t(
      "選んだ要素を{0}へ動かしました。位置は x: {1}、y: {2} です。",
      directionLabel[direction] ?? direction,
      x,
      y,
    ),
  "node.a11yDescription.default": t(
    "Enter かスペースで選びます。Delete で削除、Escape で選択を外します。",
  ),
  "node.a11yDescription.keyboardDisabled": t(
    "Enter かスペースで選び、矢印キーで動かします。Delete で削除、Escape で選択を外します。",
  ),
};
