# Sagyoba verification map

This folder is the maintained source for verifying what a person can do in Sagyoba. Read the index, then use the file of the feature as the recipe.

## Baseline preconditions

- `pnpm build && pnpm build:cli` ran after the last change.
- `$CTL launch <run>` printed `ready:`, and `$CTL doctor <run>` has no `BAD` line. `CTL` is set as in [SKILL.md](../SKILL.md).
- The folder has the sample files `order.mmd` (a flowchart `web` → `api` → `db`), `memo.md` (a note), and `board.md` (a kanban board).
- Each recipe starts from a fresh run unless it says otherwise.

## Driving conventions

- Each `js` block is one `$CTL drive <run> <step> <<'JS'` call. Run the blocks of a file in order, in the same run, with the text unchanged.
- Take a control by its role and its Japanese name. Take a file by `data-file`, a box by `data-id`, and a card by `data-card-id`.
- Wait for a state, not for a time.

## Proof and skip reporting

- Name the feature ID and the entry point with every artifact.
- Show both the page and the file.
- If a listed entry point was not driven, say so. Another entry point does not stand in for it.
- If a precondition is missing, report the journey as failed. Do not loosen its checks.

## Feature entry contract

Each file has a title, one paragraph, and exactly four H2 sections: `Sub-features`, `How to get to it (user POV)`, `Driving it with control-sagyoba`, and `Gotchas`. Leave out how the code works.

## Features

- [Files](./files.md): create, search, duplicate, delete and restore, and files that an AI adds.
- [Diagrams](./diagrams.md): edit a flowchart on the page and in the file.
- [Notes](./notes.md): write Markdown on the page while the file changes.
- [Kanban](./kanban.md): move, add, and check cards.
- [Comments](./comments.md): ask on a box, a sentence, or a card, and get the answer of an AI.
- [Call an AI](./call-ai.md): start an AI from the page, and the first-run tutorial.

## Not mapped yet

These have no recipe here. The end-to-end test drives them, so start from the file in `server/test/e2e/`.

| Feature                                                  | Start from                                                                                |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Sequence, class, state, and ER diagrams; Mermaid import  | `file-sync-e2e-diagrams.ts`                                                               |
| Tables (`.tsv`)                                          | `file-sync-e2e-table.ts`                                                                  |
| HTML pages                                               | `file-sync-e2e-html.ts`, `file-sync-e2e-answers.ts`                                       |
| Pull request diffs and reviews                           | `file-sync-e2e-diff.ts`                                                                   |
| Folders, side by side, view of the source                | `file-sync-e2e-folders.ts`, `file-sync-e2e-split.ts`, `file-sync-e2e-source.ts`           |
| Images and attachments                                   | `file-sync-e2e-images.ts`                                                                 |
| Send later and schedules                                 | `file-sync-e2e-delayed-comments.ts`, `file-sync-e2e-schedules.ts`                         |
| Notifications, references, trash settings                | `file-sync-e2e-notifications.ts`, `file-sync-e2e-references.ts`, `file-sync-e2e-trash.ts` |
| Conflicts, reconnecting, another folder on the same port | `file-sync-e2e.ts`                                                                        |
