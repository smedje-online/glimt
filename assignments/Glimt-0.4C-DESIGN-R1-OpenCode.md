# Glimt 0.4C-DESIGN-R1 — Resolve outstanding design decisions

## Context

Continue the existing 0.4C-DESIGN documentation assignment.

The independent ChatGPT design review concluded:

Approved with observations.

No blocking documentation defects were identified.

The Product Owner has subsequently resolved all five groups
of outstanding product questions.

This is a focused documentation revision of the existing
uncommitted candidate.

## Starting point

Repository:
https://github.com/smedje-online/glimt

Branch:
feature/0.4c-fragments

Git baseline:
24960c773cdff3087377bd0b79b299a2573dbdc2

Original review archive:
review/0.4C-DESIGN/Glimt-0.4C-DESIGN.zip

Original archive SHA-256:
9629b5028592cf4f11e4919da8df572ac200cbdfe871a2114de23f48aa9070e2

Verify the starting candidate and preserve the original
review archive.

Do not reset or discard the existing working tree.

Follow the original assignment, AGENTS.md and applicable
Smedje Development Practices.

## Independent review observations

OBS-01 — Minor

Several acceptance scenarios depend on outstanding product
decisions. Update these scenarios with deterministic expected
results following the decisions below.

OBS-02 — Minor

The original review suggested validating unknown properties
even on nonexistent slides.

The Product Owner explicitly chose a different behavior
during subsequent clarification.

C.13.3 below is authoritative and supersedes that review
interpretation.

## Approved Product Owner decisions

### C.12.1 — URL path resolution

Both presentation and definition URL parameter values are
relative to the root of the available demos collection.

Example:

?presentation=http/rest-api.md&definition=definitions/alternative.yaml

Resolve both paths independently from the collection root.

Apply the existing C.2 normalization and containment principles.

The YAML source remains relative to the selected definition
file's directory.

Do not change the separate ownership of Markdown asset
resolution assigned to later work.

### C.12.2 — URL parameter validation

Apply the following rules:

| Input | Result |
|---|---|
| No selection parameters | Default presentation and automatic discovery |
| presentation without value | Blocking error |
| presentation= | Blocking error |
| definition without value | Blocking error |
| definition= | Blocking error |
| plain | Plain mode |
| plain= | Plain mode |
| plain=true | Blocking error |
| plain=false | Blocking error |
| plain=1 | Blocking error |
| plain combined with definition | Blocking error |
| Repeated selection parameter | Blocking error |

plain is a presence flag accepting only an empty value.

Preserve previously approved selection behavior.

### C.13.1 — Datatypes and empty structures

Blocking errors for applicable configuration:

- Non-string source values, including numbers, booleans
  and null.
- Empty or whitespace-only source.
- Non-string selector values.
- Target sequences containing non-string values.
- Null show or showEach values.
- Mapping values supplied as selectors.
- Null fragments.
- Empty action mappings.
- Null slide configurations.

Each fragment action must contain exactly one recognized
action with a valid target structure.

Permit:

- An empty slide configuration mapping.
- An omitted fragments property.
- An empty fragments sequence.

A valid empty slide configuration produces no fragment steps.

Apply the ignored-slide exception in C.13.3.

### C.13.2 — Leading zeros and normalization

Accept and silently normalize leading zeros in logical
slide references and selector indices.

Normalize each numeric component independently.

Examples:

| Input | Result |
|---|---|
| "02.01" | "2.1" |
| "02.010" | "2.10" |
| "002.001.003" | "2.1.3" |
| "2.00" | Blocking error |
| item[003] | item[3] |
| item[000] | Blocking error |

Preserve the distinction between "2.1" and "2.10".

Reject duplicate logical slide references after normalization,
even when the original YAML string keys differ.

Preserve the existing requirement for string slide keys.

Normalization must not introduce numeric ambiguity or loss
of identity.

### C.13.3 — Ignored slide configurations

Apply validation in the following conceptual order:

1. Parse the YAML document and enforce document-level
   syntax and mapping requirements.
2. Validate the overall definition structure, source and
   slide-reference keys.
3. Normalize references and detect normalized duplicates.
4. Resolve slide references against the current document.
5. Warn and ignore the entire configuration of each
   nonexistent slide.
6. Validate and resolve the configurations of existing
   slides.

Do not validate ignored slide configurations internally.

Unknown properties, unknown actions, incorrect configuration
datatypes and invalid selectors inside an ignored slide
configuration do not block activation.

Document-level YAML failures remain blocking, including
duplicate YAML mapping keys.

Invalid slide-reference syntax and normalized duplicate
references remain blocking regardless of slide existence.

Example, for a document containing five slides:

slides:
  "2":
    fragments:
      - showEach: list.items
  "7":
    fragments:
      - shwo: image

Expected result:

- Warn that slide 7 does not exist and its configuration
  has been ignored.
- Do not report the unknown action as a blocking error.
- Preserve the valid fragment configuration of slide 2.

Repeat with a document containing slide 7.

The unknown action must now block activation.

Explicitly refine C.5, C.6, C.8 and C.13.1 where necessary
to preserve consistency.

### C.14 — Tight and loose Markdown lists

Selectors address public Markdown structure independently
of HTML wrapper availability.

Support paragraph and standalone image selection in both
tight and loose lists.

Examples:

- list.item[2].paragraph
- list.item[2].image

The absence of a rendered paragraph wrapper in a tight
list must not prevent structural selection.

Preserve the original layout semantics of tight and loose
lists.

Do not introduce additional Markdown parsing or derive
selector semantics through DOM traversal.

Add explicit acceptance scenarios for independently
revealing content within an item while preserving other
content, nested lists and layout.

### C.15.1 — Local list recovery

When an explicitly scheduled descendant precedes its
still-hidden ancestor, recover the smallest list containing
both conflicting elements.

Make that entire list, including its descendants, visible
from step zero.

Remove affected fragment contributions.

Preserve independent fragment targets and their ordering.

Example:

- Frontend
  - JavaScript
    - React
    - Vue
  - TypeScript
- Backend
  - Java
  - Python

Schedule React before its explicitly hidden JavaScript
parent, with Backend independently fragmented.

The list containing JavaScript and TypeScript recovers
locally, including React and Vue.

Backend retains its independent fragment behavior.

### C.15.2 — General structural recovery

Apply the same local recovery principle to other relevant
structural containers.

- For list conflicts, apply C.15.1.
- For quote conflicts, recover the smallest affected quote.
- For mixed structures, recover the smallest relevant
  structural container encompassing both conflicting targets.

Make the recovered container fully visible from step zero.

Remove fragment contributions within the recovered scope,
preserving independent targets, including independent
targets in mixed actions.

Emit a warning.

Preserve existing hierarchy, privacy and rendering boundaries.

### C.15.3 — Redundant ancestor steps

Only actual content contributes to a meaningful reveal.

Decorative elements do not independently justify a step.

Examples include:

- List bullets.
- List numbering.
- Borders.
- Quote decoration.

When every content-bearing descendant has its own explicit
reveal and an ancestor contributes no independent content,
remove the ancestor's redundant step with a warning under
the existing redundancy rules.

Example:

fragments:
  - show: list
  - showEach: list.items

For three items, produce exactly three useful steps.

Decoration follows the visibility of the relevant content.

Preserve an ancestor step when the ancestor contributes
its own content, even when descendants have separate steps.

Evaluate meaningful contribution from public document
structure independently of CSS and theme styling.

Ensure removal of a redundant ancestor step cannot leave
its descendants permanently hidden.

### C.16 — Temporary Audience restriction

Until 0.4D, presentations with active fragment steps support
fragment playback through local Presentation Mode.

For presentations with one or more active fragment steps
anywhere in the resolved presentation:

- Prevent opening a separate Audience window.
- Provide a short explanatory Presenter-facing message.
- Retain fully functional local Presentation Mode.
- Do not expose future fragment content through a separate
  Audience presentation.

For presentations with zero active fragment steps:

- Preserve existing separate Audience functionality.

This includes:

- Markdown without a definition.
- Explicit plain mode.
- Valid definitions producing zero effective fragment steps.

Determine eligibility from the final resolved fragment plan.

Do not introduce a new synchronization protocol.

The restriction is temporary and is to be removed as part
of 0.4D when fragment synchronization is implemented.

Reconcile this decision with existing B, C, D and E
requirements and acceptance scenarios.

Identify any remaining lifecycle ambiguity concerning
already-open Audience windows or existing sessions.

Do not silently expand synchronization or recovery scope.

## Documentation requirements

Integrate the ten new decisions into the authoritative
design document.

Preserve the original fifteen C decisions and explicitly
record any refinements or exceptions.

Update:

- Normative rules.
- Validation matrix.
- Decision traceability.
- Acceptance criteria and fixtures.
- Open questions.
- Delivery boundaries where affected.
- Change history.
- Project status where necessary.

Preserve existing implementation checkpoints and the
approved implementation strategy.

Archive this original revision assignment according to
existing project conventions.

Do not rewrite historical assignments or acceptance records.

Do not mark the revised design as independently approved
or accepted.

## Consistency checks

Pay particular attention to:

- Validation of absent slides versus invalid YAML.
- Duplicate references detected after normalization.
- Warning versus blocking behavior.
- Tight-list rendering without paragraph wrappers.
- Structural recovery involving mixed target groups.
- Interactions between recovery, duplicate elimination
  and redundant ancestors.
- Structural visibility after redundant-step removal.
- Zero effective steps versus a definition merely being present.
- Separate Audience restrictions and existing synchronization.
- The distinction between temporary C behavior and the
  final v0.4 architecture.

Report genuine contradictions or remaining product decisions.

Do not silently invent solutions requiring owner approval.

## Acceptance criteria

AC-R1-01
All ten additional decisions are accurately incorporated
and traceable.

AC-R1-02
The original fifteen C decisions remain identifiable,
with explicit refinements and exceptions where applicable.

AC-R1-03
The original 152 decision identifiers and historical
acceptance evidence are preserved.

AC-R1-04
Both independent review observations are addressed according
to the Product Owner's decisions.

AC-R1-05
The five outstanding question groups are resolved or narrowed
to precisely identified remaining ambiguities.

AC-R1-06
Affected acceptance scenarios have deterministic,
independently reproducible expected results.

AC-R1-07
No implementation, dependency, configuration or unrelated
changes are introduced.

AC-R1-08
The approved delivery strategy and iteration boundaries
remain consistent.

## Verification and review package

Perform proportionate documentation verification.

Prepare:

review/0.4C-DESIGN/R1/

Provide a self-contained archive:

Glimt-0.4C-DESIGN-R1.zip

Include:

- Concise review README.
- Complete cumulative diff against the Git baseline.
- Focused delta against the original reviewed candidate.
- Candidate documentation and sufficient baseline context.
- Decision preservation and traceability evidence.
- Verification commands and actual results.
- Remaining questions, risks and limitations.

Reuse the original verification approach where appropriate.

Avoid rebuilding unrelated evidence.

Verify that the original review archive remains unchanged.

No product tests or application builds are required for
documentation-only changes.

## Restrictions

- Do not implement application functionality.
- Do not install dependencies.
- Do not create or switch branches.
- Do not modify shared Development Practices.
- Do not integrate Anslag.
- Do not commit, push, merge, tag or release.
- Do not approve your own work.

Write technical documentation in English.

Report results to Lars in Danish.

Stop after preparing the revised candidate and review handoff.
