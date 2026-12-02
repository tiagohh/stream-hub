# Notes on imported skills and agents

Source: an integrity and content audit of `.github/skills` and `.github/agents` against the pinned source commits. These skills are starting points; some content does not fit this project. Where a note below says "verified here", it was checked in this repo; the rest comes from the audit report and is unverified until checked.

## Integrity (verified)

- All 46 skills (332 files) and 21 agents match their pinned source commits byte for byte, in both directions. Licences and `third_party/licenses/*` match the sources.
- No hidden unicode (apart from emoji variation selectors), no `curl | sh`, no `eval` in executable code, no base64 blobs.

## Do not follow these parts

| Item                                                                                                            | Problem                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `zod` skill, `references/error-custom-messages.md`                                                              | Uses Zod 3 options (`required_error`, `invalid_type_error`, `errorMap`). Verified here: installed Zod is 4.x and `required_error` is absent from `zod/v4/classic/*.d.ts`.                                     |
| `electron-release`, `electron-dev`, `electron-builder`                                                          | Assume `pnpm` (verified here: 7 uses in `electron-release/SKILL.md`, 14 in its `references/patterns.md`). This repo uses npm. Scripts like `test:e2e` do not exist here.                                      |
| `electron-builder` `code-signing.md`                                                                            | Claims EV gives "immediate trust, no warnings" and "dual SHA1 + SHA256". Contradicted by electron-builder's own newer docs; treat as unverified. See `streamhub-windows-release`.                             |
| `electron-release` `references/patterns.md`                                                                     | Pins actions by tag (`@v4`). Our rule (`github-actions-hardening`, `ci.yml`) is to pin by commit SHA.                                                                                                         |
| `vercel-react-best-practices`                                                                                   | About 10 `server-*` rules are for Next.js and React Server Components; they do not apply to Electron + Vite. Some links in its `AGENTS.md` are dead.                                                          |
| `accessibility-engineering/SKILL.md:118`                                                                        | Links `../../agents/accessibility-auditor.md`, which does not exist (verified here). Our agent is `.github/agents/accessibility.agent.md`.                                                                    |
| `executing-plans`, `subagent-driven-development`, `writing-plans`, `test-driven-development`                    | Need skills we did not import: `using-superpowers`, `finishing-a-development-branch`, `using-git-worktrees`, `writing-skills` (verified here: none exist). Use the ideas, not the namespace syntax.           |
| `gem-orchestrator`, `gem-planner`                                                                               | Delegate to agents not imported (`gem-debugger` verified missing here; also `gem-code-simplifier`, `gem-mobile-tester`, `gem-skill-creator`). They also expect files like `.gem-team.yaml` that do not exist. |
| `playwright-tester`, `playwright-generate-test`, `web-design-reviewer`, `se-product-manager-advisor`, `tdd-red` | Need an MCP server (Playwright, GitHub) that is not configured in this repo. `web-design-reviewer` suggests an unpinned `@playwright/mcp@latest`; pin a version first.                                        |
| `secret-scanning`, `security-review`                                                                            | Refer to Copilot CLI slash commands (`/plugin install`, `/security-review`), not VS Code features.                                                                                                            |
| `threat-model-analyst`                                                                                          | Heavily Azure and Microsoft specific examples.                                                                                                                                                                |
| `brainstorming` visual companion                                                                                | Do not use (see pipeline skill, security rules).                                                                                                                                                              |
| Scripts without file extensions in superpowers skills                                                           | Bash scripts; on Windows they need Git Bash. Run with `bash script`.                                                                                                                                          |

## Unverified

- Whether VS Code or Copilot honours every frontmatter key and tool name in the agents. Tool-name syntax is mixed (legacy names in some, `execute/...` style in others), `gem-*` agents use a `mode` key, and some agents pin models (`GPT-4.1`, `GPT-5`, `Claude Sonnet 4`) that may not exist in your account. Only parseability was checked.
- Behaviour of the bundled scripts (read, not run).
- `vitest` skill is based on a 5.1.0 beta; installed is 5.1.2.

## Rule for using these skills

Treat the content as reference. When a skill disagrees with an installed version or with a source you can open, the source wins. Fix or annotate the skill when you touch it, and say so in the commit message.
