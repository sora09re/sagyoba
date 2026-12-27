import { readFileSync } from "node:fs";
import path from "node:path";
import { load } from "js-yaml";
import { expect, test } from "vite-plus/test";
import { z } from "zod";

const root = path.resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf-8");

const { scripts } = z
  .object({ scripts: z.record(z.string(), z.string()) })
  .parse(JSON.parse(read("package.json")));

const WorkflowSchema = z.object({
  jobs: z.record(
    z.string(),
    z.object({ steps: z.array(z.object({ run: z.string().optional() })) }),
  ),
});

/** 候補を出すだけで、合否を決めない。 */
const reportOnly = ["check:similarity", "check:similarity:types"];

test.for(["ci.yml", "release.yml"])("%s は、手元と同じ check:quality だけで検査する", (name) => {
  expect(
    readVpCommands(name),
    "検査は、ここに並べずに package.json の check:quality に足してください。",
  ).toEqual(["vp install", "vp run check:quality"]);
});

test("check: で始まる検査は、どれも check:quality で動く", () => {
  expect(findUnusedChecks(), "package.json の check:quality に足してください。").toEqual(
    reportOnly,
  );
});

function readVpCommands(name: string): readonly string[] {
  const { jobs } = WorkflowSchema.parse(load(read(`.github/workflows/${name}`)));
  return Object.values(jobs)
    .flatMap(({ steps }) => steps.flatMap(({ run }) => run?.split("\n") ?? []))
    .filter((command) => command.startsWith("vp "));
}

function findUnusedChecks(): readonly string[] {
  const steps = scripts["check:quality"]?.split(" && ");
  return Object.keys(scripts).filter(
    (name) =>
      name.startsWith("check:") && name !== "check:quality" && !steps?.includes(`vp run ${name}`),
  );
}
