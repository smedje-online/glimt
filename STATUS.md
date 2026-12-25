# Project status

## Current position

- **Completed product baseline:** v0.3.0 — a functional experimental prototype, not a claim of public release.
- **0.4B-DESIGN — Completed (Extended, documentation only).** The [revised v0.4 design baseline, delivery plan and acceptance criteria](docs/design/v0.4.md) are approved. Implementation of v0.4 has not started. Transitions & Animations follow in v0.5; see the [roadmap](docs/project-foundation.md#8-development-roadmap).

## Product Owner Acceptance

On 25 December 2026, Lars accepted the following iterations as Product Owner.

- **DP-01 — Completed.** Acceptance covers adoption of Smedje development practices following independent review (**Approved with observations**) and remediation.
- **0.4A — Completed.** Approval covers the [v0.4 design baseline, iteration plan and acceptance criteria](docs/design/v0.4.md) for Hierarchical Navigation & Fragments. Independent re-review: **Approved**. FIND-01 and FIND-03 were resolved; FIND-02 was accepted as a non-blocking observation. See the [original assignment](assignments/Glimt-0.4A-OpenCode.md) for the scope of this documentation iteration.

- **0.4B-DESIGN — Completed.** ChatGPT's independent review concluded **Approved**, with zero findings. Lars approved the revised design baseline, delivery plan and acceptance criteria on 25 December 2026. See the [revision assignment](assignments/Glimt-0.4B-DESIGN-OpenCode.md).

## Relevant limitations

- The app loads a hardcoded Markdown import; general file loading is not implemented.
- Presenter speaker notes are placeholders, and the development session ID is fixed (`dev-session`).
- The app manages one Audience View window. Browser-specific screen-selection and fullscreen behavior remain variable.
- Slides are split into Markdown strings and rendered individually, so document-wide references may not resolve across slide boundaries. See [project foundation](docs/project-foundation.md) and [architecture](docs/architecture.md) for detail.

## Planning dependencies

The 0.4A acceptance applies to the original baseline at `e1eb78bdbd98882925414ef77e327b6cddd11260`. See the approved [change record](docs/design/v0.4.md#change-record) for superseded clauses and [open questions](docs/design/v0.4.md#open-questions) for remaining dependencies, including when to switch the active demo.

## Known language deviation

The current user interface is in English, while the shared Smedje default for user interfaces is Danish. This existing deviation needs a future product-owner decision. DP-01 does not translate UI text or introduce internationalization.

## Next activities

1. Lars and ChatGPT prepare the English **Introducing Glimt** demonstration separately, preserving the HTTP/API example.
2. Then prepare one 0.4B implementation assignment for Junie using the [approved delivery plan](docs/design/v0.4.md#delivery-plan) and [acceptance criteria](docs/design/v0.4.md#decision-matrix).
