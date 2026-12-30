#!/usr/bin/env node
/** 本物の Sagyoba を、使い捨てのフォルダとブラウザで動かして確かめる。使い方は ../SKILL.md にある。 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { cp, mkdir, readdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { fakeAi, seeds } from "./fixtures.ts";
import {
  builtFiles,
  cliPath,
  isBuildFresh,
  toEnvironment,
  toPlaces,
  type Places,
} from "./places.ts";
import { isOurs, startBrowser, startProcess, stopProcess, until, withPage } from "./processes.ts";

const RunSchema = z.object({
  browserPid: z.number(),
  debugPort: z.number(),
  serverPid: z.number(),
  startedAt: z.number(),
  url: z.string(),
});
type Run = z.infer<typeof RunSchema>;
/** 標準入力から読んだ操作。 */
const StepSchema = z.object({
  default: z.custom<(tools: object) => Promise<void>>((value) => typeof value === "function"),
});
type Check = readonly [label: string, isGood: boolean];

const usage = `Usage: control-sagyoba.ts <command> <run> ...
  launch <run> [--empty]     Start a server and a browser. --empty: first run, with the tutorials
  doctor <run>               Read-only: is this instance worth driving?
  drive <run> <step> < file  Run Playwright steps from stdin against the open page
  cli <run> <arguments...>   Run the sagyoba command. @dir stands for the folder of the run
  cleanup <run>              Stop what launch started, and keep the evidence
`;
const say = (text: string) => process.stdout.write(`${text}\n`);

async function findRoot(run: string | undefined) {
  if (run === undefined || !/^[\w-]+$/u.test(run)) {
    throw new Error(`Give a run name of letters, digits, "-" and "_".\n${usage}`);
  }
  return path.join(await realpath(os.tmpdir()), "sagyoba-verify", run);
}

async function readRun({ record, root }: Places): Promise<Run> {
  if (!existsSync(record)) throw new Error(`No running instance in ${root}. Launch it first.`);
  return RunSchema.parse(JSON.parse(await readFile(record, "utf8")));
}

async function prepareFolders(places: Places, isEmpty: boolean) {
  await mkdir(path.dirname(places.root), { recursive: true });
  // 同じ名前の前の証拠に混ぜないよう、すでにあれば失敗させる。
  await mkdir(places.root).catch(() => {
    throw new Error(`${places.root} already exists. Use another run name.`);
  });
  const { bin, config, diagrams, evidence, profile, project } = places;
  await Promise.all([bin, config, diagrams, evidence, profile, project].map((name) => mkdir(name)));
  await Promise.all(
    Object.entries(fakeAi).map(([name, text]) =>
      writeFile(path.join(bin, name), text, { mode: 0o755 }),
    ),
  );
  if (isEmpty) return;
  await Promise.all(
    Object.entries(seeds).map(([name, text]) => writeFile(path.join(diagrams, name), text)),
  );
}

async function startBoth(places: Places, started: number[]): Promise<Run> {
  const serverPid = startProcess(
    process.execPath,
    [cliPath, places.diagrams, "--port", "0", "--no-open"],
    { log: "server.log", places },
  );
  started.push(serverPid);
  const log = path.join(places.evidence, "server.log");
  const url = await until(
    "the server prints its URL (see evidence/server.log)",
    () => /http:\/\/127\.0\.0\.1:\d+\/#key=[\w-]{43}/u.exec(readFileSync(log, "utf8"))?.[0],
  );
  const browserPid = startBrowser(places);
  started.push(browserPid);
  const portFile = path.join(places.profile, "DevToolsActivePort");
  const debugPort = await until("the browser opens its debug port (see evidence/browser.log)", () =>
    existsSync(portFile) ? Number(readFileSync(portFile, "utf8").split("\n")[0]) : undefined,
  );
  return { browserPid, debugPort, serverPid, startedAt: Date.now(), url };
}

async function launch(places: Places, args: readonly string[]) {
  if (!isBuildFresh()) {
    throw new Error("dist/ or dist-cli/ is missing or older than the sources. Build first.");
  }
  await prepareFolders(places, args.includes("--empty"));
  const started: number[] = [];
  try {
    const run = await startBoth(places, started);
    await withPage(run.debugPort, async (page) => {
      await page.goto(run.url);
      await page.getByRole("button", { exact: true, name: "AI を接続" }).waitFor();
      await page.locator(".diagram-list-item[data-file]").first().waitFor();
    });
    await writeFile(places.record, JSON.stringify(run));
    say(`ready: ${run.url}\nfiles: ${places.diagrams}\nevidence: ${places.evidence}`);
  } catch (error) {
    await Promise.all(started.map((pid) => stopProcess(pid, "SIGTERM", places.root)));
    throw error;
  }
}

async function checkPage(run: Run): Promise<readonly Check[]> {
  try {
    return await withPage(run.debugPort, async (page) => {
      const alerts = await page.getByRole("alert").allTextContents();
      const language = await page.evaluate(() => navigator.language);
      return [
        ["browser shows this server", page.url().startsWith(new URL(run.url).origin)],
        [`no alert on the page${alerts.map((text) => `: ${text}`).join("")}`, alerts.length === 0],
        [`page language is ja (${language})`, language.startsWith("ja")],
      ];
    });
  } catch (error) {
    return [[`browser can be reached: ${String(error)}`, false]];
  }
}

async function doctor(places: Places) {
  const run = await readRun(places);
  const isServing = await fetch(new URL(run.url).origin).then(
    async (response) => response.ok && (await response.text()).includes("sagyoba"),
    () => false,
  );
  const checks: readonly Check[] = [
    ["build is newer than the sources", isBuildFresh()],
    [
      "server was started from this build",
      builtFiles.every((file) => existsSync(file) && statSync(file).mtimeMs < run.startedAt),
    ],
    [`server process ${run.serverPid} is ours`, isOurs(run.serverPid, places.root)],
    [`browser process ${run.browserPid} is ours`, isOurs(run.browserPid, places.root)],
    ["server answers with Sagyoba", isServing],
    ...(await checkPage(run)),
  ];
  for (const [label, isGood] of checks) say(`${isGood ? "ok" : "BAD"}: ${label}`);
  if (checks.some(([, isGood]) => !isGood)) process.exitCode = 1;
}

/** 操作の順が分かるように、証拠のファイルに番号を付ける。 */
const nextStep = async ({ evidence }: Places, name: string) => {
  const steps = (await readdir(evidence)).filter((file) => /^\d+-[\w-]+\.(?:mjs|txt)$/u.test(file));
  return `${String(steps.length + 1).padStart(2, "0")}-${name}`;
};

async function drive(places: Places, [name]: readonly string[]) {
  if (name === undefined || !/^[\w-]+$/u.test(name)) throw new Error(usage);
  const run = await readRun(places);
  const step = await nextStep(places, name);
  const file = path.join(places.evidence, `${step}.mjs`);
  const lines: string[] = [];
  const log = (text: unknown) => {
    const line = typeof text === "string" ? text : JSON.stringify(text);
    lines.push(line);
    say(line);
  };
  await writeFile(
    file,
    `import assert from "node:assert/strict";
import { appendFile, readFile, readdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
export default async ({ page, dir, until, shoot, log }) => {
const read = (name) => readFile(path.join(dir, name), "utf8");
${readFileSync(0, "utf8")}
};
`,
  );
  const { default: work } = StepSchema.parse(await import(pathToFileURL(file).href));
  try {
    await withPage(run.debugPort, async (page) => {
      const shoot = async (label: string) => {
        const target = path.join(places.evidence, `${step}-${label}`);
        await page.screenshot({ path: `${target}.png` });
        await writeFile(`${target}.aria.txt`, await page.locator("body").ariaSnapshot());
        log(`shot: ${target}.png`);
      };
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.setDefaultTimeout(10_000);
      try {
        await work({
          dir: places.diagrams,
          log,
          page,
          shoot,
          until: async (label: string, check: () => Promise<boolean> | boolean) => {
            await until(label, check);
            log(`ok: ${label}`);
          },
        });
      } catch (error) {
        await shoot("failure");
        throw error;
      }
      if (errors.length > 0) throw new Error(`Errors on the page:\n${errors.join("\n")}`);
    });
    log(`passed: ${step}`);
  } catch (error) {
    log(`FAILED: ${step}\n${String(error)}`);
    process.exitCode = 1;
  } finally {
    await writeFile(path.join(places.evidence, `${step}.log`), `${lines.join("\n")}\n`);
  }
}

async function runCli(places: Places, args: readonly string[]) {
  await readRun(places);
  const step = await nextStep(places, "cli");
  const words = args.map((word) => (word === "@dir" ? places.diagrams : word));
  const { status, stderr, stdout } = spawnSync(process.execPath, [cliPath, ...words], {
    cwd: places.project,
    encoding: "utf8",
    env: toEnvironment(places),
  });
  process.stdout.write(stdout);
  process.stderr.write(stderr);
  await writeFile(
    path.join(places.evidence, `${step}.txt`),
    `$ sagyoba ${words.join(" ")}\nexit: ${String(status)}\n--- stdout\n${stdout}--- stderr\n${stderr}`,
  );
  process.exitCode = status ?? 1;
}

async function cleanup(places: Places) {
  if (existsSync(places.record)) {
    const run = await readRun(places);
    await stopProcess(run.browserPid, "SIGTERM", places.root);
    await stopProcess(run.serverPid, "SIGINT", places.root);
  }
  if (existsSync(places.diagrams)) {
    await cp(places.diagrams, path.join(places.evidence, "files"), { recursive: true });
  }
  const { bin, config, diagrams, profile, project, record } = places;
  await Promise.all(
    [bin, config, diagrams, profile, project, record].map((place) =>
      rm(place, { force: true, maxRetries: 5, recursive: true }),
    ),
  );
  say(`evidence kept: ${places.evidence}`);
}

const commands = new Map([
  ["cleanup", cleanup],
  ["cli", runCli],
  ["doctor", doctor],
  ["drive", drive],
  ["launch", launch],
]);

try {
  const [name = "", run, ...args] = process.argv.slice(2);
  const command = commands.get(name);
  if (command === undefined) throw new Error(usage);
  await command(toPlaces(await findRoot(run)), args);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
