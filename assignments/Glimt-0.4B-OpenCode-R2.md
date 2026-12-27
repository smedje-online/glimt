# OpenCode | Glimt 0.4B | Independent re-review R2

Use a fresh review context. Determine whether the five outstanding findings are resolved and whether R2 introduces any regression. Lars owns acceptance. Junie owns remediation. Work in English and return a short Danish summary. No changes to implementation, tracked documentation, previous evidence or Git state.

## Target and scope

Review the uncommitted feature/0.4b-document-model-navigation delivery in smedje-online/glimt. Record branch, HEAD, tool versions and working state. Preserve unrelated work and keep the private colleagues deck out of all inspection and handoffs.

- Baseline 6754e37772aeefc2dbfec12d95999428d86ba82a
- review/0.4B/R2/Glimt-0.4B-R2.zip SHA-256 2367f55ea08383daa85a97b9898b5c3dba2e8130e5f406c694e719ade5d915dd
- Preserved R1 SHA-256 d39f92e1995acd7340ac724af2c79e6735565b968374544c518dbb285ab9dc20
- Independent R1 review SHA-256 fea8437f4097b3f1c8a1344388c0d35a4808c995e9e838566b4ce5a22599af26

Read AGENTS.md, STATUS.md, the approved revised docs/design/v0.4.md, the original and remediation assignments, R1 report and matrix, and the Smedje development guide at 05c9ac922a188999ca909e8be365625dc753041c. Verify archive identities and paths. Replay implementation.diff against Git and r1-to-r2.delta against R1 independently. Compare with the submitted snapshot and checkout. Report discrepancies and exact target tested.

## Independent checks

Derive expectations from the contract before relying on Junie's logs. Inspect all changes and any weakened or removed assertions. Use isolated clean copies. Maintain original probes unchanged and document any adaptations separately.

1. Repeat all 33 original model and paired Chromium cases on R1 and R2. Evaluate actual records against expected outcomes, including the final navigation and settled-overflow checks. Script exit status alone is insufficient. Verify previous resolutions FIND-01–03 and FIND-05–06.
2. FIND-08–10 Critical. Repeat crossHeading, crossUnclosed, crossList, paragraph, listIndent, indentOpen, quoteEnd, quoteOpen and listFence. Verify positive controls for true code, source retention, original line numbers, warnings, ranks, references and boundaries. Inspect rendered Presenter previews, Audience and local mode, console and sync traffic. Verify later slides and unclosed-note recovery.
3. FIND-04 Major. Verify multiSlash and slashClose plus escaped openers, multiline spans, different delimiter lengths and preserved following slides. Compare code boundaries against markdown-it with raw HTML disabled.
4. Independently sample new combinations of actual block and inline contexts. Examine whether marker substitution, prior note removal, line mapping or repeated parsing can change classification. Include genuine literal examples alongside private markers. Assess repeated whole-document parsing on representative decks with varying comment counts. Provide reproducible measurements if reporting a performance concern. Do not invent an acceptance threshold or expand scope.
5. FIND-07 Minor. Verify separate reset and keyboard Right from 3.3, toolbar Next, Down, logical references versus positions, HTTP agenda, six ranks and hidden-root navigation. Audit blank text and pre-movement assertions, warning locations, overflow fixtures and identified comparison logs against the R1 matrix.
6. Run npm test, npm run build, npx playwright test and npx playwright test --workers=1 on the clean submitted tree. Repeat the navigation oracle and paired blackout recovery. Record commands, environments, outcomes, stopped probes and skipped checks. Separately assess why the populated checkout collected review copies, distinguishing test discovery from product failures. Do not delete earlier worktrees or edit configuration. Avoid creating further discoverable test copies in the active checkout. Keep final review materials in the ignored review directory.

## Report

Produce review/0.4B/opencode-review-R2/Glimt-0.4B-independent-review-R2.zip with a report, FIND-01–10 matrix, exact reproduction instructions, probe sources and relevant logs. Preserve severity and distinguish resolved, partial, unresolved and unverified findings. Give new findings stable IDs from FIND-11 with impact, requirement, source location, evidence, expected/actual results and regression verification. Separate confirmed product issues from procedural observations and future D work. For any further critical disclosure identify the shared mechanism and architectural implications for Lars and ChatGPT. Do not initiate remediation.

Return exact paths and an independent recommendation. Stop before acceptance, documentation updates, commits or publication.
