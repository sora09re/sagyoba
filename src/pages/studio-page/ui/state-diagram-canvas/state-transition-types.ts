import type { StateBounds } from "../../../../entities/flowchart";
import type { Side } from "./state-transition-paths";

export type TransitionRouteInput = {
  readonly fromStateId: string;
  readonly id: string;
  readonly text: string;
  readonly toStateId: string;
};

export type TransitionRoutesInput = {
  readonly boundsById: ReadonlyMap<string, StateBounds>;
  /** 状態ごとに、それを含む複合状態（祖先）の ID。 */
  readonly ancestorIdsById: ReadonlyMap<string, readonly string[]>;
  readonly transitions: readonly TransitionRouteInput[];
};

export type Plan =
  | { readonly kind: "self"; readonly transition: TransitionRouteInput }
  | {
      readonly kind: "nested";
      readonly from: StateBounds;
      readonly to: StateBounds;
      readonly transition: TransitionRouteInput;
    }
  | {
      readonly fromSide: Side;
      readonly kind: "detour" | "straight";
      readonly toSide: Side;
      readonly transition: TransitionRouteInput;
    };
