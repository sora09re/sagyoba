import { toLayerImageSource } from "./diagram-canvas/diagram-image-export";

/** 画像の範囲は描いた要素（参加者、生存線、メッセージ、枠、ノート）で決め、余白の背景は入れない。 */
export const sequenceImageItems = [".sequence-diagram-scroll-content > svg > g"];

export const sequenceImageExcludes = [
  ".sequence-pinned-header",
  ".sequence-inline-control",
  ".sequence-message-endpoint",
  ".sequence-drop-hint",
];

export function toSequenceImageSource(layer: HTMLElement | null) {
  return toLayerImageSource(layer, { excludes: sequenceImageExcludes, items: sequenceImageItems });
}
