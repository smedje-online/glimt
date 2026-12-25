# OpenCode assignment | Glimt 0.4B-DESIGN | Design Baseline Revision

25 December 2026 · smedje-online/glimt · Extended · Documentation only

## Purpose and authority

Prepare the revised v0.4 design, delivery plan and acceptance criteria for independent review. This assignment contains Lars's decisions and requires no planning conversation. The existing HTTP demo illustrates the reason for the revision. Its agenda is a child of the opening slide, yet the teacher expects Right to display it. Hierarchy groups content. Ordinary navigation visits all visible slides.

DP-01 and 0.4A were accepted and closed on 25 December 2026. Preserve their original acceptance evidence and assignments. The approved 0.4A baseline governs everything outside the changes below. These decisions supersede conflicting behavior for the proposed revision. Mark the revision pending independent review by ChatGPT and acceptance by Lars. The implemented baseline remains v0.3.0.

Read AGENTS.md, STATUS.md, README.md, docs/design/v0.4.md, docs/project-foundation.md, docs/architecture.md, docs/markdown.md and assignments/Glimt-0.4A-OpenCode.md. Follow https://github.com/smedje-online/development-practices/blob/main/DEVELOPMENT-GUIDE.md and applicable templates. Record checkout, branch, HEAD, working state and guide revision. Preserve unrelated work. Report material conflicts or unavailable sources explicitly.

Inspect source and tests to distinguish current behavior from design. Include document parsing, runtime, renderer, main, keyboard shortcuts, presentation mode, Presenter, Audience, overview, synchronization and the HTTP demo. Treat existing behavior as evidence only.

## Deliverables

1. Revise docs/design/v0.4.md as the single design reference. Update glossary, rationale, examples, ownership, delivery plan, decision matrix, open questions and risks together. Keep the v0.4 milestone and iteration identifiers.
2. Update STATUS.md to reflect the pending revision. Make only necessary consistency edits to other project documentation. Keep descriptions of implemented v0.3.0 behavior historically accurate. Retain this assignment unchanged under assignments/Glimt-0.4B-DESIGN-OpenCode.md if supplied outside the repository.
3. Include a traceable change record mapping B.1–B.12 and N.1–N.5 to affected baseline IDs, owning iterations and acceptance checks. Keep original IDs traceable. Mark replaced or retired requirements explicitly, splitting mixed ranges where needed. Never silently reuse an ID for unrelated behavior. Preserve all unaffected decisions.
4. Prepare the independent review package specified below. Use English throughout.

No code, tests, fixtures, demo content, dependencies, configuration, Junie assignment, commit, push, merge, tag or release. Do not reopen 0.4A or claim acceptance of the revision.

## Product decisions

### Document interpretation

- B.1 Markdown takes precedence. Only a top-level thematic break written as exactly three contiguous hyphens splits slides. A Setext underline remains part of its heading. Blank lines around separators are recommended, never mandatory.
- B.2 Accept Markdown-permitted indentation and trailing whitespace. Exclude longer runs, spaced hyphens, asterisks and underscores. Respect block context, including lists, quotes, fenced and indented code. Preserve meaningful indentation at slide boundaries.
- B.3 Discard all leading and trailing whitespace-only sections without warning. Preserve each internal blank slide between content-bearing slides. Include it in numbering, navigation and inherited rank. It is an ordinary slide, distinct from blackout.
- B.4 A comment-only slide counts as content even at either edge. Retain private material for the teacher. Students see a blank slide. Actual notes UI remains deferred.
- B.5 Ignore separators and headings inside HTML comments, including multiline comments. An unclosed comment consumes the remainder and emits a Presenter warning. Preserve literal comment examples in code. Keep raw HTML rendering disabled. Leading comments do not determine rank.
- B.9 Parsing may yield zero slides. Block activation and show a useful Presenter error. Never synthesize a slide. A valid document with zero visible slides remains active.
- B.12 Produce structured diagnostics with code, severity, message and relevant location where available. Warn on skipped heading ranks and unterminated comments. In B, report warnings in the Presenter console and show blocking errors visibly to the presenter. Carry diagnostics forward to C validation and E Presenter UI. Keep them out of Audience. Avoid prescribing an API.

Keep the agreed first substantive block rule, H1–H6, inherited rank, nearest preceding smaller rank, actual sibling numbering, gap warnings and stable references under hiding. Retire configurable splitting as already planned.

### Navigation and visibility

- N.1 Right advances a fragment, then moves in document order when exhausted. Left reverses a fragment, then moves backward in document order at step zero. Visit every effectively visible slide at every depth. B has zero fragment steps. Restore remembered slide progress from C.
- N.2 A section consists of one root and its entire subtree. Section jumps target the next or previous visible root relative to the containing root. Skip remaining steps and preserve progress. From a descendant, previous section means the preceding root, never the current root. Without a valid destination stay put.
- N.3 Down selects next section and Up previous section. Space and Page Down follow Right, Page Up follows Left. Tab retains focus traversal. Keep all four arrows local to Slide Overview while open. Preserve other existing input contexts. Remove parent/child arrow behavior.
- N.4 Retire last-visited-child memory everywhere, including direct jumps, session recovery and tests. Preserve per-slide fragment memory and the separate planned Overview Return point. B.8 is withdrawn.
- B.6 Allow hiding every root. Preserve active position and progress through blackout. With no visible destinations, navigation stays put. Keep Overview, visibility editing and Show All Slides available. Preserve explicit descendant flags under inherited hiding. Show All clears every explicit flag.
- N.5 replaces B.7. During blackout ignore active fragment steps. Left/Right seek the nearest visible slide in the requested document direction. Up/Down seek the previous/next visible section. Preserve the hidden slide's saved step. Stay black if no destination exists. Restore display when the current slide becomes effectively visible or navigation reaches a visible slide.
- B.10 Home and End select the first and last visible roots, preserving memory. With no visible root stay put.
- B.11 Plan a dedicated English Introducing Glimt presentation as the active demo, demonstrating implemented features through realistic content. Keep the HTTP/API example unchanged. Lars and ChatGPT will prepare content separately. Keep technical edge cases in separate fixtures. Record this dependency without switching imports or writing material here.

## Cross-iteration consistency

- B covers hierarchy, numbering, sequential and section navigation, visibility, blackout and initial diagnostics. Preserve local and existing two-window behavior. Check for last-visible guards in runtime hiding, state application and Overview. Document one coherent navigation policy for commands, availability and previews. Avoid prescribing concrete data structures or APIs.
- C retains step resolution, slide progress and reset design. Remove child-memory dependencies. Preserve unresolved reset semantics.
- D retains Presenter ownership, audience-safe projection, explicit hidden indices, compatible recovery and revision safeguards. Remove child history from compatibility and recovery. Preserve the rest of the session model.
- E Next preview shows the next visible slide in document order, including descendants, regardless of remaining current steps. Reconcile toolbar, help, progress, child information, Overview, diagnostics and Return. Preserve approved root-based progress and local sibling progress. Child counts convey structure without implying a Down-to-child action. Keep undecided display details open.
- F refresh integration and regression scenarios. Retain separate independent review and product acceptance. Keep the plan for one coherent Junie B assignment and reassessment after OpenCode's first independent implementation review.

Remove resolved B questions from the active backlog. Preserve later open issues, including reset, Return, recovery and zero-visible progress presentation. Flag any genuine ambiguity with its affected iteration. Do not silently decide additional product behavior.

## Required acceptance examples

Include expected results and iteration ownership in the revised matrix. These are specifications for future tests. Do not report them as executed product checks.

1. Prose immediately followed by three hyphens forms Setext H2. An ATX heading immediately followed by a valid separator and another ATX heading yields two slides. Cover allowed whitespace, longer rules, nested blocks and leading indented code.
2. Surround two content slides with repeated edge separators and separate them with three valid separators. Expect exactly two internal blank slides. Verify numbering and rank inheritance. An all-separator document blocks activation. A comment-only document yields one slide.
3. Hide apparent headings and boundaries in a multiline comment. Repeat without closure and verify warning and privacy. Verify literal code examples survive. Retain rank-gap and six-level cases.
4. Use this ordered fixture with zero steps. Right traverses 1, 1.1, 1.2, 2, 2.1, 2.1.1, 2.1.2, 2.2, 3, 3.1, 4. Left reverses it. From 2.1.2 Up reaches 1 and Down reaches 3. End reaches 4. Check outer limits, hidden roots, aliases and Overview focus.
5. From 1.2 take Down, Up, Right. Expect 2, 1, 1.1. No branch resumption. From C verify partial fragment progress survives section jumps, direct visits and blackout.
6. At 2.1.2 hide root 2. Test each key independently from that position. Right reaches 3, Left 1.2, Down 3, Up 1. If only 2.1 is hidden, expect 2.2, 2, 3, 1 respectively. Check all-hidden state in both windows, restoration, overlapping explicit and inherited flags and Show All.
7. For the existing HTTP deck, Right from the opening reaches Dagens program. Next preview agrees. Keep this check separate from proposing new demo content.

## Verification and handoff

Compare the complete original matrix and revised matrix. Account for all original decisions, all 17 planning IDs and every changed acceptance expectation. Search for stale references to optional branches, implicit skipping, child resumption, disabled Down, former blackout escape rules and last-visible guards. Distinguish historical descriptions from active requirements. Check links, anchors, changed paths, whitespace including new files, scope and review exclusion. Run applicable documentation checks. Report exact commands, results, limitations and skipped checks.

Under ignored review/0.4B-DESIGN/ prepare a self-contained review ZIP following the Smedje template. Include baseline SHA, working state, assignment, full relevant source snapshot, complete diff including new documents, decision mapping, summary, checks, risks and open issues. Exclude recursive review files, secrets, personal data, caches and build output. Verify archive readability and contents. Keep ignored review paths as plain text in tracked documents.

Report changed files, baseline, verification, remaining decisions and exact local ZIP path. Stop ready for independent review by ChatGPT. Lars decides acceptance.
