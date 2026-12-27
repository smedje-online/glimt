# Junie implementation assignment | Glimt 0.4B

## Document Model & Hierarchical Navigation

25 December 2026 · Extended · One implementation and one complete handoff

## Objective

A teacher can open Introducing Glimt, advance through every visible slide in reading order, jump between sections and hide entire branches without losing the current position. Presenter controls, Next preview and Audience must agree. Demonstrate this in the existing application and in repeatable tests.

## Starting point and authority

Work in smedje-online/glimt from main at 6754e37772aeefc2dbfec12d95999428d86ba82a. The implemented baseline is v0.3.0. DP-01, 0.4A and the superseding 0.4B-DESIGN revision are accepted. This assignment covers the B slice of the revised v0.4 design. No earlier conversation is required.

Read AGENTS.md, STATUS.md, docs/design/v0.4.md (especially change record, delivery plan and decision matrix), docs/project-foundation.md, docs/architecture.md and docs/markdown.md. Follow the Smedje Development Guide and templates at https://github.com/smedje-online/development-practices/tree/05c9ac922a188999ca909e8be365625dc753041c. Inspect the actual source and tests. The approved revised design governs target behavior. Earlier assignments and v0.3 descriptions provide history. In particular N.5 replaces B.7 and N.4 withdraws B.8.

B.11 has already been delivered before implementation. Despite older planning text in STATUS.md and the design backlog, src/main.ts already imports src/demos/introducing-glimt.md?raw. Preserve that import and both official and HTTP demo files byte-for-byte. Keep the private colleagues presentation outside the project. Report stale planning text for OpenCode.

Record branch, HEAD, working tree including untracked paths, tool versions and baseline checks. Distinguish the supplied assignment and pre-existing changes from your work. Preserve unrelated work. If the checkout differs, inspect and report the delta before relying on it. Escalate conflicting product requirements or a material baseline mismatch to Lars. Do not reset the checkout.

Lars owns product decisions and acceptance. ChatGPT owns planning and architecture discussions. Junie implements and tests. OpenCode independently reviews in a fresh context and owns tracked documentation updates. These work packages describe one coherent delivery. Choose the internal implementation sequence and small, testable interfaces. No intermediate approvals are required for routine implementation choices.

## WP1 — Markdown and document boundaries

Cover DOC-01–09, B.1–B.5 and B.9.

- Use markdown-it block context. Only a top-level thematic break spelled exactly three contiguous hyphens splits slides. Permit Markdown-valid indentation and trailing whitespace. Respect Setext headings. Blank lines around separators are optional. Headings, longer rules, spaced hyphens, stars, underscores, nested list or quote content and code examples never create boundaries.
- Remove configurable separator/heading/both strategies, heading-level settings and their callers. Replace obsolete strategy tests with evidence of the new contract. Keep parsing independent of DOM and renderer. Preserve meaningful indentation, including at the first line of a slide.
- Ignore structural markers inside HTML comments before they can affect splitting or rank. Preserve original teacher content and literal examples in code. Keep raw HTML disabled. Unclosed comments consume the remainder and warn Presenter. Never expose private comment contents in Audience rendering or diagnostics.
- Remove all whitespace-only segments at both outer edges. Preserve each internal blank as a numbered, navigable slide without a warning. A comment counts as content even at an edge. A comment-only slide displays blank. Distinguish blank content from visibility blackout.
- Zero slides may parse. Block startup with a useful visible presenter-side error before constructing a runtime requiring a slide. Handle both roles gracefully. Never insert an artificial slide. A nonempty all-hidden deck remains valid.

## WP2 — Hierarchy, references and initial diagnostics

Cover HIE-01–08, NAV-01–03 and B.12.

- Split first. After leading blanks and comments only a first substantive heading sets rank H1–H6. A later heading is ordinary content. An unheaded slide inherits the preceding effective rank, starting at rank 1.
- Parent is the nearest preceding slide of strictly smaller numeric rank, otherwise the slide is a root. Warn on skipped descending ranks without adding nodes. Distinguish rank from depth. Number actual siblings from one with dotted references stable under hiding. Preserve document order and expose structural relationships to runtime without Markdown or DOM dependencies.
- Produce structured diagnostics with code, severity, useful message and applicable location. Report rank gaps and unclosed comments as presenter-side console warnings. Blocking errors must be visible to the presenter. No diagnostic output to Audience, including its console and sync payload. Defer the full diagnostics UI to E.

## WP3 — Sequential and section navigation

Cover NAV-01–13, N.1–N.4 and B.10. B has zero fragment steps.

- Right, Space and Page Down select the next effectively visible slide in document order, including descendants. Left and Page Up reverse that order. Never skip a visible branch. Direct Overview jumps retain the selected visible destination.
- A section is a root and its entire subtree. Down selects the next visible root and Up the previous visible root relative to the containing root, including from deep descendants. Up never selects the current section's root. Home and End select the first and last visible roots. Stay put without a destination. Do not retain child history or build fragment state in B.
- Use one consistent runtime navigation policy for movement, destination queries, toolbar enabled states and Next preview. Preview the next visible slide even if it is a child. Preserve native focus, Tab, modifiers, button handling, dialogs and read-only Audience behavior. In Overview all four arrows still operate the grid. Check existing shortcut registry and help consistency without redesigning E controls.

## WP4 — Visibility, blackout and integration

Cover VIS-01–12 as revised, B.6 and N.5. VIS-10–11 child fallback and availability rules are retired.

- Effective hiding combines an explicit flag with any hidden ancestor. Preserve descendant flags and allow editing them under a hidden ancestor. Show All Slides clears all explicit flags. Do not renumber. Keep Overview and recovery controls available even when all slides are hidden.
- Hiding the active slide or any ancestor keeps the active position and blacks out Audience. Restore when all hiding causes clear or when navigation reaches a visible destination. During blackout apply the same document-order and section searches, starting from the hidden position and containing root. No destination means no movement and continued blackout.
- Remove last-visible restrictions across runtime mutation, state application, toolbar and Overview. Check visibility-only updates with unchanged index. Distinguish effective visibility for rendering from explicit flags for editing. Preserve direct local Presentation Mode and existing two-window index/visibility synchronization. Verify that receiving an all-hidden state cannot accidentally clear flags or expose content. Keep controls, preview, overflow and actual navigation coherent.

## WP5 — Acceptance evidence and regression

The approved decision matrix remains authoritative. Map every B-owned criterion, including B portions of shared rows, to test names or specific observed evidence. Mark later portions deferred. Use deterministic parser/runtime fixtures, integration tests and actual browser checks. Include at least the following cases.

1. Prose immediately followed by three hyphens becomes Setext H2. Consecutive lines '# A', '---', '## B' yield two slides. Test whitespace variants, nested and fenced cases, initial four-space code, literal comments, multiline and unclosed comments, and headings after comments versus after prose.
2. Place three valid separators between '# A' and '## B' with repeated separators at both edges. Expect 1, blank 2, blank 3, 3.1. Check comment-only edges and document, zero-slide input, and warning privacy.
3. H2, H2, H3, H1, H2 yields 1, 2, 2.1, 3, 3.1. Unheaded, H2, unheaded, H3 yields 1, 1.1, 1.2, 1.2.1. H1 to H4 yields one direct child and a warning. Exercise all six ranks.
4. Use this ordered fixture with all slides visible and zero steps. Right visits 1, 1.1, 1.2, 2, 2.1, 2.1.1, 2.1.2, 2.2, 3, 3.1, 4. Left exactly reverses it. From 1.2 press Down, Up, Right and expect 2, 1, 1.1. From 2.1.2 independently try Up and Down for 1 and 3. Hide 1 and 3 and repeat for no movement and 4. Hide only 1 and 4 and verify Home and End reach 2 and 3. Check limits and aliases.
5. Reset the fixture for each key. At 2.1.2 hide root 2. Right, Left, Down and Up independently yield 3, 1.2, 3 and 1. Hide only 2.1 instead and expect 2.2, 2, 3 and 1. Verify overlapping flags, restoration and stable references.
6. In a real browser check local mode and Presenter with Audience. Hide every root, then explicitly hide every slide. Verify blackout, unchanged position, no movement, usable Overview, independent flag edits and Show All recovery in both windows. Check toolbar, Next, keyboard focus, Overview grid and direct jumps. Record browser, steps and actual observations.
7. Launch the unchanged default demo. Expect 19 slides and five roots. The fenced Markdown example creates no extra slide or heading. From 3.3 (“The missing page”) Right and Next lead to 3.3.1 (“The clue is in the reply”), Down leads to 4. Verify the final root is “Present freely.” Check the unchanged src/demos/09-slides-HTTP-API-glimt.md separately through a fixture or test harness. Right and Next from 1 reach “Dagens program” at 1.1. Leave the default import intact.

Use the repository's npm workflow. Run npm test and npm run build before and after the change where possible. Inspect Playwright configuration and run the relevant browser suites with npx playwright test using installed project tooling. Include targeted browser evidence for the new paths. Adapt existing expectations tied to the previous demo or retired behavior with an explicit rationale. Preserve unrelated coverage. Run git diff --check and check new files separately. Report exact commands, outcomes, baseline failures and skipped checks. If blocked, record the concrete reason and remaining risk. Never infer a pass from code inspection.

## Boundaries and delivery

Use TypeScript, Vite, Vitest, markdown-it and existing browser APIs. Keep code, tests, UI strings and handoff material in English. Avoid unrelated refactors, new dependencies or architectural departures without approval. No YAML, fragment execution, resets, new protocol, storage, session recovery, Return, new progress design, final Overview styling, notes UI, transitions or animation. Preserve the existing separation of interpretation, rendering, state, views and transport. Do not implement speculative infrastructure for later iterations.

Write implementation notes, test evidence and required documentation follow-ups for OpenCode in ignored review/0.4B/. Keep tracked design, historical records, status and acceptance decisions unchanged. Preserve the supplied assignment. Do not commit, push, merge, tag, publish or release.

Prepare review/0.4B/Glimt-0.4B.zip for a fresh independent OpenCode review. Include the assignment, exact baseline SHA, branch and working state, full cleaned relevant source snapshot with new files, complete diff against the verified baseline including new deliverables, requirements-to-evidence mapping, implementation summary, test results, browser observations, documentation follow-ups, deviations, risks and unresolved issues. Identify pre-existing changes separately. Exclude review recursion, secrets, private data, dependencies, caches, IDE state and build output. Confirm review exclusion, archive readability, file inventory and consistency between diff and snapshot.

Stop at handoff. Report changed files, design choices, verification, limitations, new backlog items and exact local package path. Do not self-approve or mark 0.4B completed. OpenCode reviews independently, Lars and ChatGPT assess findings and task size, Junie remediates scoped findings, and Lars decides acceptance.
