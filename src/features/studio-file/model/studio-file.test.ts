import { expect, it } from "vite-plus/test";
import { sampleFlowchart } from "../../../entities/flowchart/model/sample-flowchart-fixture";
import { retitleStudioFile } from "./studio-file";

it("renames a diagram", () => {
  expect(retitleStudioFile(sampleFlowchart, "注文システム").title).toBe("注文システム");
});
