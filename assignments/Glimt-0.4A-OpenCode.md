# OpenCode assignment | Glimt 0.4A | Architecture & Design Baseline

Product owner direction of 24 December 2026. Execute this documentation assignment in smedje-online/glimt. The decision record below is your input. You do not need the planning conversation.

## Objective and authority

Prepare a reviewable English design baseline for v0.4, Hierarchical Navigation & Fragments. Use Extended because document semantics, navigation, synchronization and recovery change together. The implemented baseline remains v0.3.0, an experimental prototype. No implementation is authorized. Product decisions below have been agreed. The documents you produce still require independent review and Lars's acceptance.

Read AGENTS.md, STATUS.md, README.md, docs/project-foundation.md, docs/architecture.md, docs/markdown.md and relevant tests and source. Follow https://github.com/smedje-online/development-practices/blob/main/DEVELOPMENT-GUIDE.md and its templates. Verify the actual checkout, branch, HEAD, working tree and relevant guide revision. Preserve unrelated work and distinguish pre-existing edits in the review evidence. If access or conflicting changes block a specific edit, report precisely and continue independent work. Do not invent evidence.

DP-01 established shared practices. The inspected GitHub STATUS.md still records remediation complete and product-owner acceptance pending. Check for subsequent explicit acceptance evidence. Update status only as supported. Preserve an unresolved acceptance as a separate item while documenting 0.4A planning.

## Documentation deliverables

1. Create a canonical design document, suggested path docs/design/v0.4.md. Keep stable IDs below, a glossary, observable examples, architectural responsibilities, open questions, deferred ideas and a decision-to-iteration/test matrix. Distinguish approved target behavior, current implementation and proposals. Consolidate superseded proposals using the final meanings below.
2. Record concise architecture decisions with context, alternatives and consequences for Markdown hierarchy, external definitions and authoritative session snapshots. Use existing conventions or clearly labeled sections of the design document. Link rather than duplicating normative text.
3. Reconcile STATUS.md, AGENTS.md, docs/project-foundation.md, docs/architecture.md and docs/markdown.md where needed. Check README and other entry points for stale links or contradictory roadmap claims. Preserve current usage instructions and historical version records. Keep project guidance concise and leave the shared process in the guide.
4. Set v0.4 to Hierarchical Navigation & Fragments and v0.5 to Transitions & Animations. Preserve Themes and advanced layouts and CLI/local server/offline HTML as future work in their existing relative order. Record their earlier slots and leave revised numbering pending owner approval. Do not silently drop or renumber other milestones.
5. Write the iteration outline and proposed acceptance checks below, with dependencies and intermediate limitations. No Junie implementation prompts yet.

Only edit project documentation and ignored review artifacts. No source, tests, dependencies, configuration, CI, generated product output, branch changes, commits, pushes, tags, merges or releases. No UX translation. Use English for technical work and Danish for the report to Lars.

## Agreed product decisions

### Content and structure

- DOC-01–02. A standalone top-level Markdown separator written as three hyphens splits slides. Headings never split slides. Respect Markdown block context including code fences. Identify unresolved separator edge cases explicitly.
- DOC-03–05. Only a heading as the first substantive block establishes the heading level. Ignore leading blanks and HTML comments. Later headings are ordinary content. Comments are reserved for presenter-only content. Never introduce Markdown presentation directives or enable raw HTML. Speaker-note UI remains separate work.
- DOC-06–09. Derive depth from Markdown H1 through H6. Retire alternative split strategies and hierarchy configuration in the target design. Earlier interpretation need not be preserved. Continue using markdown-it.
- HIE-01–04. Parent is the nearest preceding slide with a numerically smaller effective heading level. No such slide means a root. An unheaded slide inherits the previous effective heading level, with implicit H1 on the first slide.
- HIE-05–08. Warn on skipped levels when descending. Never invent intermediate slides. Derive one-based dotted references from actual sibling positions. Heading rank and navigation depth differ. H2, H2, H3, H1, H2 yields 1, 2, 2.1, 3, 3.1. Later H1 never reparents earlier slides. Distinguish stable-within-revision references from persistent identity across edits.

### Navigation, memory and visibility

- NAV-01–03. Derive hierarchy independently of splitting. Any level can contain fragments. NAV-04–05. Right reveals the next fragment, then advances to the next visible sibling, climbing to the next available sibling of an ancestor if necessary. Left hides the last revealed fragment, then goes to the previous visible sibling or the parent. Do not implicitly descend into a previous sibling's children.
- NAV-06–09. Down resumes the last visited visible child or enters the first visible child. Up returns directly to the parent. Forward from the last child continues beyond that branch. Presenter indicates available children.
- NAV-10–13. Restore the parent's fragment step. Back from the first child at step zero returns to its parent. Back from a root at step zero goes to the previous visible root regardless of route. Apply these rules through all supported levels. No destination means no movement.
- MEM-01–04. Remember fragment progress per slide and last visited child per parent for the session, including direct overview jumps. MEM-05–06. Explicit current-slide and whole-presentation reset are required. Exact reset effects and bindings remain open.
- VIS-01–06. Explicit hiding is independent of inherited hiding. Any hidden ancestor hides the branch. Restoring it preserves descendant choices. Skip effectively hidden destinations and retain logical numbering.
- VIS-07–09. Hiding the current slide or an ancestor blacks out Audience while retaining position and fragment step. Restore if effectively visible again. Allow navigation out. Overview shows all slides, distinguishes both hiding mechanisms and allows editing explicit flags under hidden ancestors.
- VIS-10–12. Down falls back to the first visible child if the remembered one is hidden. Disable when none are visible. Show All Slides clears all explicit flags.

### External presentation definitions

- PD-01–04. Markdown is the sole entry point. Zero or more optional YAML definitions can belong to a document. Each definition requires one source path relative to the definition file. Never copy Markdown text into selectors or require content IDs.
- PD-05–10. Discover the sibling <stem>.glimt.yaml by default. An explicit --definition selects a specific definition. --plain bypasses definitions. A source mismatch is an error. Markdown has no knowledge of definitions. These are future CLI semantics. Document the need to settle a minimal v0.4 input mechanism without implementing a CLI, server or general file picker.
- Use quoted logical slide keys, including "2", "2.1" and "2.10". Show this example as design input, not a working v0.3 command.

```yaml
source: http-api.md
slides:
  "2":
    fragments:
      - showEach: list.items
  "2.1":
    fragments:
      - show:
          - image
          - paragraph[2]
      - showEach:
          - code
          - list[2].items
```

- FRG-01–05. References use one-based type-local indices at the current structural level of each slide. Omission selects the first match without a warning even with multiple matches. Resolve against Markdown structure, independent of DOM. Content outside fragmented subtrees starts visible.
- FRG-06–10. Singular selects one, plural all matching siblings. Examples include list, lists, list.item[2], list[2].items, paragraph, images and code. Cover headings, paragraphs, ordered and unordered lists, items, code blocks, standalone images, quotes and tables. Flag unsettled selector vocabulary or aliases. No inline or code-line fragmentation in v0.4.
- FRG-11–15. show reveals its targets together. showEach creates one step per target. Expand plurals in document order and explicit sequences in YAML order. A singleton produces one step in either case. No mode or each property.
- FRG-16–18. Nested items follow their parent by default. Explicit descendant steps override inherited visibility. Showing list.item[1] then showEach on list.item[1].list.items reveals the parent text first, followed by its subitems.
- FRG-19–22. First reveal wins for duplicates. Drop empty steps, retain unique targets in partially redundant steps and warn about redundancy. Resolve explicit descendants before assessing whether an ancestor step has any visible effect.
- VAL-01–06. Warnings allow execution. Errors block the requested presentation or revision. Recover locally. A nested reveal scheduled before its hidden parent warns and makes the entire affected list visible from the start. Preserve all unrelated valid fragments.
- VAL-07–10. Invalid YAML, missing mandatory source or mismatched source block activation even on automatic discovery. Explicit plain mode remains possible. Presenter-only diagnostics identify location, problem and recovery where possible. Audience receives no diagnostics. Separate confirmed rules from proposals on missing targets, unknown actions, optional expect syntax and other unclassified cases.

### Runtime, synchronization and recovery

- SYN-01–04. Presenter owns the authoritative session and navigation. Centrally interpret the document, validate and resolve steps. Audience receives a snapshot of the interpreted hierarchy, audience-safe Markdown and resolved plan and renders locally through the shared renderer. Exclude comments reserved for notes, private metadata, original YAML and diagnostics. Do not serialize the entire internal document blindly. Document the need for deterministic element mapping between views.
- SYN-05–09. Synchronize active slide, fragment step and explicit hidden indices. Derive inherited visibility locally. Keep navigation memory with Presenter. Use BroadcastChannel and shared resources in v0.4. Defer cross-device transport, binary distribution and live editing. Preserve direct local Presentation Mode. Keep runtime independent of Markdown, DOM and transport.
- SES-01–05. Session lifetime follows the Presenter tab, surviving reload and ending on normal closure. Restore compatible active position, memory and hidden flags, without dialogs or in-flight animation.
- SES-06–08. Audience retains its last valid display including blackout on loss of Presenter. Rejoin using the current snapshot and state without replay. Support revisions within a session. Distinguish reconnecting an existing session from opening a new session.
- SES-09–13. Validate before activation. Preserve state when hierarchy and fragment structure match. Reset only affected slide fragment positions when fragment structure changes. On changed hierarchy offer the previous logical reference if available, without assuming content identity. Reset navigation memory and visibility on activation.
- SES-14–17. Automatically activate compatible edits. Record automatic activation of fragment-only changes with local reset as the working interpretation. Require explicit presenter confirmation for hierarchy changes. Invalid revisions leave Audience on its last good presentation. No transitions or animations during recovery.
- Document risks and proposed checks for navigation during join, stale updates, snapshot/state mismatch, reload during blackout, storage failure, stale return positions and resource resolution. Protocol messages, revision identifiers, storage strategy and compatibility algorithm are open engineering decisions.

### Presenter and overview

- PV-01–05. Current preview shows all content with future fragments dimmed and next step subtly marked. Next preview shows all content on the next sequentially reachable visible slide, skipping optional branches.
- PV-06–10. Show fragment progress and available children. Reserve final layout space for unrevealed fragments. Measure overflow against full content. Keep controls, cues and diagnostics out of Audience.
- PV-11–17. Progress bar counts visible roots only. Preserve logical numbers. Show local progress among visible siblings on subslides, fragment progress when applicable and child count when available. Recompute on visibility changes. Blackout and zero-visible-root display details are open.
- OVR-01–06. Retain thumbnails in document order with visually distinct roots, logical references and all levels expanded. Mark and scroll to the active slide on opening.
- OVR-07–11. Show complete content, keep direct navigation, visibility controls, keyboard access and overflow indicators. Distinguish explicitly and implicitly hidden slides. Indicate warnings and fragments. Defer a separate tree and collapsible groups.
- RET-01–08. A direct overview jump stores the departed slide and exact fragment step. Keep one return point. Ordinary navigation preserves it and another direct jump replaces it. Return restores and clears it. Enable toolbar and shortcut only for a valid return point. Exact binding is open.

## Delivery plan and proposed evidence

Use one coherent reviewable delivery per iteration. Junie may organize internal tasks, local refactoring, tests and self-correction within approved scope. Escalate conflicts, new architectural decisions, material scope changes or substantial dependencies. Do not require approval for every internal task.

| Iteration | Responsibility and observable acceptance examples |
| --- | --- |
| 0.4A | OpenCode documents the design. ChatGPT independently reviews the package. Lars accepts. |
| 0.4B | Junie delivers document model, hierarchy, arrows, numbering, branch memory, inherited visibility and blackout. Test mixed ranks, six levels, skipped ranks, code fences, hidden branches and child resumption. Use zero fragment steps until C. Evaluate task size after OpenCode's first independent review. |
| 0.4C | Junie delivers definition handling, validation, resolution, fragment plan, step navigation, memory and static layout. Test grouped and nested reveals, duplicate targets, invalid ordering and backward navigation. Identify interim two-window limitations pending D. |
| 0.4D | Junie delivers session, snapshot distribution, synchronization, reload and revision recovery. Verify late join at a partial step, blackout, reload and rejected or pending revisions in two windows. |
| 0.4E | Junie delivers previews, progress, toolbar, overview, diagnostics, return and keyboard help. Verify an overview jump from 8.3 step 4, local navigation and exact return. Check visible-root denominator after hiding three of twelve roots. |
| 0.4F | Junie verifies integration and remediates issues. OpenCode independently reviews the whole product and prepares closure documentation separately. Recheck full regression, actual browser scenarios and acceptance evidence. Lars decides acceptance. |

For B–E use a fresh OpenCode review context with the full relevant source, baseline, diff, requirements and independent checks. Junie remediates scoped findings. OpenCode re-reviews. Lars and ChatGPT assess findings. Changes authored by OpenCode need independent review by ChatGPT. Keep review and product acceptance separate. Do not begin B until design, plan and acceptance criteria are approved.

## 0.4A acceptance, verification and handoff

- Demonstrate coverage of every decision range, including NAV-01–03, with stable IDs and links to the owning section and proposed checks. Preserve the final decisions above if older proposals conflict. List unresolved issues with the iteration they affect. Do not turn proposed APIs, shortcuts, libraries or storage choices into requirements.
- Confirm roadmap consistency, current versus planned behavior, preserved historical evidence, intact later work and absence of executable changes. Check relative links, ID coverage, whitespace including new files, changed paths and review exclusion. Record exact commands, outputs and skipped checks. Run any applicable existing documentation checks. Do not claim product tests from historical runs.
- Follow the Smedje review template. Under ignored review/0.4A/ prepare a cleaned review ZIP with baseline SHA, working state, specification, full relevant source snapshot including new documents, complete diff including untracked deliverables, decision matrix, summary, checks, risks and open issues. Exclude review recursion, secrets, private data, caches and build output. Inspect archive contents and readability. Keep review paths as plain text in tracked files.
- Report files, baseline, verification, limitations, decisions needed and exact local package path. Stop at ready for independent review. Do not self-approve, close DP-01 without evidence, publish, or start product work.
