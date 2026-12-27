# Junie | Glimt 0.4B | Remediation R2

## Starting point and authority

Work on the uncommitted feature/0.4b-document-model-navigation implementation against 6754e37772aeefc2dbfec12d95999428d86ba82a. Record branch, HEAD, status, tool versions and any differences from R1. Preserve all prior evidence and unrelated work. Do not reset the branch. Keep the untracked colleagues presentation private and outside tests and handoffs.

- R1 delivery review/0.4B/R1/Glimt-0.4B-R1.zip SHA-256 d39f92e1995acd7340ac724af2c79e6735565b968374544c518dbb285ab9dc20
- Independent review under review/0.4B/opencode-review-R1/ or Glimt-0.4B-independent-review-R1.zip SHA-256 fea8437f4097b3f1c8a1344388c0d35a4808c995e9e838566b4ce5a22599af26

Read AGENTS.md, the approved revised docs/design/v0.4.md, both Junie assignments in R1 inputs/, and the independent report.md, matrix.md, evidence.md, extra.mjs and logs/comparison.log. Follow Smedje Development Practices at 05c9ac922a188999ca909e8be365625dc753041c. Work in English. Address only FIND-08–10 and residual FIND-04 and FIND-07. Retain the fixes to FIND-01–03, FIND-05–06 and all passing controls. No tracked documentation, demo, dependency, protocol, UI redesign or deferred D changes.

## Checkpoint 1 — Reproduce and establish the Markdown contract

Reproduce the exact independent fixtures against an isolated copy of R1. Add failing regression tests before remediation. Record the observed failure for each case. Distinguish the Git baseline, first implementation, R1 and R2 throughout. Use synthetic markers only.

Investigate the shared cause in src/document.ts. Derive code exemptions from actual markdown-it block and inline semantics, including container lifetime and source mapping. A line prefix, indentation count or subsequent equal-length backtick run alone is insufficient proof of code. Use the existing parser as the authority. Explain how your approach reconciles genuine code with notes whose contents must not create markup, including after an unclosed opener. Preserve source, accurate diagnostic lines and disabled raw HTML. Avoid a parallel general Markdown parser, fixture-specific exceptions or suppressing legitimate code examples. Choose the smallest coherent implementation within the approved architecture. Escalate any required product or architecture change to Lars.

## Checkpoint 2 — Correct and verify

- FIND-08 Critical. crossHeading, crossUnclosed, crossList. Confine code spans to the actual inline block. Never match delimiters across a heading and prose or different list items. Preserve legitimate multiline spans. The open note consumes the remainder and warns Presenter at line 2.
- FIND-09 Critical. paragraph, listIndent, indentOpen. Four spaces on a continuation do not establish an indented code block. Suppress private content and keep Public. For indentOpen require one slide, a line-2 warning and no exposed tail. Contrast real code at the beginning and after blank lines.
- FIND-10 Critical. quoteEnd, quoteOpen, listFence. Respect explicit fence closure and implicit ends of list/quote containers. Keep literal comments in genuine code while excluding subsequent teacher notes. Verify line 4 warning in quoteOpen. Include quoteCode, both fence types and nested controls.
- FIND-04 Major. multiSlash and slashClose. A backslash inside code is literal before closing backticks. Preserve the example and following slide 1.1 with no false warning. Test escaped openers outside code separately. Retain lostSlide and multiline controls.
- FIND-07 Minor. Apply the full matrix.md evidence audit. Restore independent keyboard Right from 3.3 after resetting, keeping toolbar Next and direct Down. Assert actual logical references separately from positions. Prove blank output with exact normalized text checks, not empty substring checks. Inspect lostSlide on the first slide before moving. Distinguish unfinished line 1 from the Visible-prefixed line 3 variant, fitting versus incomplete overflow targets, and the 50-paragraph browser case. Cite the correct first-delivery logs and distinguish evidence from different fixtures.

Run the full independent 33-case comparison and paired browser checks through the final scenario. Keep original probes unchanged. Adapt only isolated copies for target identity and expected corrected behavior, record diffs and verify assertions actually execute. Add independently chosen combinations beyond the named cases, including real code directly beside private notes. Verify original teacher text, public Markdown, actual Current/Next, Audience and local rendering, warnings and synchronization. Check active and subsequent slides. Confirm both marker absence for private notes and marker preservation for literal examples. Verify zero false warnings for valid code. Recheck all-hidden recovery, visibility-only overflow refresh, both unchanged demo decks and the 135,168-movement oracle.

Run npm test, npm run build, npx playwright test and npx playwright test --workers=1. Record failures, limitations, exact commands and browser versions. Do not claim a stopped probe passed. Keep the two checkpoints within one delivery.

## Handoff

Prepare review/0.4B/R2/Glimt-0.4B-R2.zip with cleaned full source, complete Git-baseline diff including additions, separate R1-to-R2 delta, assignments, review evidence, reproducible tests and probes, per-finding causes and changes, and an exact fixture-to-evidence matrix. Verify both replays, whitespace, archive integrity and exclusions. Preserve previous archives. Report residual risks, skipped checks and exact package path. Stop ready for fresh independent OpenCode re-review. No commit, push, acceptance or closure.
