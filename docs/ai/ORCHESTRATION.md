# Orchestration playbook

For the next AI (or human) picking up StreamHub. Goal: take the project from its current state to a signed Windows 11 release, following one repeatable pipeline.

## How the pieces fit

| Piece        | What it is                                                          | Where                                          |
| ------------ | ------------------------------------------------------------------- | ---------------------------------------------- |
| Instructions | Short always-on rules                                               | `.github/copilot-instructions.md`, `AGENTS.md` |
| Skills       | Task playbooks the AI loads when relevant (a `SKILL.md` per folder) | `.github/skills/<name>/`                       |
| Agents       | Role personas you pick in the chat (a `.agent.md` per role)         | `.github/agents/`                              |
| Pipeline     | The stage order and gates                                           | `.github/skills/streamhub-pipeline/SKILL.md`   |
| Status       | Where we are, what is next                                          | `docs/STATUS.md`                               |
| Evidence     | Specs, decisions and sourced platform research                      | `docs/specs/`, `docs/adr/`, `docs/research/`   |

Imported skills and agents (67: 46 skills and 21 agents) came from open-source repos listed in `THIRD_PARTY_SKILLS.md`. They are starting points, and some parts do not fit this project (pnpm, Zod 3 syntax, missing sibling skills); read `docs/SKILL_NOTES.md` first. Edit them freely, and add `streamhub-` skills for anything project specific.

## Running it from VS Code

1. Open the repo folder in VS Code with GitHub Copilot Chat. Run `npm ci`.
2. Open Chat, select **Copilot** as Session Target and pick an agent in the agent picker. Custom agents appear in the agent picker; skills load automatically when their description matches, or you can ask for one by name. If skills do not load, check the VS Code agent-skills setting (`chat.useAgentSkills`, default true). Restarting is unverified.
3. Start with the `gem-orchestrator` agent (or the plain Agent role) and say: "Follow the streamhub-pipeline and streamhub-no-guessing. Read docs/STATUS.md and continue." If the AI cannot verify something it must stop and ask you; it must not act on a guess.
4. The orchestrator hands work to role agents (planner, researcher, implementer, reviewer, browser tester, devops, documentation writer) per the table below.
5. Review each pull request yourself; CI must be green before merge.

## Role map

| Role                  | Skills                                                                                                                                    | Agents                                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Project manager       | `senior-pm`, `scrum-master`, `breakdown-plan`, `sprint-plan`, `pre-mortem`                                                                | `gem-planner`                                                                     |
| Business manager      | `streamhub-business-manager`, `prioritization-frameworks`, `pre-mortem`                                                                   | `se-product-manager-advisor`                                                      |
| Product manager       | `create-prd`, `user-stories`, `prioritization-frameworks`                                                                                 | `se-product-manager-advisor`                                                      |
| Architect             | `create-architectural-decision-record`                                                                                                    | `se-system-architecture-reviewer`, `adr-generator`                                |
| Electron developer    | `electron-dev`, `electron-builder`, `electron-release`                                                                                    | `gem-implementer`                                                                 |
| TypeScript / Node     | `typescript-magician`, `node`, `zod`, `vitest`                                                                                            | `gem-implementer`                                                                 |
| React front end, a11y | `vercel-react-best-practices`, `frontend-ui-engineering`, `accessibility-engineering`, `performance-optimization`                         | `expert-react-frontend-engineer`, `accessibility`                                 |
| UI / UX               | `frontend-design`, `web-design-reviewer`                                                                                                  | `se-ux-ui-designer`                                                               |
| API / OAuth           | `oauth` (server-side reference), `streamhub-platform-apis`                                                                                | `gem-researcher`                                                                  |
| QA                    | `test-driven-development`, `playwright-generate-test`, `verification-before-completion`                                                   | `tdd-red`, `tdd-green`, `tdd-refactor`, `playwright-tester`, `gem-browser-tester` |
| DevOps / release      | `github-actions-hardening`, `github-release`, `ci-cd-and-automation`, `shipping-and-launch`, `streamhub-windows-release`                  | `github-actions-expert`, `gem-devops`                                             |
| Security              | `security-review`, `threat-model-analyst`, `secret-scanning`, `security-and-hardening`                                                    | `se-security-reviewer`                                                            |
| Code review           | `code-review-and-quality`, `requesting-code-review`, `receiving-code-review`                                                              | `gem-reviewer`                                                                    |
| Technical writer      | `documentation-writer`                                                                                                                    | `se-technical-writer`, `gem-documentation-writer`                                 |
| Git workflow          | `conventional-commit`, `git-workflow-and-versioning`                                                                                      | none                                                                              |
| Orchestration         | `brainstorming`, `writing-plans`, `subagent-driven-development`, `executing-plans`, `dispatching-parallel-agents`, `systematic-debugging` | `gem-orchestrator`                                                                |
| Every role, always    | `streamhub-no-guessing` (gold rule: verify, cite, or stop and ask)                                                                        | all agents                                                                        |

Known gaps: no good skill exists for desktop OAuth (loopback + PKCE), the YouTube, Kick or X APIs, or stacked PRs. `streamhub-platform-apis` covers the first set; write more `streamhub-` skills as lessons appear.

## Two workplaces, one repo

The user commits from their PC (VS Code); an AI may also work in a cloud or CLI session. GitHub is the only shared state.

- Run `tools/sync-check.sh` (Windows: `tools\sync-check.bat`) at the start and at the end of every session. It is read-only. Pull before you start and push before you stop. Use `git pull --ff-only`; if it fails, or the check says STOP (diverged or GitHub unreachable), stop and tell the user. Never assume the other side is up to date.
- Work on branches (`feat/...`), open PRs, never force-push, never rewrite pushed history.
- Before editing a file, check `git log -3 -- <file>` for recent changes from the other side.
- End every session by updating `docs/STATUS.md` and pushing, so the next session starts from facts, not memory.

## First-run checklist for a fresh AI

1. Pull, `npm ci`, `npm run check`. Everything should be green.
2. Read `docs/STATUS.md`, `README.md`, `design/README.md`. For the Post videos screen also read `docs/specs/post-videos.md`, `docs/adr/0003-uploads-config-separation.md` and `docs/research/uploads-*.md` (it plans only; `uploads.json` holds the plans).
3. Confirm the next milestone with the user, then run the pipeline for it.
4. Create GitHub issues for the milestone tasks if the user wants tracking there.
5. Add branch protection and require the CI check on `main` (needs repo admin; ask the user).

## Definition of done (any slice)

Acceptance criteria demonstrated, `npm run check` and `npm run build` green with output shown, review findings resolved, docs and `docs/STATUS.md` updated, change merged by PR.
