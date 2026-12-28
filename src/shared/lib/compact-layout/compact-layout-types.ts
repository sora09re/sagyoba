/** 横や縦に長くなりすぎない並べ方（compact-layout）で使う型。 */

export type CompactDirection = "BT" | "LR" | "RL" | "TB";

/** 箱の中のノード。位置は箱の左上からの、ノードの左上。 */
type CompactLeaf = {
  readonly height: number;
  readonly id: string;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

export type CompactBox = {
  readonly height: number;
  readonly id: string;
  /** 枠の中のノード。無ければ箱そのものをノードとみなす。案の良し悪しは、このノードどうしの線で測る。 */
  readonly leaves?: readonly CompactLeaf[];
  /** 箱に入っている要素の数（枠なら中のノードの数）。小さい図かどうかの判定に使う。 */
  readonly weight?: number;
  readonly width: number;
};

export type CompactEdge = {
  /** 流れに逆らって戻る線。段を決めるときに数えない。 */
  readonly backward?: boolean;
  readonly id: string;
  readonly labelHeight: number;
  readonly labelWidth: number;
  readonly source: string;
  readonly target: string;
};

export type CompactOptions = {
  readonly direction: CompactDirection;
  readonly edgesep: number;
  readonly nodesep: number;
  readonly ranksep: number;
  /** 箱の中のノードどうしの線。無ければ edges で測る。 */
  readonly leafEdges?: readonly Pick<CompactEdge, "source" | "target">[];
  /** 中の要素がこれより少ない並びは、書かれた向きのまま並べる。既定は minBoxesToReshape。 */
  readonly minWeight?: number;
  /** 縦横を入れ替えた向きも試すか。 */
  readonly rotatable: boolean;
  /** 層を何段かに折り返す案も試すか。 */
  readonly wrappable: boolean;
};

export type Point = { readonly x: number; readonly y: number };
