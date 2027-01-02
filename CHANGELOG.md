# Changelog

This changelog records completed project milestones and unreleased repository changes. Milestone labels and Git tags do not by themselves imply a published public release. No historical release dates are asserted.

## Unreleased

- Completed [0.4C — Local fragments](STATUS.md#04c-acceptance) on 2 January 2027. Added URL selection, optional external YAML definitions, plain mode, structural selectors, validation and local recovery. Local playback preserves layout and per-slide progress. Separate Audience synchronization temporarily requires zero effective reveal steps.

- Completed [0.4B — Document Model & Hierarchical Navigation](STATUS.md#04b-acceptance) on 27 December 2026 within v0.4. Added hierarchical numbering, sequential and section navigation, inherited visibility, blackout and Show All. Introducing Glimt is the primary demo.
- Replaced configurable splitting with top-level `---` thematic breaks. Retained internal blanks and non-whitespace slides, added startup diagnostics and structured public rendering. Use [fenced notes](docs/markdown.md#private-notes) for private Markdown. HTML comments can appear publicly.
- Record [Product Owner acceptance of DP-01 and 0.4A](STATUS.md) on 25 December 2026, including the [v0.4 design baseline, iteration plan and acceptance criteria](docs/design/v0.4.md). Product behavior is unchanged.
- Adopt Smedje development practices and add a resumable project status and independent-review handoff for DP-01.

## v0.3.0 — Completed milestone

- Added the persistent Presenter Toolbar, Slide Overview, slide visibility and audience blackout, and Keyboard Shortcuts Help.
- Added Presenter Presentation Mode, audience-window lifecycle controls, display selection, and Audience fullscreen controls.
- Integrated overflow indicators into Slide Overview and completed the synchronized Presenter/Audience experience for the experimental prototype.

## v0.2.0 — Completed milestone

- Added Presenter View and synchronized Audience View using `BroadcastChannel`.
- Added presentation-state ownership in the Presenter and overflow detection.

## v0.1.0 — Completed milestone

- Established the independent Markdown-to-slides-to-HTML presentation pipeline and basic slide navigation.
- Added the initial document/runtime implementation, tests, and project documentation.
