# Project status

## Current position

- **Completed product baseline:** v0.3.0 — a functional experimental prototype, not a claim of public release.
- **Current adoption iteration:** DP-01 — documentation/configuration adoption; independent review approved with observations, remediation is complete, and product-owner acceptance is pending.
- **Next planned product milestone:** v0.4 — transitions, fragments, and animations. These remain planned work, not implemented behavior.

## Relevant limitations

- The app loads a hardcoded Markdown import; general file loading is not implemented.
- Presenter speaker notes are placeholders, and the development session ID is fixed (`dev-session`).
- The app manages one Audience View window. Browser-specific screen-selection and fullscreen behavior remain variable.
- Slides are split into Markdown strings and rendered individually, so document-wide references may not resolve across slide boundaries. See [project foundation](docs/project-foundation.md) and [architecture](docs/architecture.md) for detail.

## Open v0.4 decisions

- **Fragment representation:** No Markdown representation or authoring syntax has been chosen. Preserve ordinary Markdown and avoid introducing a Glimt-specific requirement without product-owner approval.
- **Navigation state:** Decide whether the active fragment belongs in authoritative `PresentationRuntime` state and the synchronization protocol, or is owned/derived elsewhere. No decision is made by DP-01.

## Known language deviation

The current user interface is in English, while the shared Smedje default for user interfaces is Danish. This existing deviation needs a future product-owner decision. DP-01 does not translate UI text or introduce internationalization.

## Next actionable step

Submit DP-01 for product-owner acceptance; the local review package is at `review/DP-01/`. After acceptance, define v0.4 behavior and acceptance criteria—including fragment representation and navigation-state ownership—before implementation.