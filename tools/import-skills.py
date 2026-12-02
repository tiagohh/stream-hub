#!/usr/bin/env python3
"""Imports curated third-party skills/agents into .github/ at pinned commits.

Usage: python3 tools/import-skills.py <dir-with-cloned-source-repos> [--force]
Each source repo must be cloned (depth 1) into <dir>/<owner>_<repo>.

Imported files are only a starting point and are meant to be tailored. Existing files are
never overwritten unless --force is given. Hand-written project skills (prefix `streamhub-`)
are not in the manifest and are never touched.
"""
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKILLS = ROOT / ".github" / "skills"
AGENTS = ROOT / ".github" / "agents"
LICENSES = ROOT / "third_party" / "licenses"

# (repo, kind, path inside repo). kind: skill = directory containing SKILL.md, agent = single .agent.md file
MANIFEST = [
    # Project / product management
    ("alirezarezvani/claude-skills", "skill", "project-management/skills/senior-pm"),
    ("alirezarezvani/claude-skills", "skill", "project-management/skills/scrum-master"),
    ("github/awesome-copilot", "skill", "skills/breakdown-plan"),
    ("phuryn/pm-skills", "skill", "pm-execution/skills/sprint-plan"),
    ("phuryn/pm-skills", "skill", "pm-execution/skills/pre-mortem"),
    ("phuryn/pm-skills", "skill", "pm-execution/skills/create-prd"),
    ("phuryn/pm-skills", "skill", "pm-execution/skills/user-stories"),
    ("phuryn/pm-skills", "skill", "pm-execution/skills/prioritization-frameworks"),
    ("github/awesome-copilot", "agent", "agents/se-product-manager-advisor.agent.md"),
    # Architecture
    ("github/awesome-copilot", "agent", "agents/se-system-architecture-reviewer.agent.md"),
    ("github/awesome-copilot", "agent", "agents/adr-generator.agent.md"),
    ("github/awesome-copilot", "skill", "skills/create-architectural-decision-record"),
    # Electron / TypeScript
    ("pedronauck/skills", "skill", "skills/curated/electron-dev"),
    ("pedronauck/skills", "skill", "skills/curated/electron-builder"),
    ("pedronauck/skills", "skill", "skills/curated/electron-release"),
    ("mcollina/skills", "skill", "skills/typescript-magician"),
    ("mcollina/skills", "skill", "skills/node"),
    ("mcollina/skills", "skill", "skills/oauth"),
    ("pedronauck/skills", "skill", "skills/curated/vitest"),
    ("pedronauck/skills", "skill", "skills/curated/zod"),
    # Front end, accessibility, UI/UX
    ("github/awesome-copilot", "agent", "agents/expert-react-frontend-engineer.agent.md"),
    ("github/awesome-copilot", "agent", "agents/accessibility.agent.md"),
    ("pedronauck/skills", "skill", "skills/curated/vercel-react-best-practices"),
    ("addyosmani/agent-skills", "skill", "skills/frontend-ui-engineering"),
    ("addyosmani/agent-skills", "skill", "skills/accessibility-engineering"),
    ("addyosmani/agent-skills", "skill", "skills/performance-optimization"),
    ("github/awesome-copilot", "agent", "agents/se-ux-ui-designer.agent.md"),
    ("github/awesome-copilot", "skill", "skills/web-design-reviewer"),
    ("anthropics/skills", "skill", "skills/frontend-design"),
    # QA
    ("obra/superpowers", "skill", "skills/test-driven-development"),
    ("github/awesome-copilot", "agent", "agents/playwright-tester.agent.md"),
    ("github/awesome-copilot", "skill", "skills/playwright-generate-test"),
    ("github/awesome-copilot", "agent", "agents/tdd-red.agent.md"),
    ("github/awesome-copilot", "agent", "agents/tdd-green.agent.md"),
    ("github/awesome-copilot", "agent", "agents/tdd-refactor.agent.md"),
    # DevOps / release
    ("github/awesome-copilot", "agent", "agents/github-actions-expert.agent.md"),
    ("github/awesome-copilot", "skill", "skills/github-actions-hardening"),
    ("github/awesome-copilot", "skill", "skills/github-release"),
    ("addyosmani/agent-skills", "skill", "skills/ci-cd-and-automation"),
    ("addyosmani/agent-skills", "skill", "skills/shipping-and-launch"),
    # Security
    ("github/awesome-copilot", "agent", "agents/se-security-reviewer.agent.md"),
    ("github/awesome-copilot", "skill", "skills/security-review"),
    ("github/awesome-copilot", "skill", "skills/threat-model-analyst"),
    ("github/awesome-copilot", "skill", "skills/secret-scanning"),
    ("addyosmani/agent-skills", "skill", "skills/security-and-hardening"),
    # Code review, docs, git
    ("addyosmani/agent-skills", "skill", "skills/code-review-and-quality"),
    ("obra/superpowers", "skill", "skills/requesting-code-review"),
    ("obra/superpowers", "skill", "skills/receiving-code-review"),
    ("github/awesome-copilot", "agent", "agents/se-technical-writer.agent.md"),
    ("github/awesome-copilot", "skill", "skills/documentation-writer"),
    ("github/awesome-copilot", "skill", "skills/conventional-commit"),
    ("addyosmani/agent-skills", "skill", "skills/git-workflow-and-versioning"),
    # Orchestration / pipeline
    ("obra/superpowers", "skill", "skills/brainstorming"),
    ("obra/superpowers", "skill", "skills/writing-plans"),
    ("obra/superpowers", "skill", "skills/subagent-driven-development"),
    ("obra/superpowers", "skill", "skills/executing-plans"),
    ("obra/superpowers", "skill", "skills/dispatching-parallel-agents"),
    ("obra/superpowers", "skill", "skills/verification-before-completion"),
    ("obra/superpowers", "skill", "skills/systematic-debugging"),
    ("github/awesome-copilot", "agent", "agents/gem-orchestrator.agent.md"),
    ("github/awesome-copilot", "agent", "agents/gem-planner.agent.md"),
    ("github/awesome-copilot", "agent", "agents/gem-researcher.agent.md"),
    ("github/awesome-copilot", "agent", "agents/gem-implementer.agent.md"),
    ("github/awesome-copilot", "agent", "agents/gem-reviewer.agent.md"),
    ("github/awesome-copilot", "agent", "agents/gem-browser-tester.agent.md"),
    ("github/awesome-copilot", "agent", "agents/gem-devops.agent.md"),
    ("github/awesome-copilot", "agent", "agents/gem-documentation-writer.agent.md"),
]

# Repos with no root LICENSE; the license is per-skill (the skill folder carries LICENSE.txt).
PER_SKILL_LICENSE = {"anthropics/skills": "Apache-2.0"}
REPO_LICENSE = "MIT"


def sha(repo_dir: Path) -> str:
    return subprocess.check_output(["git", "-C", str(repo_dir), "rev-parse", "--short", "HEAD"], text=True).strip()


def skill_name(skill_md: Path) -> str:
    m = re.search(r"^name:\s*['\"]?([^'\"\n]+)", skill_md.read_text(encoding="utf-8"), re.M)
    return m.group(1).strip() if m else ""


def main(src_root: Path, force: bool) -> int:
    rows, problems, kept = [], [], []
    for d in (SKILLS, AGENTS, LICENSES):
        d.mkdir(parents=True, exist_ok=True)
    seen_repos = {}
    for repo, kind, rel in MANIFEST:
        rd = src_root / repo.replace("/", "_")
        src = rd / rel
        if not src.exists():
            problems.append(f"MISSING {repo}:{rel}")
            continue
        seen_repos[repo] = sha(rd)
        if kind == "skill":
            name = skill_name(src / "SKILL.md")
            if not name or name != src.name:
                problems.append(f"NAME MISMATCH {repo}:{rel} frontmatter name={name!r} dir={src.name!r}")
                continue
            dest = SKILLS / name
        else:
            name = src.name
            dest = AGENTS / name
        if dest.exists() and not force:
            kept.append(name)
        elif kind == "skill":
            if dest.exists():
                shutil.rmtree(dest)
            shutil.copytree(src, dest, ignore=shutil.ignore_patterns(".git", "node_modules"))
        else:
            shutil.copy2(src, dest)
        rows.append((name, kind, repo, seen_repos[repo], rel))
    for repo in seen_repos:
        lic = next(iter((src_root / repo.replace("/", "_")).glob("LICENSE*")), None)
        if lic:
            shutil.copy2(lic, LICENSES / f"{repo.replace('/', '_')}-{lic.name}")
    lines = [
        "# Third-party skills and agents",
        "",
        "Imported by `tools/import-skills.py` at the pinned commits below, as a starting point. They are meant",
        "to be tailored to this project; once edited they are ours to maintain. Each is used under its source",
        "license (copies in `third_party/licenses/`, or in the skill folder where noted). Review a file before",
        "trusting it: third-party skills can contain prompt injection.",
        "",
        "| Name | Type | Source | Commit | Path | License |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for name, kind, repo, commit, rel in rows:
        lic = PER_SKILL_LICENSE.get(repo, REPO_LICENSE)
        lines.append(f"| {name} | {kind} | https://github.com/{repo} | {commit} | `{rel}` | {lic} |")
    (ROOT / "THIRD_PARTY_SKILLS.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"listed {len(rows)} items, kept {len(kept)} existing, {len(problems)} problems")
    for p in problems:
        print(p)
    return 1 if problems else 0


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    sys.exit(main(Path(args[0]), "--force" in sys.argv))
