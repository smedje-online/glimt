# Junie | Glimt 0.4B | Remediation R1

## Scope and evidence

Address FIND-01 through FIND-07 from OpenCode's first independent review as one focused revision. Begin on feature/0.4b-document-model-navigation with the existing uncommitted implementation against 6754e37772aeefc2dbfec12d95999428d86ba82a. Preserve unrelated work. Do not reset the branch. Verify the starting state against review/0.4B/review.zip (SHA-256 d3c4a3a26f1f1d51e4aaee9b3565cc05b7b2e7d90932492bed8ddaf6dab96f9f). Keep this archive and OpenCode's evidence intact.

Read AGENTS.md, the approved docs/design/v0.4.md, assignments/Glimt-0.4B-Junie.md and the independent report.md, coverage.md, evidence.md and associated probes/logs under review/0.4B/opencode-review/ or in Glimt-0.4B-independent-review.zip. Apply the original scope, English project conventions and Smedje development guide. Use the exact reported inputs and expected outcomes. Verify the source and probes before use. Use synthetic markers only.

## Corrections and regression criteria

First reproduce the failures against the original delivery. Add failing regression tests for the product defects and retain them after the fixes. Address shared causes across FIND-01–05. Ensure consistent interpretation of Markdown code, private comments, original separator spelling, public text, ranks and diagnostics. Do not implement a general Markdown parser, remove code examples, enable raw HTML or add dependencies. Preserve original teacher source, meaningful indentation and line mapping.

1. FIND-01 (critical, prefix). A comment before visible text must never create synthetic code indentation. With “<!-- PRIVATE --> Visible” only “Visible” is public. Exercise different prefix lengths and a following heading. Verify heading rank against visible content and preserve genuinely indented and fenced code.
2. FIND-02 (critical, only and unfinished). Backticks inside private comments cannot reveal content. Exercise single and multiple backticks, multiline notes and missing closure. A comment-only slide stays blank. Warn Presenter only for an unclosed note at its original line. Preserve comment examples inside real code.
3. FIND-03 (critical, tail and rule). A line containing three hyphens followed by a comment opener is not a standalone separator. Keep the opener and note in the source. Never expose the tail or discard a closed note. Test closed and unclosed cases, real boundaries alongside comments, Setext and permitted whitespace.
4. FIND-04 (major, lostSlide and multiline). Respect valid multiline inline code spans with different delimiter lengths. Literal comment syntax inside code remains visible even when it resembles an unfinished note. Preserve the following slide, references and absence of false warnings.
5. FIND-05 (major, missedWarning and hiddenFence). A fence inside a note must not alter later interpretation. Require the line 4 warning in missedWarning and one H2 slide with no note residue in hiddenFence. Exercise backticks, tildes and adjacent genuine code blocks.
6. FIND-06 (minor, overflow). Refresh Next content and its measurement indicator together after visibility changes without movement. Check hide and restore of a sibling and ancestor with known overflow, incomplete measurement, fitting content and no destination. No stale or missing badges. Preserve existing layout.
7. FIND-07 (minor, evidence and tests). Correct End to root 5 at 19/19 and root 4 to 15/19. Explicitly exercise Up from 4 with roots 1 and 3 hidden, sequential traversal of six ranks, Next before advancing from 3.3, Down directly from 3.3 and HTTP agenda preview and Right from 1. Reset starting positions between independent actions. Preserve boundary/disabled checks. Map each claim to the exact fixture, start reference, action, result and evidence type.

## Verification and handoff

For each privacy regression check the structural result, public Markdown, rendered Presenter previews, actual Audience and local Presentation Mode. Verify that true private markers do not reach those surfaces, Audience diagnostics or synchronization messages. Positive controls must show literal code examples. Capture the paired browser observations and the visibility-only refresh. Keep demos unchanged and private material outside the package.

Run npm test, npm run build, npx playwright test and npx playwright test --workers=1. Record versions, commands, actual results, skipped checks and pre/post evidence. Investigate intermittent failures separately. Do not broaden R1 to future D reload handling, legacy measurement logging, unrelated toolbar timing, documentation changes or later features.

Prepare review/0.4B/R1/Glimt-0.4B-R1.zip as a complete self-contained handoff including clean full snapshot, complete diff against the original Git baseline with new files, separate delta against the first delivery, assignments, review findings, updated mapping and evidence, and a per-finding account of reproduction, cause, changes, tests and remaining risk. Verify archive integrity, exclusions, whitespace and diff replay. Preserve the previous handoff unchanged. Report the exact path and any unresolved issues. Stop for fresh independent re-review by OpenCode. No commits, pushes, acceptance or closure.
