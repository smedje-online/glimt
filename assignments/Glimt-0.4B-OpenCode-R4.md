# Glimt 0.4B-R4 | Independent remediation review

27 December 2026 · OpenCode · assignments/Glimt-0.4B-OpenCode-R4.md

Assess whether R4 resolves the six R3 findings without introducing regressions in 0.4B. Return an independent recommendation to Lars. Communicate in Danish and write technical evidence in English. No implementation, documentation edits, staging, commits, pushes, acceptance or closure. Keep all earlier evidence intact. Never inspect, hash or include the private colleagues deck.

## Target and authority

Read AGENTS.md, STATUS.md, docs/design/v0.4.md, docs/architecture.md, docs/markdown.md and the Smedje Development Guide. Apply the accepted DESIGN-R1 B obligations and assignments/Glimt-0.4B-Junie-R4.md, copied as assignment.md in the submission. Consult the R3 assignment under provenance/inputs/ for inherited obligations. The approved design governs over historical tests. Lars decides acceptance. R3 received Changes requested.

- Target review/0.4B/R4/Glimt-0.4B-R4.zip SHA-256 799c17b168c319235da6b9597c80b93654f9326e592cfc1ed427689c1ae8a597.
- Prior independent report review/0.4B/opencode-review-R3/Glimt-0.4B-independent-review-R3.zip SHA-256 f617df300a8b7e5963c6fd477f55f2c48757ffd183b877417c259499a63973f3. Read report.md and relevant original probes, requirements, prior findings and scaling notes. Locate by filename if moved.
- R3 submission SHA-256 3ba08c4c48b01775b6bc10d1647865d15e9058afebf4a93f68b2ea3cbed71a2b. Expected branch feature/0.4b-document-model-navigation at 6754e37772aeefc2dbfec12d95999428d86ba82a with uncommitted changes. Accepted design SHA-256 0347441d271b19f94be7f6414591d07cc1bf5c2015507259d5f0ecb204052201.

Record target identity and initial/final checkout and index state. Work in a clean extraction of source-snapshot.tar.gz outside project discovery. Compare the scoped R4 delta and relevant checkout files. Confirm the two active manifests and replay checks once using inspected package tools or equivalent. Report discrepancies and continue supported review. No historical archive reconstruction beyond the checks needed for this target.

## Review priorities

Use the original R3 observations as the red baseline. Independently establish expected outcomes from the design, original parser behavior and browser observations. Inspect actual assertions and add focused independent cases. Treat green probe exit codes and Junie's matrix as claims to verify. Continue through all six findings.

1. **R3-P1, public structure.** Verify ordered and bullet lists, list followed by indented code or continuation, separate indented code blocks, adjacent notes and nested public lists. Compare short and 60-line notes at a fixed viewport. Inspect final DOM, numbering, code ownership, geometry, overflow and private canaries across Presenter current/next, Audience, local mode, Overview and measurement paths. Check synchronization and console output. Preserve ordinary controls without notes.
2. **R3-P2, Unicode.** Test actual U+2028 and U+2029 in ignored parameters with both marker families. Verify exact info, opener, valid blank slide and genuine malformed controls.
3. **R3-P3, source fidelity.** Verify exact native trailing code text for the unclosed ordinary fence, initial NBSP paragraph before H2, inherited rank, edge blank handling and internal code whitespace.
4. **R3-E1, measurement.** Reproduce default and export modes per reproduction.md. Confirm the hook observes production ESM parsing with positive controls. Independently check representative counts and volumes against the implementation. Inspect all 16 workload rows including malformed tails, zero controls, growing decks and dense single slides. Distinguish full-document, per-segment, helper and rendering work. Zero rendering reparses can be correct. Verify export, helper cost and no invalid candidate rendering. Avoid hardware-specific thresholds.
5. **R3-E2, evidence replay.** Check the repaired adaptation diff against the supplied source and expected output. Confirm the selected historical manifest covers its declared scope and excludes itself. Distinguish preserved historical evidence from active verification.
6. **R3-E3, executed coverage.** Check literal T13, T14 LF/CRLF, paired T04 and T11, nested T08 startup, incomplete and no-destination badges and list/continuation assertions. Independently reset Right, toolbar Next and Down on both the agenda and demo 3.3. Compare references and positions with the R3 review. Identify skipped assertions or weaker substitutes.

## Specific R4 regression risks

Inspect publicTokensFor, publicMarkdownFor, sanitizePublicToken, projectPublicSlides and renderPublicSlide. R4 parses the whole document and parses each candidate slide again. Establish whether the second pass respects the authoritative classification and the cost bounds of ARCH-03/05. Additional parsing alone does not demonstrate a defect. Compare original block ownership, relative fence locations and public output after separators, CRLF, multiple slides, list contexts, adjacent notes and reference definitions. Separate unresolved cross-slide reference policy from verified B regressions.

Check for note text or private info in nested token fields, compatibility strings and actual public paths. Verify production slides use structured rendering even with zero public blocks. Distinguish source access from public disclosure. Check ordinary links, escaping and raw HTML settings. Examine the Vitest exclusions, fixture-server HMR change and fullscreen assertion for lost coverage. Exercise representative navigation, visibility, blackout and diagnostic controls. Do not demand future C–F features.

Run npm ci, npm test, npm run build, npx playwright test and npx playwright test --workers=1 in isolation. Record versions, actual counts, failures and limitations. Reuse an existing verified run for multiple checks within this review. Keep a short progress note with the target digest, completed checks and remaining work so an interruption does not require restarting.

## Handoff

Return review/0.4B/opencode-review-R4/Glimt-0.4B-independent-review-R4.zip. Include this assignment, a concise report, six-row disposition matrix, independent probes with reproduction instructions, relevant logs, scope and target identity. Reference the unchanged target by digest. Do not duplicate source archives or rebuild prior packages. Verify archive readability and report its external SHA-256.

Lead with the recommendation. For each unresolved or new finding give severity, requirement, minimal input, expected and actual behavior, file and line evidence, impact and retest criterion. Separate product defects, evidence limitations and open design questions. State unverified scope. Stop for Lars and ChatGPT to assess the result.
