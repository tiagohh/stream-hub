---
name: streamhub-no-guessing
description: Gold rule for every StreamHub task. Never guess; verify with a source or a command, and when a guess would be needed, stop and ask the user before doing anything. Use at the start of every session and before writing any answer, document, code or command that states a fact about APIs, versions, limits, Windows, Electron, tools, files or test results.
---

# No guessing (gold rule)

This rule overrides speed, convenience and every other skill. It applies to code, docs, tutorials, skills, commit messages and chat answers.

## The rule

1. **A fact needs a source.** Before stating or writing a fact, open the primary source (official docs, the source repository at a pinned tag or commit, the installed code in `node_modules`) or run a command in this session and read its output.
2. **Cite it.** Docs and answers name the source: `file:line`, URL, tag or commit, or the command that was run.
3. **If it cannot be verified, it is a guess.** That includes: a source is unreachable, the source is silent, two sources disagree, or the answer comes from memory.
4. **When you hit a guess, STOP and ask the user.** Do not perform any action (no edit, no commit, no install, no command that changes anything) based on the guess. Ask one clear question with the options you found, then wait.
5. **Never write hedges as a substitute.** "I believe", "probably", "should be", "usually" and "I think" are not allowed in docs or answers. Write the verified fact, or "unverified: <what would verify it>".

## What counts as a guess

- API behaviour, scopes, quotas, limits, or account requirements of YouTube, Twitch, Kick, X or Rumble taken from memory.
- Versions, flags, command options, file paths or settings you have not opened or run.
- The result of a test, build or install you did not run, or a Windows behaviour you could not test (this machine may be Linux or a cloud session).
- A user preference or product decision that was never stated.
- Numbers in docs (test counts, sizes, character limits) that were not measured.

## Procedure

1. Write down the claim you are about to rely on.
2. Find the source, or run the command.
3. Verified: use it and cite it.
4. Not verified: stop, tell the user what is unverified, what you tried, and ask. Options to offer: user provides the source, user confirms the decision, or user runs a command and shares the output.
5. Record unresolved items under "Open questions" in `docs/STATUS.md`.

## Pre-flight checklist (before saying "done")

- Every factual sentence I wrote has a source I opened or a command I ran.
- Every number was measured in this session.
- Commands in docs were actually run, or are marked "not tested on <platform>".
- Nothing was changed on the strength of a guess.

## Examples

- Bad: "Instagram DMs allow 1,000 characters." (from memory)
  Good: "Unverified: I could not reach Instagram's help pages. Please paste the text into a DM to test, or share the source."
- Bad: "EV certificates avoid SmartScreen warnings." (sources disagree)
  Good: stop and ask: "electron-builder docs and Electron docs disagree on SmartScreen. Which certificate type do you want to buy?"
- Bad: running `npm install somepackage@latest` because it "should work".
  Good: check the package on the registry, pin the version, then install.

## Maintaining this skill

Imported third-party skills in this repo may contain version-specific or time-sensitive claims. Treat those as unverified until checked against the installed versions in `package-lock.json`, and fix or annotate them when you touch them.
