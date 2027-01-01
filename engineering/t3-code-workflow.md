# T3 Code + Git engineering playbook

A repeatable workflow for building software with AI coding agents while keeping the owner informed in plain language.

## Two separate kinds of work

| Tool | Used for |
|---|---|
| **T3 Code**, on the owner's computer | Every durable software project and code repository. Development, testing, and review of the actual application |
| **Grok Build** | Small quick pages, mock-ups, visuals, and lightweight prototypes. Use only Grok's own models |

The Chief of Staff is the single coordinator for the whole system and its websites. A prototype made in Grok Build does not become part of a live application automatically: if the idea is kept, the lasting version is built and tested in T3 Code.

This is how Mega-Hub v2 was built: the agent team completed 14 stages in one master T3 Code thread, finishing on 1 January 2027. See [the results](../hub/mega-hub-v2.md).

## Roles

| Role | Responsibility |
|---|---|
| Owner | Sets priorities and gives written approval for production |
| Chief of Staff | The single coordinator: turns the business need into a brief, follows progress, and returns a decision-ready summary |
| Tech Lead | Prioritizes, writes briefs, and reviews changes |
| Staff Engineer and coding agents | Implement and test inside T3 Code |

Limit the team to **two major engineering workstreams** in parallel.

## 1. One master thread per project

- Keep **one master thread per serious project** in T3 Code. Attach every subagent to that thread.
- Run coding work inside T3 Code so the owner can follow progress in one place.
- Archive only genuine duplicate threads. Never archive an active project just to tidy the list.
- Keep an `AGENTS.md` file in each repository with the project's purpose, users, permissions, test commands, and release rules.

## 2. Repository and isolation rules

- Every serious project lives in a **private Git repository** synchronized with its local folder. No isolated project folders outside Git.
- Keep preview versions and work in progress separate from the main version of the code.
- Give each independent change its own working copy of the project.
- Never run two coding agents in the same working copy. On smaller repositories, allow only one coding agent at a time.
- Exclude `data/`, `.env*`, and credentials through `.gitignore`, and scan the diff before committing.
- If production differs from Git, reconcile production into Git before preparing another deployment.

Example setup:

```bash
git fetch origin
git worktree add ../project-change -b feature/short-description origin/main
cd ../project-change
```

These commands create that separate working copy. Base it on the actual current version of the project. If the repository's default branch is not the version in use, follow the verified branch documented in `AGENTS.md`.

## 3. Classify the change before reviewing it

Inspect the full diff. Classify by the files and behavior actually changed, not by the title of the request.

| Lane | Use when | Required checks |
|---|---|---|
| **Fast lane — visual changes only** | Purely visual or usability changes that do not affect core logic, risk, transactions, saved data, permissions, or security | Code checks, automated tests, visual check, and one review |
| **Critical lane — double audit** | Changes to calculations, risk controls, actions carried out by the system, saved data, access rights, or security | Code checks, automated tests, first review, and an independent second audit by another model or reviewer |

If there is any doubt, or if a UI change also touches a critical area, use the critical lane.

### Critical-lane audit rules

- Review the exact version that will be released.
- If a reviewer returns a blocking finding, fix it and run a new review. Do not release the blocked version.
- Any later change to critical behavior requires a fresh review of the new version.
- Record the findings and the final decision in the master thread.

## 4. Automated gates

Adapt these commands to each repository. Put the equivalent commands in the repository instructions and in continuous integration.

```bash
pnpm typecheck
pnpm build
pnpm test
git status --short
git diff --check
```

- All required gates must pass before the change is offered to the owner.
- Report skipped tests separately. A skipped test is not a passing test.
- Add regression tests for the behavior that changed, especially after fixing a bug.
- For interface changes, check the rendered result at the screen sizes people use.
- Group routine coding permissions so the owner is not interrupted by repeated approval prompts. Keep explicit approval for merges, production releases, and other consequential actions.

## 5. Release

1. The Tech Lead summarizes the change, the files affected, the test results, and the review lane.
2. Check that the candidate is consistent with the version currently running.
3. Choose a release window that does not interrupt active work. Make sure saved information survives the restart.
4. Wait for the owner's written approval.
5. Merge and deploy the approved version, then verify the running service.
6. Keep the previous version available for rollback.
7. Update `AGENTS.md` or the project notes, and clean up only the working copy created for that change.

## 6. Brief template

```markdown
# Brief — <project>

## Goal
<The user problem and the expected result.>

## Scope
- In scope: ...
- Out of scope: ...

## Starting point
- Repository: <repository>
- Starting version: <verified current version>
- Work in a separate working copy attached to the master thread.

## Acceptance criteria
- [ ] ...
- [ ] Typecheck, build, and tests pass
- [ ] No secrets or private data in the diff

## Review lane
<Fast lane: UI only | Critical lane: double audit>

## Release
Do not merge into main or deploy without the owner's written approval.
```

## 7. Report status in plain language

Tell the owner what changed for the user, which checks passed, and whether a decision is needed.
Describe versions as:

- **Live:** what users or the team run today.
- **In preparation:** what is being built or verified.
- **My proposal:** the next step recommended, with its risks first.

Avoid commit hashes and technical branch names in owner-facing summaries.
