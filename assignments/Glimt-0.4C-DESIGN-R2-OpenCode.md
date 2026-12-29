# Glimt 0.4C-DESIGN-R2 — Final design clarifications

## Context

Continue the existing 0.4C-DESIGN assignment.

The independent R1 review concluded:

Approved with observations.

No new blocking documentation defects were identified.

The Product Owner has resolved all three remaining design
questions.

This is a focused documentation-only revision.

## Starting point

Repository:
https://github.com/smedje-online/glimt

Branch:
feature/0.4c-fragments

Git baseline:
24960c773cdff3087377bd0b79b299a2573dbdc2

Reviewed R1 archive:
review/0.4C-DESIGN/R1/Glimt-0.4C-DESIGN-R1.zip

R1 SHA-256:
40c288bb3a65c30bbf0f2c64f97842baa68918bf028702d1afef3f1b991b7b44

Verify the starting candidate.

Preserve both previous review archives and the existing
uncommitted working tree.

Follow the original assignment, AGENTS.md and applicable
Smedje Development Practices.

## Approved Product Owner decisions

### C.17 — Redundancy before reveal-order recovery

Apply the following conceptual resolution order:

1. Expand selectors into concrete structural targets.
2. Remove duplicate contributions using first occurrence.
3. Identify explicitly scheduled descendants.
4. Remove content-redundant ancestor contributions.
5. Evaluate the remaining hierarchical reveal ordering.
6. Apply local recovery where required.
7. Remove empty steps and establish the final fragment plan.

A removed redundant ancestor contribution cannot trigger
a subsequent reveal-order conflict.

Preserve independent contributions in grouped actions.

Example:

- JavaScript
- TypeScript
- Python

Definition:

fragments:
  - showEach: list.items
  - show: list

Expected behavior:

- Warn about the redundant list contribution.
- Remove that contribution.
- Preserve exactly three item steps.
- Do not trigger local list recovery.
- Do not leave an implicit hidden ancestor.
- Apply C.16 using the resulting three effective steps.

Preserve recovery for genuine ordering conflicts involving
ancestors with independent content.

Ensure the resulting plan is deterministic and contains
no empty or inaccessible steps.

### C.18 — Recovery respects outer visibility

Refine C.15.1 and C.15.2.

A recovered structural subtree has no independent fragment
visibility conditions from step zero.

It remains subject to all surviving ancestor visibility
conditions.

Local recovery must not:

- Expose descendants through hidden ancestors.
- Automatically remove independent outer reveal steps.
- Expand recovery beyond the relevant structural container.
- Reveal unrelated fragment targets.

Apply this rule consistently to lists, quotes and mixed
structural containers.

Example:

- Frontend
  - JavaScript
    - React
    - Vue
  - TypeScript
- Backend
  - Java
  - Python

Schedule:

1. Frontend
2. React
3. JavaScript
4. Backend

Expected behavior:

- Detect the genuine React/JavaScript ordering conflict.
- Recover the list containing JavaScript and TypeScript.
- Remove fragment contributions within that recovery scope.
- Preserve the independent Frontend reveal.
- Preserve the independent Backend reveal.

Result:

Step zero:
Neither Frontend nor Backend is visible.

Step one:
Frontend, JavaScript, React, Vue and TypeScript are visible.

Step two:
Backend, Java and Python are also visible.

Reverse navigation must restore the corresponding states.

No descendant may become visible through a hidden ancestor.

Reconcile previous wording concerning unconditional
step-zero visibility with this clarification.

### C.19 — Temporary Audience isolation

Refine C.16 for 0.4C.

A presentation with one or more effective fragment steps
must not participate in Audience synchronization.

Determine eligibility using the final resolved fragment
plan across the complete presentation.

For active fragment presentations:

- Preserve fully functional local Presentation Mode.
- Prevent opening a separate Audience window.
- Provide concise Presenter-facing information about the
  temporary local-only limitation.
- Do not publish navigation, visibility or presentation
  state from the active fragment presentation through
  Audience synchronization.
- Do not participate as a synchronized Audience follower.
- Prevent direct Audience URLs for that fragment plan
  from displaying presentation content.

Existing Audience windows belonging to a previous
zero-step presentation may remain open and retain their
previous content.

They must receive no synchronization updates originating
from the isolated fragment presentation.

Do not require automatic window closure, forced blackout,
a new protocol or session-management implementation.

Document retained previous Audience content as a known
temporary limitation.

Preserve existing behavior for zero-effective-step
presentations, including plain mode.

Remove the temporary restriction in 0.4D when proper
fragment synchronization is established.

## Required acceptance scenarios

Add or refine independently reproducible scenarios covering:

1. Redundant ancestor scheduled after all its children.
2. Genuine ordering conflict involving independent
   ancestor content.
3. Local recovery inside a still-hidden outer ancestor.
4. Forward and reverse navigation through that recovery.
5. Recovery with independent grouped contributions.
6. Existing zero-step Audience followed by Presenter reload
   into an active fragment presentation.
7. Absence of fragment-presentation synchronization traffic.
8. Direct Audience URL for a fragment presentation.
9. Continued zero-step and plain-mode Audience behavior.
10. C.19 eligibility following C.17 redundancy elimination
    and genuine recovery producing zero effective steps.

For the existing Audience scenario, distinguish the previous
window's retained output from activity originating in the
new fragment presentation.

Do not introduce a requirement for complete session
isolation or revision recovery before 0.4D.

## Documentation requirements

Integrate C.17, C.18 and C.19 into the existing authoritative
design document.

Update only the necessary:

- Normative rules.
- Decision traceability.
- Acceptance criteria.
- Open questions.
- Delivery boundaries and temporary limitations.
- Change history.
- Project status.

Preserve all previous decisions, refining overlapping
wording where explicitly authorized.

Preserve the single implementation assignment with two
internal checkpoints.

Archive the original R2 assignment according to existing
repository conventions.

Do not mark 0.4C-DESIGN as accepted or completed.

## Scope discipline

This is a focused clarification revision.

Do not reopen previously settled decisions merely because
alternative designs are possible.

Distinguish implementation discretion from unresolved
product behavior.

Report a new product question only when there is a concrete
contradiction or a missing decision preventing deterministic
implementation of an approved requirement.

Do not expand the iteration scope.

## Acceptance criteria

AC-R2-01
C.17, C.18 and C.19 are incorporated accurately.

AC-R2-02
All 28 approved C decisions remain identifiable and
traceable, including refinements and exceptions.

AC-R2-03
The original 152 decision identifiers and historical
acceptance evidence are preserved.

AC-R2-04
All three R1 open questions are resolved in normative
rules and acceptance scenarios.

AC-R2-05
Redundancy, recovery and inherited visibility have
consistent and deterministic semantics.

AC-R2-06
Temporary Audience isolation is compatible with the
approved C/D delivery boundary.

AC-R2-07
Implementation scope, checkpoints and unrelated
documentation remain unchanged.

AC-R2-08
No application code, dependencies or configuration changes.

## Proportionate verification and review handoff

Reuse existing verification and evidence where applicable.

Provide a self-contained review archive under:

review/0.4C-DESIGN/R2/

Archive name:

Glimt-0.4C-DESIGN-R2.zip

Include:

- Concise review README.
- Complete cumulative diff against the Git baseline.
- Focused delta against the reviewed R1 candidate.
- Candidate documentation and sufficient baseline context.
- Decision preservation and traceability evidence.
- Verification commands and actual results.
- Remaining limitations, if any.

Verify that previous review archives remain unchanged.

A concise supplementary delta is sufficient for explaining
the R2 changes.

Do not repeat unrelated investigations.

No application tests or builds are required for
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
