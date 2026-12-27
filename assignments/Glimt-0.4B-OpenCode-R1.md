# OpenCode | Glimt 0.4B | Independent re-review R1

Use a fresh review context. Assess the exact R1 delivery against the approved B contract and disposition each of FIND-01 through FIND-07 independently. Lars owns acceptance. Junie owns remediation. No implementation or tracked documentation edits, staging, commits, pushes or closure.

## Establish identity

Work in smedje-online/glimt on feature/0.4b-document-model-navigation. Record checkout, HEAD, tool versions and working state. Preserve all user work and earlier evidence. Do not inspect or package the private colleagues deck.

- Git baseline 6754e37772aeefc2dbfec12d95999428d86ba82a
- Original review/0.4B/review.zip SHA-256 d3c4a3a26f1f1d51e4aaee9b3565cc05b7b2e7d90932492bed8ddaf6dab96f9f
- Target review/0.4B/R1/Glimt-0.4B-R1.zip SHA-256 d39f92e1995acd7340ac724af2c79e6735565b968374544c518dbb285ab9dc20

Read AGENTS.md, STATUS.md, docs/design/v0.4.md including the revised matrix and the Smedje development guide at 05c9ac922a188999ca909e8be365625dc753041c. Use the three assignments in inputs/ and the first report, coverage, evidence and probes in prior/opencode-review/. Inspect paths and scripts before use. Verify both patch replays in separate isolated trees against the supplied snapshot, including additions. Compare with checkout, report drift and identify which files were tested. Inspect all R1 changes in context. Keep the approved B scope and prior severity history.

## Independent verification

Derive expected outcomes from the requirements before consulting Junie's results. Repeat the original failing cases on the original delivery and R1. Preserve original probes. In a separate review copy adapt version-specific assertions, including browser.mjs expecting two slides for tail and audit.py expecting the first delivery in the checkout. Record adaptations, the corrected expectations and results. Run the entire browser probe through its last scenario. A stopped run gives no evidence for later scenarios.

- FIND-01–03. Check prefix, only, unfinished, tail and rule, plus new combinations. Use synthetic private markers. Compare retained source, public Markdown, hierarchy, Presenter previews, actual Audience and local mode, diagnostic locations, Audience console and sync messages. Require one slide for tail with no exposed note. Check genuine code as a positive control.
- FIND-04–05. Check lostSlide, multiline, missedWarning and hiddenFence. Vary backtick lengths, tilde fences, indentation and quoted or list contexts. Compare real code spans and block boundaries with markdown-it. Verify exact slide counts, ranks, references and Presenter warnings. Challenge scanner and renderer agreement with independently chosen fixtures within B.
- FIND-06. After measurements settle, hide and restore siblings and ancestors without moving. Compare Next content and badge immediately for overflow, incomplete measurement, fitting content and no destination. Confirm Current and navigation stay consistent.
- FIND-07. Audit each corrected claim against the actual starting state, action and assertion. Verify 3.3 preview and direct Down separately, roots 4 and 5, Up from 4 with 1 and 3 hidden, six levels both ways, disabled endpoints and HTTP Next/Right. Distinguish logical references from positions.

Run npm test, npm run build, npx playwright test and npx playwright test --workers=1. Verify the independent navigation model and two-window blackout recovery. Record exact commands, failures and limitations. Check for regressions and weakened tests. Separate pre-existing issues and deferred D timing from B obligations. Do not infer visible projection from DOM timing alone.

## Handoff

Write only ignored review artifacts under review/0.4B/opencode-review-R1/. Return a self-contained Glimt-0.4B-independent-review-R1.zip with English report, per-finding matrix, relevant logs, independent fixtures, probe changes and reproducible commands. For each original ID state resolved, partial, unresolved or unverified with evidence. Give distinct new findings new IDs starting at FIND-08 with severity, requirement, source location, impact, expected/observed outcomes and reproduction. Explain any residual risks, give an independent recommendation and a brief Danish summary with exact paths. Stop for Lars and ChatGPT.
