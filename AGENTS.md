# Glimt — Agent Instructions

## Shared development practices

Follow the [Smedje Development Guide](https://github.com/smedje-online/development-practices/blob/main/DEVELOPMENT-GUIDE.md) for development, implementation, review, and acceptance practices. That guide is authoritative for shared process; this file records only Glimt-specific technical context and constraints. Do not duplicate the shared guide here.

## Project purpose

Glimt is a personal learning and experimentation project for **Markdown-first, browser-based presentations** using open web technologies. Authors own their Markdown content independently of the presentation software. Presenter View and a useful two-screen experience are central goals.

Glimt is **independent of Marp Core**. Marp inspired the project, but its former dependency has been removed. Do not reintroduce it or assume Marp-specific Markdown is required. A future open-source release is possible, not a current requirement.

## Source of truth

- Inspect repository code and tests for implemented behavior; do not assume documentation is current.
- Read `docs/project-foundation.md` and relevant architecture/Markdown documentation for agreed direction, scope, and open questions.
- If code, tests, and documentation disagree, identify the discrepancy before acting. Distinguish implemented behavior, agreed design goals, and future ideas.

## Product baseline and scope

- The completed product baseline is **v0.3.0**, a functional experimental prototype, not a claim of public release.
- **v0.4 — Hierarchical Navigation & Fragments** is in progress. Lars accepted 0.4B R5 on 27 December 2026, the [0.4C design](docs/design/v0.4.md) through R2 on 29 December and [0.4C R4](STATUS.md#04c-acceptance) on 2 January 2027. Next: 0.4D — Synchronization & Recovery planning. Transitions & Animations follow in v0.5.
- Preserve C.16/C.19 isolation in both roles for any effective fragment step until D implements fragment synchronization. Consult [0.4E observations](STATUS.md#product-owner-observations-for-04e-planning) during E planning.
- Do not turn roadmap ideas into present-day defects or broaden a task without a concrete requirement.

## Project-specific architecture and constraints

- **TypeScript**, **Vite**, **npm**, **Vitest**, vanilla HTML/CSS, and browser APIs; **WebStorm** is the primary IDE.
- `markdown-it` parses Markdown. `MarkdownItRenderer` implements `SlideRenderer` and renders slide content; do not write a general-purpose Markdown parser.
- `parseDocument(source)` in `src/document.ts` uses top-level `---` thematic breaks, derives hierarchy and separates private fenced notes. HTML comments can be public. Pass `projectPublicSlides` output to views and use `renderPublicSlide` for structured rendering. Preserve [source and privacy boundaries](docs/architecture.md#accepted-04b-pipeline).
- `PresentationRuntime` manages presentation state/navigation without depending on Markdown, DOM, or a server. `AudienceView` reflects runtime state in the audience display.
- `main.ts` is the composition root for document parsing, rendering, runtime, views, and keyboard handling.
- Keep [Model B](docs/architecture.md#yaml-interpretation) scalar semantics shared within `yaml-reader.ts`. Resolve selectors against public structure before rendering. Keep plans in the view layer during playback and pass only group counts to the runtime for fragment navigation.
- Preserve the separation between document interpretation, HTML rendering, presentation state, views, and any future server/build components. Verify current file locations and APIs before relying on this summary.
- Prefer standard Markdown, open browser standards, portability, and minimal mandatory external services. Treat Markdown edge cases and documented limitations as things to verify.
- Do not change architecture or add major dependencies without discussing alternatives and obtaining product-owner approval.

## Language

- Communicate with the developer in **Danish**.
- Technical documentation, source code, code comments, prompts, and commit messages use **English**, following the shared guide.
- The existing user interface is in English, unlike the shared Danish UI default. This is a known deviation pending a product-owner decision; do not translate UI strings or add internationalization unless explicitly requested.

## Scope and handoff

- Apply the shared guide proportionately to the task. State scope and acceptance criteria for implementation work, choose verification appropriate to the risk, and report exact commands and actual results.
- Keep changes small, understandable, reviewable, and testable. Avoid unrelated refactoring, speculative abstractions, premature optimization, and dependencies without a concrete need.
- Keep the developer in control of product direction, architectural decisions, scope, commits, and releases. Do not commit, push, merge, tag, or release unless explicitly requested.
- For reviews, distinguish evidence from assumptions and cite relevant files. Independent review and product-owner acceptance remain separate from implementation completion.

## Anslag Verification Pilot

- Before implementation or verification, inspect repository status and confirm the applicable baseline specified by the current assignment. Distinguish expected working changes from unexpected changes; resolve unexpected changes with the product owner before proceeding.
- During ANS-PILOT-01, verify the local Anslag executable against the pin in the assignment; do not install or update Anslag.
- Configured checks execute project commands with the user's permissions; Anslag is not a sandbox. The product owner alone reviews the configuration and runs `anslag trust` from the Glimt root. Assistants must not run `trust`, use `--trust-once`, or change trust records.
- After authorization, run these checks in order and proceed only when each succeeds:
  1. `anslag verify --only test`
  2. `anslag verify --only build`
  3. `anslag verify --only chromium`
- Use `--force` for an affected check when dependencies, environment or other relevant unobserved inputs change, or when evidence applicability is uncertain. Anslag does not fingerprint all interpreters or installed dependencies.
- Require a successful fresh build before Chromium; do not rely on earlier build evidence to supply `dist`. Immediately before Chromium, confirm preview port `4173` is free. Do not stop another user's server.
- Keep Anslag evidence and review material local under Git-ignored `review/anslag/`. Record actual outcomes, durations and run IDs in the handoff. Preserve direct fallbacks: `npm test`, `npm run build`, and `npx --no-install playwright test --project=chromium`.
- Prepare one local named review with the original assignment and existing evidence; do not publish duplicates or rerun checks for review preparation. OpenCode independently validates the exact review ID and inspects the diff and evidence. The product owner alone accepts the iteration.
