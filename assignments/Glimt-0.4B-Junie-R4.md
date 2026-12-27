# Glimt 0.4B-R4 | Preserve public Markdown structure and repair review evidence

Junie · 26 December 2026 · assignments/Glimt-0.4B-Junie-R4.md

Deliver one focused remediation of all six verified R3 findings. Preserve passing 0.4B behavior. R3 received Changes requested. DESIGN-R1 remains approved and v0.3.0 remains the completed product baseline. No new design decisions, acceptance or closure. Communicate in Danish, write technical evidence and code in English.

## Inputs and safeguards

Read AGENTS.md, STATUS.md, docs/design/v0.4.md, docs/architecture.md, docs/markdown.md, docs/project-foundation.md, assignments/Glimt-0.4B-Junie-R3.md and the Smedje Development Guide. All applicable R3 implementation and verification obligations continue. This assignment supersedes the delivery path and delta baseline. Follow the approved B scope, NM.1–12, ARCH-01–05, T01–T14 and N.1–5. Do not revive comment masking, add dependencies, change navigation semantics, implement C–F features or edit project documentation.

- Expected smedje-online/glimt branch feature/0.4b-document-model-navigation at 6754e37772aeefc2dbfec12d95999428d86ba82a with uncommitted R3.
- review/0.4B/R3/Glimt-0.4B-R3.zip SHA-256 3ba08c4c48b01775b6bc10d1647865d15e9058afebf4a93f68b2ea3cbed71a2b.
- review/0.4B/opencode-review-R3/Glimt-0.4B-independent-review-R3.zip SHA-256 f617df300a8b7e5963c6fd477f55f2c48757ffd183b877417c259499a63973f3. Locate by filename if moved. Read report.md, requirements.md, prior-findings.md, scaling.md, reproduce.md, provenance.md and relevant probes and logs. Preserve original evidence unchanged.

Record branch, HEAD, versions, index and actual starting state. Compare scoped files with the submitted R3 snapshot and distinguish intervening edits. Preserve unrelated work. Never inspect, hash or package the private colleagues deck. Use isolated copies and explicit inventories. No checkout reset, staging, commits, pushes, tags, merges or releases. Stop affected edits if inputs conflict or a design change is needed.

## Checkpoint 1 — Reproduce, then correct the product

Capture red results against the exact R3 source before changes. Add lasting regression tests. Use an independent expected result derived from original markdown-it tokens and original environment with only recognized private fences excluded. Avoid circular comparisons against the production projection. Preserve normal linkification, escaping, HTML-disabled settings, reference behavior and renderer ownership.

### R3-P1 Major — ARCH-03, B.5, NM.4

The public projection blanks note lines and reparses the resulting slide text. This loses original structure and allows note length to control public layout. Preserve public block boundaries, nesting, attributes, list tightness and code ownership from the authoritative interpretation through final rendering. Prefer carrying the parsed public structure into the renderer through a narrow typed interface. Keep runtime and views Markdown-independent. Ensure projected objects, including nested metadata, contain no private records, bodies, info or private source. Do not pass an unfiltered parser environment to views. No per-pattern blank-line, sentinel or list-specific workaround. Explain the chosen data flow and bounded cost.

Use the review's exact ordered, bullet, codeList, continuation, code, longCode, adjacent and nested cases. Require separate tight list containers with numbering restarting at 1, an independent code block or paragraph after a list, and two independent indented code blocks. Compare short and 60-line note bodies for identical public block structure, layout and overflow under identical viewport and font conditions. Check Presenter current/next, Audience, local mode, Overview thumbnails and overflow measurements. Preserve direct, empty, different-marker, Setext, table, quote, reference, fenced-code and privacy controls. Check public HTML and DOM rather than text alone. Keep cross-slide reference policy unchanged and flag genuine ambiguity.

### R3-P2 Minor — Valid Unicode parameters

Reproduce the unicode records using actual U+2028 and U+2029 inside ignored parameters, independently for tilde and backtick fences. Preserve exact info and original opener line. A complete fence produces a private note and valid blank slide. Use parser-authoritative recognition and retain blocking diagnostics for real missing closers and nested notes. Check CRLF, longer closers and literal lookalikes.

### R3-P3 Minor — Edge trimming

Reproduce tail and nbsp without notes. Preserve native code text including the final newline for the ordinary unclosed JavaScript fence in the report. Preserve the initial nonbreaking-space paragraph before H2 and the inherited rank. Compare exact native public blocks and code text. Distinguish whitespace-only edge segments under B.3 from whitespace in content-bearing segments. Keep internal blanks and notes-only slides.

## Checkpoint 2 — Correct the evidence and verify integration

- R3-E1 Major. Instrument the actual production parser paths including ESM. Demonstrate hook identity or equivalent positive controls. Fail on missing metrics, unexpected zero work or inconsistent units. Account for any rendering changes under P1. A token renderer may correctly have zero render reparses. Count rendering separately and require no rendering of invalid candidates. Fix the export path including dirname. Run default and --write-results modes from the clean packaged setup. Compare exported results to logs from the same run. Repeat T12 zero controls and 1/100/1000 notes on one and many slides with malformed tails, input sizes, warmups, medians, scope volumes and helper scans. Explain growth without arbitrary time limits.
- R3-E2 Minor. Generate a complete adaptation diff with correct final newline and replay it against the stated original. Compare bytes to the adapted probe. Produce a valid scoped manifest for selected historical inputs without self-hashing or changing original evidence. Clearly label archived metadata. Verify every active manifest and both product diffs from clean extraction.
- R3-E3 Minor. Implement the literal T13 inputs and T14 LF and CRLF cases alongside existing variants. Exercise paired T04, exact T11 and nested T08 startup. Independently reset the demo at 3.3 position 12 before keyboard Right and toolbar Next (3.3.1 position 13) and Down (4 position 15). Reset the agenda before Right and Next (1.1 position 2) and Down (2 position 3). Check exact empty output, FIND-06 badges including incomplete and no-destination states, and list/continuation ownership. Reconcile every claimed PASS to assertions actually executed. Identify inherited, adapted, newly automated, deferred and unverified checks.

Run npm test, npm run build, npx playwright test and npx playwright test --workers=1. Reproduce relevant independent model, browser, join, navigation, helper and scaling checks in isolation. Some historical scripts assert the presence of defects. Preserve originals, document and diff adapted expectations, and verify the final scenario executes. Compare expected and actual output for each finding. Record failures and limitations honestly. Retest unaffected B behavior including hierarchy, visibility, blackout, diagnostics, demos and synchronization. No product approval by Junie.

## Single handoff

Deliver review/0.4B/R4/Glimt-0.4B-R4.zip under ignored review/. Include this assignment verbatim, provenance, concise design rationale, six-finding red/green matrix, B coverage and limitations, clean runnable source snapshot, complete Git-base diff and isolated R3-to-R4 delta including additions/deletions, exact replay inputs or reconstruction instructions, original/adapted probe provenance, reproducible scripts, raw measurements, browser results and logs. Verify both patch replays against the final snapshot, whitespace, archive inventory, checksums and clean extracted execution. Exclude private and unrelated files, dependencies, caches, builds and recursive archives. Report ZIP path and external SHA-256, changed files, results and remaining issues. Leave the index unchanged. Stop for fresh independent OpenCode review.
