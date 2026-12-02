# Third-party skills and agents

Imported by `tools/import-skills.py` at the pinned commits below, as a starting point. They are meant
to be tailored to this project; once edited they are ours to maintain. Each is used under its source
license (copies in `third_party/licenses/`, or in the skill folder where noted). Review a file before
trusting it: third-party skills can contain prompt injection.

| Name                                     | Type  | Source                                          | Commit  | Path                                              | License    |
| ---------------------------------------- | ----- | ----------------------------------------------- | ------- | ------------------------------------------------- | ---------- |
| senior-pm                                | skill | https://github.com/alirezarezvani/claude-skills | b0f2dfc | `project-management/skills/senior-pm`             | MIT        |
| scrum-master                             | skill | https://github.com/alirezarezvani/claude-skills | b0f2dfc | `project-management/skills/scrum-master`          | MIT        |
| breakdown-plan                           | skill | https://github.com/github/awesome-copilot       | 248b8a4 | `skills/breakdown-plan`                           | MIT        |
| sprint-plan                              | skill | https://github.com/phuryn/pm-skills             | 9af7bfd | `pm-execution/skills/sprint-plan`                 | MIT        |
| pre-mortem                               | skill | https://github.com/phuryn/pm-skills             | 9af7bfd | `pm-execution/skills/pre-mortem`                  | MIT        |
| create-prd                               | skill | https://github.com/phuryn/pm-skills             | 9af7bfd | `pm-execution/skills/create-prd`                  | MIT        |
| user-stories                             | skill | https://github.com/phuryn/pm-skills             | 9af7bfd | `pm-execution/skills/user-stories`                | MIT        |
| prioritization-frameworks                | skill | https://github.com/phuryn/pm-skills             | 9af7bfd | `pm-execution/skills/prioritization-frameworks`   | MIT        |
| se-product-manager-advisor.agent.md      | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/se-product-manager-advisor.agent.md`      | MIT        |
| se-system-architecture-reviewer.agent.md | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/se-system-architecture-reviewer.agent.md` | MIT        |
| adr-generator.agent.md                   | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/adr-generator.agent.md`                   | MIT        |
| create-architectural-decision-record     | skill | https://github.com/github/awesome-copilot       | 248b8a4 | `skills/create-architectural-decision-record`     | MIT        |
| electron-dev                             | skill | https://github.com/pedronauck/skills            | fe8dc64 | `skills/curated/electron-dev`                     | MIT        |
| electron-builder                         | skill | https://github.com/pedronauck/skills            | fe8dc64 | `skills/curated/electron-builder`                 | MIT        |
| electron-release                         | skill | https://github.com/pedronauck/skills            | fe8dc64 | `skills/curated/electron-release`                 | MIT        |
| typescript-magician                      | skill | https://github.com/mcollina/skills              | c75d70d | `skills/typescript-magician`                      | MIT        |
| node                                     | skill | https://github.com/mcollina/skills              | c75d70d | `skills/node`                                     | MIT        |
| oauth                                    | skill | https://github.com/mcollina/skills              | c75d70d | `skills/oauth`                                    | MIT        |
| vitest                                   | skill | https://github.com/pedronauck/skills            | fe8dc64 | `skills/curated/vitest`                           | MIT        |
| zod                                      | skill | https://github.com/pedronauck/skills            | fe8dc64 | `skills/curated/zod`                              | MIT        |
| expert-react-frontend-engineer.agent.md  | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/expert-react-frontend-engineer.agent.md`  | MIT        |
| accessibility.agent.md                   | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/accessibility.agent.md`                   | MIT        |
| vercel-react-best-practices              | skill | https://github.com/pedronauck/skills            | fe8dc64 | `skills/curated/vercel-react-best-practices`      | MIT        |
| frontend-ui-engineering                  | skill | https://github.com/addyosmani/agent-skills      | e997ac5 | `skills/frontend-ui-engineering`                  | MIT        |
| accessibility-engineering                | skill | https://github.com/addyosmani/agent-skills      | e997ac5 | `skills/accessibility-engineering`                | MIT        |
| performance-optimization                 | skill | https://github.com/addyosmani/agent-skills      | e997ac5 | `skills/performance-optimization`                 | MIT        |
| se-ux-ui-designer.agent.md               | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/se-ux-ui-designer.agent.md`               | MIT        |
| web-design-reviewer                      | skill | https://github.com/github/awesome-copilot       | 248b8a4 | `skills/web-design-reviewer`                      | MIT        |
| frontend-design                          | skill | https://github.com/anthropics/skills            | 6e83444 | `skills/frontend-design`                          | Apache-2.0 |
| test-driven-development                  | skill | https://github.com/obra/superpowers             | 22f0b46 | `skills/test-driven-development`                  | MIT        |
| playwright-tester.agent.md               | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/playwright-tester.agent.md`               | MIT        |
| playwright-generate-test                 | skill | https://github.com/github/awesome-copilot       | 248b8a4 | `skills/playwright-generate-test`                 | MIT        |
| tdd-red.agent.md                         | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/tdd-red.agent.md`                         | MIT        |
| tdd-green.agent.md                       | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/tdd-green.agent.md`                       | MIT        |
| tdd-refactor.agent.md                    | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/tdd-refactor.agent.md`                    | MIT        |
| github-actions-expert.agent.md           | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/github-actions-expert.agent.md`           | MIT        |
| github-actions-hardening                 | skill | https://github.com/github/awesome-copilot       | 248b8a4 | `skills/github-actions-hardening`                 | MIT        |
| github-release                           | skill | https://github.com/github/awesome-copilot       | 248b8a4 | `skills/github-release`                           | MIT        |
| ci-cd-and-automation                     | skill | https://github.com/addyosmani/agent-skills      | e997ac5 | `skills/ci-cd-and-automation`                     | MIT        |
| shipping-and-launch                      | skill | https://github.com/addyosmani/agent-skills      | e997ac5 | `skills/shipping-and-launch`                      | MIT        |
| se-security-reviewer.agent.md            | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/se-security-reviewer.agent.md`            | MIT        |
| security-review                          | skill | https://github.com/github/awesome-copilot       | 248b8a4 | `skills/security-review`                          | MIT        |
| threat-model-analyst                     | skill | https://github.com/github/awesome-copilot       | 248b8a4 | `skills/threat-model-analyst`                     | MIT        |
| secret-scanning                          | skill | https://github.com/github/awesome-copilot       | 248b8a4 | `skills/secret-scanning`                          | MIT        |
| security-and-hardening                   | skill | https://github.com/addyosmani/agent-skills      | e997ac5 | `skills/security-and-hardening`                   | MIT        |
| code-review-and-quality                  | skill | https://github.com/addyosmani/agent-skills      | e997ac5 | `skills/code-review-and-quality`                  | MIT        |
| requesting-code-review                   | skill | https://github.com/obra/superpowers             | 22f0b46 | `skills/requesting-code-review`                   | MIT        |
| receiving-code-review                    | skill | https://github.com/obra/superpowers             | 22f0b46 | `skills/receiving-code-review`                    | MIT        |
| se-technical-writer.agent.md             | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/se-technical-writer.agent.md`             | MIT        |
| documentation-writer                     | skill | https://github.com/github/awesome-copilot       | 248b8a4 | `skills/documentation-writer`                     | MIT        |
| conventional-commit                      | skill | https://github.com/github/awesome-copilot       | 248b8a4 | `skills/conventional-commit`                      | MIT        |
| git-workflow-and-versioning              | skill | https://github.com/addyosmani/agent-skills      | e997ac5 | `skills/git-workflow-and-versioning`              | MIT        |
| brainstorming                            | skill | https://github.com/obra/superpowers             | 22f0b46 | `skills/brainstorming`                            | MIT        |
| writing-plans                            | skill | https://github.com/obra/superpowers             | 22f0b46 | `skills/writing-plans`                            | MIT        |
| subagent-driven-development              | skill | https://github.com/obra/superpowers             | 22f0b46 | `skills/subagent-driven-development`              | MIT        |
| executing-plans                          | skill | https://github.com/obra/superpowers             | 22f0b46 | `skills/executing-plans`                          | MIT        |
| dispatching-parallel-agents              | skill | https://github.com/obra/superpowers             | 22f0b46 | `skills/dispatching-parallel-agents`              | MIT        |
| verification-before-completion           | skill | https://github.com/obra/superpowers             | 22f0b46 | `skills/verification-before-completion`           | MIT        |
| systematic-debugging                     | skill | https://github.com/obra/superpowers             | 22f0b46 | `skills/systematic-debugging`                     | MIT        |
| gem-orchestrator.agent.md                | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/gem-orchestrator.agent.md`                | MIT        |
| gem-planner.agent.md                     | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/gem-planner.agent.md`                     | MIT        |
| gem-researcher.agent.md                  | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/gem-researcher.agent.md`                  | MIT        |
| gem-implementer.agent.md                 | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/gem-implementer.agent.md`                 | MIT        |
| gem-reviewer.agent.md                    | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/gem-reviewer.agent.md`                    | MIT        |
| gem-browser-tester.agent.md              | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/gem-browser-tester.agent.md`              | MIT        |
| gem-devops.agent.md                      | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/gem-devops.agent.md`                      | MIT        |
| gem-documentation-writer.agent.md        | agent | https://github.com/github/awesome-copilot       | 248b8a4 | `agents/gem-documentation-writer.agent.md`        | MIT        |
