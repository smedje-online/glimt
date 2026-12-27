# Glimt 0.4B-R5 | Slide retention and evidence corrections

Junie · 27 December 2026 · assignments/Glimt-0.4B-Junie-R5.md

Correct R4-P1, R4-P2, R4-E1 and R4-E2 in one focused handoff. Preserve the successful R4 structured rendering and passing controls. No design revision. Follow AGENTS.md, STATUS.md, the Smedje Development Guide and accepted docs/design/v0.4.md, especially B.3–B.5, B.9, NM.7/10/11 and ARCH-01–05. Report to Lars in Danish. Write technical material in English.

## Starting point

Use the uncommitted feature/0.4b-document-model-navigation work in smedje-online/glimt against 6754e37772aeefc2dbfec12d95999428d86ba82a. Record actual HEAD, index, versions and relevant working state. Compare scoped files with the submitted R4 source. Preserve existing work and all earlier review material. Never inspect, hash or package the private colleagues deck.

- review/0.4B/R4/Glimt-0.4B-R4.zip SHA-256 799c17b168c319235da6b9597c80b93654f9326e592cfc1ed427689c1ae8a597.
- review/0.4B/opencode-review-R4/Glimt-0.4B-independent-review-R4.zip SHA-256 67cf0f3a8a53dba3948df6bf294df62546f03cd6c2478066b40550703bd94bf1. Locate by filename if moved. Read report.md, matrix.md, reproduce.md and the relevant model, browser, guard and metrics probes. Use the exact reported inputs. R4 remains Changes requested.

## Product corrections

Reproduce the two failures on R4 before editing. Add durable tests. Distinguish whether a segment contains non-whitespace source from whether Markdown emits visible blocks. Apply the established whitespace rule to the original segment after authoritative splitting. Preserve public interpretation for content-bearing segments. Keep private notes private. Do not infer existence from HTML, emitted tokens or a lossy compatibility string. Avoid special-casing link syntax or individual whitespace characters.

1. **R4-P1 Major.** A reference definition alone, such as `[a]: /url`, is non-whitespace Markdown even if it emits no public block. Retain one navigable blank-looking slide without EMPTY_DOCUMENT. Verify the leading case `[a]: /url\n\n---\n# B` and trailing case `# B\n---\n[a]: /url`. Require two slides, exact empty output for the definition, correct numbering, initial position and navigation both ways. Test internal and repeated boundaries, same-slide references, genuine whitespace edges and zero-slide rejection. Do not introduce cross-slide resolution.
2. **R4-P2 Minor.** In `# A\n---\n\u00a0\n\n---\n# B` use a real NBSP and repeat with 500. Keep the middle slide, inherited rank, normal position and navigation. Require empty public block output, empty HTML and no spurious overflow or diagnostic in Presenter and Audience. Check Overview and local mode. Distinguish presentation blank from blackout. Preserve the public NBSP paragraph in `\u00a0\n## H`, ordinary code whitespace, note-only edges and empty notes. Test mixed whitespace and ASCII controls.

Keep the structured rendering path. Do not revive string reparsing or alter the navigation model. Record the compatibility-string newline limitation and token-map line-count observation as follow-ups. Do not expand scope to redesign these fields, future synchronization or deferred C–F features.

## Evidence corrections

3. **R4-E1 Minor.** Harden the scale probe. Reject missing or impossible counters, including the independent guard's one input unit and zero tokens in deck-1000-notes. Derive expected source-plus-segment volumes and token checks independently for each workload. Preserve legitimate zero counts for empty input, zero render parses and invalid-tail short circuiting. Exercise both negative controls on disposable copies and show nonzero exits for the intended reasons. Rerun default and export modes across all 16 rows. Compare counters with the independent measurements, allowing timing variation.
4. **R4-E2 Minor.** Restore the exact R3 red adjacent-list comparison `1. A\nN\nN\n1. B` where each N expands to a complete three-line private fence. Use the preserved R3 source in isolation. Record actual R3 and R5 observations. Attribute Next coverage to a real multi-slide run with an actual next slide. Verify its DOM rather than the end placeholder. Supply reproducible diffs for the adapted R4 review probes against their exact originals. Map inherited FIND-01–13 and ARCH-FIND-01–08 to their current disposition by referencing existing evidence and updating affected rows. Include the six R3 dispositions and four R4 outcomes. Do not rerun retired comment rules or relabel historical evidence as fresh tests.

## Verification and delivery

Run targeted checks, npm test, npm run build, npx playwright test and npx playwright test --workers=1. Use real browser assertions for the paired slide cases and recheck the R3 list/code, note-length, privacy, Unicode, blank and navigation controls. Keep the original probes unchanged. Adapt only isolated copies and document changes. Report commands, versions, executed assertions, failures, limitations and any unverified scope.

Deliver review/0.4B/R5/Glimt-0.4B-R5.zip. Include this assignment, a complete cleaned runnable source snapshot, Git-base diff including additions, a focused R4-to-R5 diff, baseline and starting-state identification, a concise findings matrix, relevant tests, probe diffs, reproducible commands, results and remaining risks. Verify current archive integrity and diff consistency. Reference unchanged historical materials by digest and path. Do not reconstruct or repackage earlier deliveries. Exclude unrelated files, private data, dependencies, caches and build outputs. Return the path and external SHA-256.

No project documentation edits, dependency changes, staging, commits, pushes, releases, approval or closure. Stop for independent OpenCode re-review. Lars decides acceptance.
