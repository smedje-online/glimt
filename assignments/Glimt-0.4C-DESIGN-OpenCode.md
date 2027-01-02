# Glimt 0.4C-DESIGN — Fragments

## Assignment

Incorporate the Product Owner's approved 0.4C decisions into
the existing v0.4 design baseline, delivery plan and acceptance
criteria.

This is a documentation-only assignment.

Do not implement functionality.

## Context

Repository:
https://github.com/smedje-online/glimt

Expected starting revision:
24960c773cdff3087377bd0b79b299a2573dbdc2

Expected branch:
feature/0.4c-fragments

0.4B was accepted and merged on 27 December 2026.

The Product Owner has subsequently approved the design
decisions below and the proposed implementation strategy.

## Roles

- Lars Nysom: Product Owner
- ChatGPT: Architecture, planning and independent design review
- Junie: Subsequent implementation
- OpenCode: Documentation and subsequent independent
  implementation review

## Authoritative references

Read and follow:

- AGENTS.md
- STATUS.md
- docs/design/v0.4.md
- docs/project-foundation.md
- docs/architecture.md
- docs/markdown.md

Consult the current published Smedje Development Practices:

https://github.com/smedje-online/development-practices

The current approved design baseline, delivery plan and
acceptance criteria remain authoritative except where explicitly
refined by the approved decisions below.

Preserve all unaffected decisions and their identifiers.

Distinguish approved shared practices from proposed
improvements in the shared improvement backlog.

## Process level

Standard for this documentation assignment.

The subsequent implementation is planned as Extended,
with proportionate, risk-based verification.

## Approved decisions

### C.1 — Definition input

Use URL parameters to select from an available collection
of presentation and definition files.

- presentation selects a Markdown document.
- definition selects an explicit YAML definition.
- plain bypasses definition discovery and interpretation.
- Without definition or plain, use automatic sibling discovery.
- Without presentation, use Introducing Glimt.
- Support subdirectories within the available demos collection.
- Allow switching presentations through page reload without
  restarting the development server.

Use Vite-supported file availability mechanisms.

Keep selection semantics independent of URL parameter parsing.

Preserve the approved future CLI semantics.

No general filesystem access, file picker, CLI or new server
functionality in this iteration.

### C.2 — Source identity

- Resolve source relative to the definition file.
- Normalize relative path segments, including . and ..
- Compare normalized paths case-sensitively.
- Use forward slashes as path separators.
- Reject absolute paths and external URLs.
- Reject paths escaping the available file collection.
- Require the resolved source to identify the selected
  Markdown document.

### C.3.1 — Selector vocabulary

Use the following vocabulary without aliases.

| Singular | Plural |
|---|---|
| heading | headings |
| paragraph | paragraphs |
| list | lists |
| item | items |
| code | codes |
| image | images |
| quote | quotes |
| table | tables |

Preserve existing indexing and selection rules.

### C.3.2 — Generic selectors

All heading levels are addressed through heading.

Ordered and unordered lists are addressed through list.

Do not introduce specialized heading-level or list-type
selectors.

### C.3.3 — Hierarchical selection

Plural selectors are permitted as intermediate path segments.

Examples:

- list.items
- lists.items
- lists.item[1]
- list.items.list.items
- quotes.paragraphs

Each segment selects direct structural children.

Apply indexing independently within each selected parent.

Preserve document order across expanded results.

Do not introduce wildcards, recursive searches or CSS
selector syntax.

### C.4 — Standalone images

Classify a paragraph containing exactly one image, optionally
wrapped in a hyperlink and surrounded by whitespace, as an
image target.

The enclosing hyperlink follows image visibility.

A standalone image does not also count as a paragraph.

Paragraphs containing multiple images, additional text or
captions remain paragraph targets.

Inline image fragmentation remains outside scope.

### C.5 — Missing targets

A syntactically valid selector resolving to no targets
produces a warning.

- Preserve valid targets within the same action.
- Remove resulting empty steps.
- Preserve unrelated valid fragment sequences.
- Show the complete slide initially if no steps remain.
- Warn and ignore definitions for syntactically valid but
  nonexistent slide references.
- For plural hierarchical selection, warn only when the
  complete selector produces no matches.

Preserve previously approved duplicate and nested reveal
recovery rules.

### C.6 — Unknown actions and properties

Unknown actions and properties at any definition level
are blocking errors.

Include the offending name and available location in
diagnostics.

Plain mode remains available.

Automatic spelling corrections and suggestions are deferred.

### C.7 — Expectations

Do not implement expect in v0.4.

Treat expect as an unknown property.

Future reconsideration remains possible.

### C.8 — Validation

Incorporate the following approved validation matrix.

#### Blocking errors

- Invalid YAML.
- Empty YAML document.
- Missing, empty or mismatched source.
- Duplicate YAML mapping keys.
- Incorrect slides datatype.
- Numeric, unquoted slide-reference keys.
- Invalid logical slide-reference syntax.
- Incorrect fragments datatype.
- Unknown actions, properties or selectors.
- Empty selectors.
- Empty show or showEach target sequences.
- Both show and showEach within one action.
- Zero or negative indices.
- Indexed plural selectors.
- Structurally impossible selector combinations.
- Missing explicitly selected definition.
- Missing explicitly selected presentation.
- Simultaneous plain and definition parameters.
- Repeated instances of the same selection parameter.
- Invalid automatically discovered definition.

#### Warnings

- Valid but nonexistent slide references.
- Valid selectors without matches.
- Redundant fragment targets.
- Nested reveals scheduled before a still-hidden parent,
  with the previously approved local recovery behavior.

#### Permitted cases

- Missing slides property.
- Empty slides mapping.
- Empty fragments sequence.
- No automatically discovered definition.
- Invalid definitions bypassed through plain mode.

Slide references must be YAML strings.

Preserve the distinction between "2.1" and "2.10".

Collect independent diagnostics in one validation pass where
possible. Avoid misleading cascading diagnostics when an
earlier failure prevents meaningful interpretation.

Preserve existing document diagnostics and Presenter-only
diagnostic boundaries.

### C.9.1 — Reset current slide

- Reset the current slide's fragment position to zero.
- Retain the current slide as active.
- Preserve all other slide positions, including descendants.
- Preserve visibility flags and blackout.
- No effect when already at step zero.

### C.9.2 — Restart presentation

- Reset every slide's fragment position to zero.
- Activate the first visible section root.
- Preserve all explicit visibility flags.
- If no root is visible, retain the current slide and blackout.
- Preserve the active presentation definition.
- Do not reload source files.

Reset controls and keyboard bindings remain assigned to 0.4E.

### C.10.1 — Structural identifiers

Use deterministic internal structural identifiers to connect
public document elements, fragment resolution and rendered HTML.

- Identifiers need only be unique within a slide.
- The same public structure produces deterministic identifiers.
- Private notes must not affect identifier numbering.
- Stability across document revisions is not required.
- Identifiers are internal and never part of author-facing YAML.
- Resolve selectors against public Markdown structure.
- Preserve the structured rendering pipeline accepted in 0.4B.
- Avoid additional Markdown parsing.
- Keep the renderer independent of presentation definitions.
- Keep runtime independent of Markdown and DOM.

The renderer must preserve the identity of addressable
elements through rendering.

DOM traversal must not reconstruct Markdown selector semantics.

Specific attribute names and internal TypeScript APIs remain
implementation details unless an architectural decision is
required.

### C.10.2 — Static layout

Use CSS visibility: hidden for unrevealed fragments.

- Render complete slide content initially.
- Change visibility during fragment navigation.
- Do not reparse or rerender Markdown for fragment steps.
- Do not remove and reinsert fragment elements.
- Measure overflow against complete content.
- Prevent descendants from becoming visible through a hidden
  ancestor, including through explicit CSS visibility rules.
- Preserve the ability to reuse structural identifiers for
  future Presenter fragment styling.

Animations and transitions remain assigned to v0.5.

### C.11 — YAML dependency

The Product Owner approves the npm package yaml
(eemeli/yaml) as a new runtime dependency.

- Use YAML 1.2.
- Isolate YAML interpretation from other application layers.
- Keep YAML-specific representations out of document model,
  runtime and views.
- Separate YAML syntax validation from Glimt validation.
- Do not introduce Glimt-specific YAML tags.
- Do not introduce an additional schema-validation dependency.

Package version and compatibility must be verified before
implementation.

Do not install dependencies during this assignment.

## Approved implementation strategy

Plan 0.4C as one coherent Junie implementation assignment
with two internal checkpoints.

### Checkpoint 1 — Definition & Fragment Resolution

- Input selection and source identity.
- YAML interpretation.
- Validation and diagnostics.
- Public structural identifiers.
- Selector resolution.
- Fragment plans.
- Duplicate and hierarchical reveal handling.

Demonstrate deterministic fragment-plan construction
independently of DOM and runtime.

### Checkpoint 2 — Runtime & Rendering Integration

- Fragment navigation.
- Per-slide progress.
- Reset operations.
- Blackout behavior.
- Structured rendering integration.
- Visibility and static layout.
- Overflow.
- Existing navigation and control integration.
- Demonstration material.

Demonstrate integrated local presentation behavior.

Use shared fixtures across both checkpoints.

The checkpoints are internal implementation milestones.
They do not require separate assignments, commits, review
packages, independent reviews or Product Owner acceptance.

Plan one complete implementation handoff followed by one
independent implementation review.

Remediation and subsequent re-review remain available
when required.

## Verification strategy

Design proportionate acceptance evidence covering:

- Automated interpretation and runtime tests.
- Targeted rendering and browser integration tests.
- Existing regression coverage.
- Independent reviewer scenarios.
- Actual rendered output and navigation behavior.
- Public/private content boundaries.
- Deterministic structural mapping.
- Layout stability and overflow.
- One complete reproducible review package.

Avoid repeating the full 0.4B scaling investigation unless
a concrete risk, architectural change or regression warrants it.

Consider the relevant shared improvement backlog proposals,
particularly DP-IMP-001, as an approved project-specific
experiment where reflected in this assignment.

Do not present proposed shared practices as mandatory
organization-wide rules.

## Scope boundaries

Preserve the existing iteration boundaries.

0.4C covers local fragment functionality.

0.4D retains responsibility for new synchronization,
revision management, persistence and recovery.

0.4E retains responsibility for planned Presenter UI,
fragment cues, reset controls and related bindings.

Preserve the existing scope of later iterations.

Do not introduce:

- New synchronization protocols.
- General file loading.
- CLI functionality.
- Animation or transition functionality.
- Inline or code-line fragmentation.
- New presentation authoring directives.
- Anslag integration.
- Unrelated architectural changes.

## Documentation requirements

Update primarily:

- docs/design/v0.4.md

Update other documentation only where necessary to maintain
consistency and accurate project status.

In particular:

1. Integrate the approved decisions into the relevant
   normative design sections.
2. Preserve established decision identifiers and historical
   acceptance evidence.
3. Record the new C decisions with traceable identifiers.
4. Update the delivery plan.
5. Update the acceptance decision matrix with concrete,
   independently verifiable scenarios.
6. Reconcile resolved open questions.
7. Preserve genuinely unresolved questions and their
   iteration ownership.
8. Keep implemented behavior clearly distinguishable from
   approved future behavior.
9. Record the original assignment according to existing
   Glimt repository conventions.

Do not duplicate the complete shared development guide.

Do not mark 0.4C-DESIGN or 0.4C implementation as accepted
or completed.

## Design consistency review

Before completing the assignment, examine the approved
decisions against the existing baseline.

Pay particular attention to:

- Nested selectors and direct structural children.
- Nested visibility and parent recovery.
- Definition paths versus source-relative paths.
- YAML scalar and mapping-key types.
- Duplicate handling after selector expansion.
- Structural identity through markdown-it rendering.
- Tight and loose Markdown lists.
- Identical public content separated by private notes.
- Hidden slides and resets.
- Presenter and Audience responsibilities across C, D and E.
- Acceptance criteria inherited from 0.4B.

Identify contradictions, ambiguities and missing decisions.

Do not silently invent product behavior to resolve them.
Continue independent documentation work where possible
and report questions requiring Product Owner clarification.

## Acceptance criteria

AC-01
All approved C decisions are represented accurately and
traceably.

AC-02
All unaffected approved decisions and historical acceptance
records are preserved.

AC-03
The delivery plan reflects the approved single-assignment,
two-checkpoint implementation strategy.

AC-04
Acceptance criteria provide concrete, independently
reproducible coverage of the approved decisions.

AC-05
Resolved and remaining open questions are accurately
distinguished.

AC-06
Current implementation, approved design and deferred
functionality remain clearly separated.

AC-07
No implementation, dependency or unrelated changes occur.

AC-08
Documentation remains internally consistent and compatible
with the accepted 0.4B architecture.

## Review handoff

Prepare a proportionate, self-contained review package under:

review/0.4C-DESIGN/

Include:

- Review README with scope, baseline and verification.
- Complete diff, including new documentation files.
- Candidate documentation and sufficient unchanged context
  for independent review.
- Decision traceability and preservation evidence.
- Any unresolved questions or identified risks.

Provide a single ZIP archive suitable for independent
ChatGPT review.

Keep review artifacts excluded from version control.

Run relevant documentation checks and whitespace checks.

Report exact commands and actual results.

Product tests and builds are unnecessary if no executable
or configuration files change.

## Restrictions

- Do not modify application code.
- Do not install dependencies.
- Do not create or switch branches.
- Do not commit, push, merge, tag or release.
- Do not approve your own work.
- Do not modify shared Development Practices.

Write technical documentation in English.

Report the result to Lars in Danish.

Stop after preparing the documentation candidate and
independent review handoff.
