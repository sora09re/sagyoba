---
name: verify-sagyoba
description: Launch and drive the real Sagyoba app (the browser page plus the sagyoba command) in a throwaway folder, and capture screenshots and files as proof. Use after changing src/, server/, or shared/, or when asked to verify, reproduce, or screenshot Sagyoba behavior.
---

# Verify Sagyoba

Sagyoba is a local web app. `sagyoba <folder>` serves a page on 127.0.0.1 and keeps the `.mmd`, `.md`, and `.tsv` files in the folder in sync with it, in both directions. The person uses the page. An AI agent uses the files and `sagyoba wait`. Proof therefore needs both sides: what the page shows, and what the file says.

All commands below run from the repository root. `CTL` stands for the helper this skill ships:

```sh
CTL=.claude/skills/verify-sagyoba/scripts/control-sagyoba.ts
```

Pick a run name such as `label-fix-1` (letters, digits, `-`, `_`). Every command takes it. Each run has its own port, folder, settings, and browser, so runs can go side by side. A run name can be used once.

## Launch

```sh
pnpm install --frozen-lockfile
pnpm build && pnpm build:cli    # again after every change to the sources
$CTL launch <run>               # with sample files: order.mmd, memo.md, board.md
$CTL launch <run> --empty       # a first run: the folder is empty, so the three tutorials appear
```

It needs Node.js 22.18 or later and a Chromium. It looks for `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`, then Google Chrome on macOS, then `/opt/pw-browsers/chromium`, then Playwright's own browser.

The instance is ready when the command prints `ready: <url>`. By then the page has connected and lists the files. It also prints the folder with the files and the folder for evidence. A refusal that says the build is older than the sources means what it says: build again.

This skill was proved on Linux in a cloud container. On macOS, the launch with Google Chrome and the check with `ps` have not been run yet.

The instance is isolated from the person's own Sagyoba:

- The port is a free one, not the default 4747.
- `SAGYOBA_CONFIG_DIR` points into the run, so `~/.config/sagyoba` stays untouched.
- `claude`, `codex`, and `agy` are stubs on `PATH`. Without them, "Claude を呼ぶ" on the page would start a real AI that runs commands without asking. The `claude` stub answers `にせの AI の返事です。`; the other two fail.
- The page and the terminal are in Japanese, like the repository's own browser tests.

Never drive an instance that `launch` did not start, and never run a proof against the person's own folder.

## Doctor

```sh
$CTL doctor <run>
```

Read-only. Run it first whenever something looks off. It exits 1 and marks a line `BAD` when the build is stale, the server was started before the last build, a process is gone, the server does not answer, or the page shows an alert (for example, that the sync is cut).

After a rebuild, clean up and launch a new run. The old server keeps running the old code.

## Drive

`drive` runs Playwright steps from stdin against the page that is already open. The page stays as it is between calls, so a journey can be split into several steps.

```sh
$CTL drive <run> <step-name> <<'JS'
await page.locator('.diagram-list-item[data-file="order.mmd"]').click();
await page.locator('.react-flow__node[data-id="web"]').waitFor();
await shoot("opened");
JS
```

The steps can use:

| Name                         | What it is                                                                                            |
| ---------------------------- | ----------------------------------------------------------------------------------------------------- |
| `page`                       | The Playwright page. Its timeout is 10 seconds                                                        |
| `dir`, `read(name)`          | The folder of the run, and the text of a file in it                                                   |
| `until(label, check)`        | Waits up to 10 seconds for `check` to return true. Use it for files, which are written a moment later |
| `shoot(label)`               | Saves a screenshot and an ARIA snapshot as evidence                                                   |
| `log(value)`                 | Prints a value and saves it as evidence                                                               |
| `assert`, `path`             | `node:assert/strict` and `node:path`                                                                  |
| `writeFile`, `existsSync`, … | `appendFile`, `readFile`, `readdir`, `writeFile`, and `existsSync` from Node.js                       |

A step fails (exit code 1) when it throws, or when the page logs an error. A failed step saves a screenshot named `failure`.

`cli` runs the built command in the same isolated environment. `@dir` stands for the folder of the run. `wait` is what an AI agent runs to receive comments:

```sh
$CTL cli <run> wait @dir --timeout 20
```

Read [features/README.md](features/README.md) for the recipes, one file for each feature. When there is no recipe, find the handles in `server/test/e2e/*.ts` and `src/**/*-browser.tsx`: they drive the same page with the same names. Prefer roles with their Japanese names, then `data-file`, `data-id`, and `data-card-id`.

## Evidence

Everything goes to `<temporary folder>/sagyoba-verify/<run>/evidence/`, the path that `launch` prints. Steps are numbered in order.

- `NN-<step>.mjs` and `NN-<step>.log`: what was done, and what came of it.
- `NN-<step>-<label>.png` and `.aria.txt`: the page.
- `NN-cli.txt`: a command with its exit code, stdout, and stderr.
- `server.log` and `browser.log`: the output of the two processes. D-Bus errors in `browser.log` are normal on Linux.
- `files/`: the folder of the run as it was at cleanup, with comments in `files/.sagyoba/comments/`.

What counts as proof:

- Go the way the person goes: click, type, and drag on the page. Do not change `localStorage` or call the WebSocket yourself. Writing a file in `dir` is a real path too, because that is how an AI or an editor changes it.
- Capture the action and the state after it, not only the last screen.
- Check both sides. After an edit on the page, read the file. After a change to a file, look at the page.
- Check that the rest did not change. Opening a file must not rewrite it, and a drag must only add `%% layout` lines.
- Look at the screenshots. An assertion does not see a box that overlaps another.
- The stubs for the AI are the only stand-ins. A run says nothing about how the real Claude, Codex, or Gemini behaves.

To give a screenshot to a person, copy it out of the temporary folder first.

## Cleanup

```sh
$CTL cleanup <run>
```

It stops the server and the browser of the run by process id, after checking that the process belongs to the run. It copies the files into the evidence, deletes the rest, and prints where the evidence is. Run it after a failed attempt too. The evidence stays until someone deletes it.

## The repository's own end-to-end test

`pnpm test:cli` goes through nearly every feature in about two minutes, in a browser of its own. Run it for a wide change, and use this skill to look at one behavior closely. Where Playwright's own browser is not installed, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. If that browser cannot start, the test leaves its server running: stop the `dist-cli/cli.js` process whose folder starts with `file-sync-e2e-`.
