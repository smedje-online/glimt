# Original Glimt 0.4C Implementation Assignment

## Assignment

This is one coherent Extended implementation assignment with two internal checkpoints and one final review handoff.

You are responsible for implementation, automated tests, integration verification, relevant browser verification and preparation of review evidence.

Work independently through both checkpoints.

## Repository

Repository: https://github.com/smedje-online/glimt

Expected branch: `feature/0.4c-fragments`

Start from the committed and accepted 0.4C-DESIGN baseline.

Verify the branch, working tree, remote and current HEAD before implementation.

Record the exact starting commit as the implementation baseline.

Confirm that STATUS.md records Product Owner acceptance of 0.4C-DESIGN including R1 and R2 on 29 December 2026.

Do not proceed from an unexpected or unaccepted baseline.

## Authoritative references

Read and follow:

- AGENTS.md
- STATUS.md
- docs/design/v0.4.md
- docs/project-foundation.md
- docs/architecture.md
- docs/markdown.md

Consult the applicable published Smedje Development Guide:

https://github.com/smedje-online/development-practices

The accepted design in docs/design/v0.4.md is authoritative for product behavior, architectural constraints, iteration boundaries and acceptance criteria.

All 28 approved C decisions, including C.17–C.19, apply.

Preserve applicable earlier decisions and the accepted 0.4B architecture.

Inspect the existing implementation and tests before choosing implementation details.

## Roles

- Lars Nysom: Product Owner
- ChatGPT: Architecture and planning
- Junie: Implementation and verification
- OpenCode: Independent implementation review and subsequent documentation work

Do not approve your own implementation.

## Objective

Deliver functional local fragment presentations with external YAML definitions, deterministic structural resolution, fragment-aware navigation, retained per-slide progress and stable rendering.

Preserve ordinary Markdown presentation behavior.

## Checkpoint 1 — Definition and Fragment Resolution

Implement the complete interpretation pipeline.

### Input

- Vite-supported demo file collection.
- Presentation selection.
- Definition discovery and explicit selection.
- Plain mode.
- URL parameter validation.
- Relative source resolution and normalized identity.
- Collection containment.

### YAML interpretation

The Product Owner has approved the npm package yaml (eemeli/yaml).

Verify compatibility with the current project, TypeScript and browser build before adoption.

Use YAML 1.2.

Add yaml as a direct runtime dependency and update the existing lockfile using the project's package manager.

Do not introduce another runtime or development dependency without approval.

Keep YAML-specific representations isolated.

### Validation

Implement the complete approved validation matrix, including all subsequent refinements.

Pay particular attention to:

- YAML key types and duplicate keys.
- Numeric component normalization without loss of identity.
- Duplicate references after normalization.
- Ignored configurations for nonexistent slides.
- Structured diagnostics and independent error collection.
- Distinction between blocking errors and warnings.
- Presenter-only diagnostic boundaries.

### Public structural representation

Extend the accepted structured Markdown pipeline.

Preserve:

- Public/private content separation.
- Existing document boundaries and hierarchy.
- Deterministic slide-local structural identities.
- Structural identity independent of private notes.
- Shared structured rendering.
- Existing parsing and scaling principles.

Do not reconstruct Markdown semantics from rendered HTML.

Do not introduce a second Markdown interpretation pass for fragment resolution.

### Fragment resolution

Implement the approved selector vocabulary, hierarchical selection, plural expansion, image classification and tight/loose list semantics.

Implement show and showEach.

Apply the approved resolution order from C.17.

Preserve grouped contributions, stable ordering, redundancy elimination, local recovery and inherited visibility under C.18.

Produce deterministic fragment plans independently of DOM, rendering state and runtime.

### Checkpoint 1 verification

Use automated tests to demonstrate:

- Correct input selection and validation.
- Exact resolved targets and ordered fragment groups.
- Deterministic structural identity.
- Correct warning and error behavior.
- Public-only resolution.
- Duplicate and redundant contribution handling.
- Genuine hierarchical conflict recovery.
- Recovery inside independently hidden ancestors.
- Tight and loose list compatibility.
- Zero-effective-step plans.

Use fixtures derived from the approved acceptance matrix.

Retain the same fixtures for checkpoint 2.

Record concise checkpoint results.

Continue directly to checkpoint 2 when successful.

Do not request routine approval between checkpoints.

## Checkpoint 2 — Runtime and Rendering Integration

### Runtime

Integrate resolved fragment plans with PresentationRuntime.

Preserve runtime independence from Markdown, YAML, DOM, rendering and synchronization transport.

Implement:

- Forward and reverse fragment navigation.
- Existing hierarchical navigation semantics.
- Independent per-slide fragment progress.
- Direct navigation and Overview revisits.
- Current-slide reset.
- Presentation restart.
- Hidden and inherited visibility behavior.
- Blackout navigation.
- Correct command availability.

Preserve existing keyboard aliases, focus isolation, modifier handling and toolbar consistency.

Use the same navigation policy for commands and availability decisions.

### Rendering

Carry structural identities through the existing shared rendering pipeline.

Implement local fragment playback using CSS visibility.

Preserve:

- Complete initial content rendering.
- Static layout and reserved space.
- Correct inherited visibility.
- Reliable reverse navigation.
- Complete-content overflow measurement.
- Existing failed-asset measurement behavior.
- Complete Presenter previews and thumbnails.
- Private content exclusion.

Fragment navigation must not cause Markdown reparsing, slide rerendering or fragment DOM node replacement.

Verify actual rendered content, including identical paragraphs, nested lists, linked images, code blocks, tables, quotes and tight-list content.

### Temporary Audience isolation

Implement C.16 and C.19 exactly as approved.

Determine eligibility from the final effective plan across the entire presentation.

For active fragment presentations:

- Preserve local Presentation Mode.
- Prevent separate Audience opening.
- Provide concise Presenter-only feedback.
- Prevent participation in synchronization in either role.
- Publish no presentation state or navigation updates.
- Do not respond to Audience synchronization requests.
- Prevent direct Audience URLs from displaying content.

Previously opened zero-step Audience windows may retain their previous content.

Preserve existing separate Audience behavior for all valid zero-effective-step presentations.

Do not introduce a new synchronization protocol.

### Demonstration material

Implement the applicable approved demo requirements.

Preserve Introducing Glimt as the primary demonstration.

Provide practical examples sufficient to exercise the accepted fragment functionality.

Keep Markdown independent of presentation definitions.

Avoid unrelated content redesign.

## Architecture and implementation autonomy

Choose appropriate internal modules, types, interfaces, algorithms and test organization within the approved architecture.

Prefer simple, maintainable solutions.

Avoid speculative abstractions and unrelated refactoring.

Do not redesign the accepted 0.4B pipeline.

If an existing implementation detail prevents compliance with an approved architectural requirement, investigate the underlying cause before applying a workaround.

Stop for Product Owner clarification only when a genuine product decision, architectural change or scope expansion is required.

Do not request clarification for ordinary implementation choices.

## Verification strategy

Apply Extended verification proportionately.

Use the existing project toolchain.

Run the complete existing automated regression suite, the new relevant tests, TypeScript checks through the project build and the production build.

Run applicable checks including:

- npm test
- npm run build
- git diff --check

Use existing Playwright capabilities for targeted browser verification where available.

Exercise actual keyboard and toolbar interaction, local Presentation Mode, layout geometry, overflow, visibility and Audience isolation.

Compare actual rendered output and runtime behavior with the approved acceptance scenarios.

For Audience isolation, distinguish traffic from the previous Presenter document, test inputs and traffic originating from the active fragment presentation.

Include positive controls demonstrating that the synchronization observer detects normal zero-step traffic.

Verify relevant parsing and rendering counts.

Do not repeat the full 0.4B scaling investigation unless a concrete regression risk or measurement justifies it.

Avoid arbitrary test-volume targets.

Do not claim unexecuted browser or manual checks as passed.

Clearly distinguish:

- Verified behavior.
- Partially verified behavior.
- Unverified behavior.
- Known limitations.

Identify concise manual acceptance scenarios for Lars where actual human interaction or additional browser environments remain relevant.

## Acceptance criteria

The applicable 0.4C acceptance criteria in the approved docs/design/v0.4.md decision matrix are authoritative.

Demonstrate coverage of every applicable criterion, including inherited B/C requirements.

Use a concise traceability table referencing existing test names, fixtures and evidence.

Do not duplicate the complete design document in the review report.

## Scope exclusions

Do not implement:

- 0.4D synchronization and revision recovery.
- Persistent fragment session restoration.
- New synchronization protocols.
- 0.4E Presenter fragment cues or general UI redesign.
- Reset keyboard bindings or reset controls assigned to E.
- Animation or transition functionality.
- General filesystem access or file pickers.
- CLI or server functionality.
- Inline or code-line fragmentation.
- Additional selector aliases.
- Expect assertions.
- Live editing or file watching.
- Anslag integration.
- Unrelated dependency upgrades.
- Version bumps or release preparation.

Preserve the accepted scope boundaries.

## Review handoff

Prepare one complete, self-contained implementation review package under `review/0.4C/`.

Use archive name `Glimt-0.4C.zip`.

Include:

1. Concise review README.
2. Exact starting commit and candidate identity.
3. Complete cumulative diff, including new source, test, fixture and dependency files.
4. Clean relevant candidate source snapshot.
5. Original implementation assignment.
6. Acceptance-criteria traceability.
7. Concise checkpoint results.
8. Exact verification commands and actual outcomes.
9. Relevant browser evidence and reproducible scenarios.
10. Known limitations, unresolved issues and manual acceptance instructions.

Ensure the package can be independently reproduced without reconstructing this conversation.

Keep generated review material under the ignored repository review directory.

Prevent review artifacts from affecting test discovery, builds and development-server behavior.

Do not include node_modules, unrelated archives, generated build output or redundant historical evidence.

Include sufficient evidence for independent review without excessive logs or duplicated material.

Verify archive integrity and report its SHA-256.

## Documentation ownership

Limit documentation changes to implementation-local technical material and necessary test fixtures.

OpenCode will handle the subsequent project documentation update following independent implementation review.

Do not change approved design decisions, acceptance records or project acceptance status.

## Restrictions

- Do not create or switch branches.
- Do not commit.
- Do not push.
- Do not merge.
- Do not tag or release.
- Do not modify shared Development Practices.
- Do not alter historical assignments.
- Do not mark the iteration accepted or completed.
- Do not prepare separate review packages for each internal checkpoint.

Use English for code, comments and technical documentation.

Report progress and final results to Lars in Danish.