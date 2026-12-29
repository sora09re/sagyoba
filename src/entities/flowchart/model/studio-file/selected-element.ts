export type SelectedElement =
  | {
      readonly id: string;
      readonly type: "edge";
    }
  | {
      readonly id: string;
      readonly type: "node";
    };
