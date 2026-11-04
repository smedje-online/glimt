# Glimt — Agent Instructions

## Project purpose

Glimt is a personal learning and experimentation project for **Markdown-first, browser-based presentations** using open web technologies. The author owns the Markdown content independently of the presentation software. Presenter View and a useful two-screen experience are central goals.

Glimt is **independent of Marp Core**. Marp inspired the project, but its former dependency has been removed. Do not reintroduce it or assume Marp-specific Markdown is a requirement. A future open-source release is possible, not a present requirement.

## Source of truth

- For what currently works, inspect **repository code and tests**; do not assume documentation is up to date.
- Read `docs/project-foundation.md` (if present) and the relevant architecture/Markdown documentation for agreed direction, scope, and open questions.
- Follow the developer's explicit task instructions. If code, tests, and documentation disagree, identify the disagreement before acting; do not silently reconcile it.
- Distinguish **implemented behavior**, **agreed design goals**, and **ideas for later**.

## Current architecture and stack

- **TypeScript**, **Vite**, **npm**, **Vitest**, vanilla HTML/CSS and browser APIs; **WebStorm** is the primary IDE.
- **`markdown-it`** parses Markdown; an adapter (`MarkdownItRenderer` implementing `SlideRenderer`) renders slide content into HTML. Do not write a general-purpose Markdown parser.
- **Document Layer** (`parseDocument` in `src/document.ts`) interprets slide boundaries independently of the DOM and renderer. Supported strategies are `separator` (default), `heading` (default H2), and experimental `both`.
- **PresentationRuntime** manages slide state/navigation without depending on Markdown, DOM, or a server.
- **AudienceView** updates displayed slides and the slide counter based on runtime state.
- **`main.ts`** is the composition root connecting document parsing, rendering, runtime, view, and keyboard handling. It is acceptable for a bootstrap module to coordinate these responsibilities.
- Check actual file locations and APIs before relying on these descriptions; they can change during development.

## Current scope

- **Milestone 0.1** (Markdown → document/slides → HTML → navigation) is functionally achieved as an experimental prototype, not a public release.
- **Milestone 0.2** is the next focus: a minimal **Presenter View** and synchronization of active-slide state across two browser windows. Clarify ownership of state and acceptance criteria before implementing the design.
- Speaker notes, rich presenter controls, transitions, fragments, themes, CLI, packaging, offline export, and other roadmap items are **not implemented requirements** unless explicitly requested.
- Avoid turning roadmap ideas into present-day defects or broad unsolicited work.

## Engineering principles

- Prefer standard Markdown, open browser standards, portability, and minimal mandatory external services.
- Separate document interpretation, HTML rendering, presentation state, views, and any future server/build components.
- Make small, understandable, reviewable, testable changes. Avoid unrelated refactoring, speculative abstractions, premature optimization, and new dependencies without a concrete reason.
- Be mindful of Markdown edge cases (thematic breaks, code blocks, headings and document-wide references). Treat existing behavior and limitations as things to verify, not assumptions to paper over.
- Do not change architecture or add major dependencies without discussing alternatives and obtaining approval.

## Working with the developer

- Communicate in **Danish**. Keep source code, identifiers, API names, commands, and relevant technical terms in English.
- Explain significant decisions and tradeoffs concisely. Be constructively critical and prioritize findings as **current issue**, **later consideration**, or **not worth changing now**.
- Keep the developer in control of architectural decisions, Git commits, and scope.

### Analysis and review tasks

- Read the relevant implementation before making claims.
- Do **not** edit files, install packages, or execute commands that mutate project state.
- Cite relevant file paths, and distinguish evidence from assumptions.

### Implementation tasks

- Inspect the affected code, state your intended scope, and then make the smallest necessary changes.
- Add or update focused tests when appropriate, but **leave test execution to the developer unless explicitly asked**. Do not repeatedly invoke tests in an autonomous loop.
- Report exact commands the developer can run (for example `npm test` and `npm run build`), and never claim checks passed unless they were actually executed.
- Summarize modified files, behavior, limitations, and documentation that may need updating.
- Do not create commits, push branches, or alter unrelated files unless requested.

### Architecture decisions

Before substantial architectural changes, new frameworks, or major dependencies: present viable alternatives, explain tradeoffs, recommend the simplest option, and wait for approval.
