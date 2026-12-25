# Project status

## Current position

- **Completed product baseline:** v0.3.0 — a functional experimental prototype, not a claim of public release.
- **Next activity:** Plan 0.4B. Implementation of v0.4 has not started. Transitions & Animations follow in v0.5; see the [roadmap](docs/project-foundation.md#8-development-roadmap).

## Product Owner Acceptance

On 25 December 2026, Lars accepted both iterations as Product Owner.

- **DP-01 — Completed.** Acceptance covers adoption of Smedje development practices following independent review (**Approved with observations**) and remediation.
- **0.4A — Completed.** Approval covers the [v0.4 design baseline, iteration plan and acceptance criteria](docs/design/v0.4.md) for Hierarchical Navigation & Fragments. Independent re-review: **Approved**. FIND-01 and FIND-03 were resolved; FIND-02 was accepted as a non-blocking observation. See the [original assignment](assignments/Glimt-0.4A-OpenCode.md) for the scope of this documentation iteration.

## Relevant limitations

- The app loads a hardcoded Markdown import; general file loading is not implemented.
- Presenter speaker notes are placeholders, and the development session ID is fixed (`dev-session`).
- The app manages one Audience View window. Browser-specific screen-selection and fullscreen behavior remain variable.
- Slides are split into Markdown strings and rendered individually, so document-wide references may not resolve across slide boundaries. See [project foundation](docs/project-foundation.md) and [architecture](docs/architecture.md) for detail.

## Planning dependencies

Presenter owns navigation and synchronizes fragment progress. Optional YAML definitions address Markdown structure. See [open questions by iteration](docs/design/v0.4.md#open-questions), starting with separator and visibility boundaries for B.

## Known language deviation

The current user interface is in English, while the shared Smedje default for user interfaces is Danish. This existing deviation needs a future product-owner decision. DP-01 does not translate UI text or introduce internationalization.

## Next actionable step

Plan 0.4B using the [approved delivery plan](docs/design/v0.4.md#delivery-plan) and the [open questions assigned to B](docs/design/v0.4.md#open-questions). Later questions remain with their respective iterations.
