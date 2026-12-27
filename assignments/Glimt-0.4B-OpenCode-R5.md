# Glimt 0.4B-R5 | Independent remediation review

27 December 2026 · OpenCode · assignments/Glimt-0.4B-OpenCode-R5.md

Review the R5 submission for Lars. Determine whether R4-P1, R4-P2, R4-E1 and R4-E2 are resolved and whether the changed paths introduce regressions. Communicate in Danish and write evidence in English. No implementation or project documentation edits, staging, commits, pushes, acceptance or closure. Do not inspect, hash or package the private colleagues deck.

## Target and scope

Follow AGENTS.md, STATUS.md, the Smedje Development Guide and approved docs/design/v0.4.md, especially B.3–B.5, B.9, NM.7/10/11 and ARCH-01–05. Read assignments/Glimt-0.4B-Junie-R5.md or the identical assignment.md in the ZIP. Use the independent R4 report and matrix as the finding baseline. R4 received Changes requested. Lars decides acceptance.

- review/0.4B/R5/Glimt-0.4B-R5.zip SHA-256 d08991797293513f4bd75df0f30616e6cfe44f768d790322c99cfb35b9ccd46f
- review/0.4B/opencode-review-R4/Glimt-0.4B-independent-review-R4.zip SHA-256 67cf0f3a8a53dba3948df6bf294df62546f03cd6c2478066b40550703bd94bf1
- review/0.4B/R4/Glimt-0.4B-R4.zip SHA-256 799c17b168c319235da6b9597c80b93654f9326e592cfc1ed427689c1ae8a597

Locate by filename if moved. Verify the target digest, manifest and scope. Check the focused delta against R4 and identify differences from the relevant working files. Expected branch feature/0.4b-document-model-navigation at 6754e37772aeefc2dbfec12d95999428d86ba82a with uncommitted changes. Review a clean extraction of source-snapshot.tar.gz outside project discovery. Record initial and final checkout and index state. Preserve previous evidence. Use existing verified historical results as controls. Do not rebuild earlier handoffs.

## Four independent decisions

1. **R4-P1 — slide retention.** Check the source-based predicate in src/document.ts and its interaction with split boundaries, heading rank, public blocks and EMPTY_DOCUMENT. Try `[a]: /url` alone, before and after a heading slide separated by a valid top-level break, and between slides. Expect blank HTML for a definition alone, retained positions and valid navigation. Check whitespace edges, repeated boundaries, same-slide references, empty notes and an unheaded segment after a non-root slide. Cross-slide link resolution is out of scope.
2. **R4-P2 — blank output.** Exercise `# A\n---\n\u00a0\n\n---\n# B` with actual NBSP characters, one and 500, plus mixed whitespace. Assert retained slide 2, inherited rank, empty structured rendering, no false overflow or warning and normal movement in both directions. Contrast with a discarded whitespace edge, an entirely blank document, the public paragraph before H2 in `\u00a0\n## H`, and code-owned whitespace. Observe actual Presenter/Audience DOM, Overview, local mode and blackout distinction. Check a fresh variation combining definitions, notes and whitespace. Separate native Markdown interpretation from product behavior.
3. **R4-E1 — measurement integrity.** Inspect the production hook and independent reference counters. Run the default and export modes and check the 16 workload rows including malformed tails. Independently confirm that one input unit and zero tokens substituted separately for deck-1000-notes fail for the intended reasons in disposable copies. Confirm valid zero counts still work, including no render reparses. Check how a whitespace-only segment affects measured work. Avoid machine-specific timing thresholds.
4. **R4-E2 — evidence accuracy.** Verify the exact adjacent ordered-list red case with two consecutive private notes against preserved R3 evidence and the corrected R5 result. Inspect the adapted probe diffs against the named originals. Verify actual Next coverage using a multi-slide destination rather than an end placeholder. Check the current finding matrix distinguishes inherited evidence, fresh checks and retired obligations. Do not repeat retired HTML-comment tests.

Run the locked install, npm test, npm run build, npx playwright test and npx playwright test --workers=1 once each in the isolated app. Inspect the two new test files and actual executed assertions. Use focused independent cases for the changed behavior and retain controls for R3 list/code boundaries, note privacy, Unicode, numbering and visibility. Reuse results across checks. Record exact commands, versions, outcomes and limitations. Continue through all four findings even if one fails. If interrupted, retain the target hash and completed checks.

## Handoff

Return review/0.4B/opencode-review-R5/Glimt-0.4B-independent-review-R5.zip with this assignment, concise report, four-row disposition matrix, independent probes or exact reproducible steps and relevant logs. Reference unchanged inputs by digest. No nested historical archives or duplicate source trees. Verify readability and return the ZIP path and external SHA-256.

Lead with the independent recommendation. For each unresolved or new issue give severity, requirement, minimal input, expected and actual result, file and line evidence, impact and retest criterion. Separate product failures from evidence gaps, observations and deferred work. State any unverified scope. Stop for Lars and ChatGPT to assess.
