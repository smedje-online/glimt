# Glimt — Agent Instructions

## Project purpose

Glimt is a personal learning and experimentation project exploring browser-based presentations built with open web technologies. It uses Marp Core to render Markdown and aims to provide its own presentation runtime and interface, with a particular focus on Presenter View.

The long-term possibility of an open-source alternative to PowerPoint is **not** a requirement for the initial milestones.

## Guiding principles

- Keep the project small, understandable, and enjoyable to develop.
- Favor TypeScript, Markdown, HTML, CSS, browser standards, and Git.
- Reuse Marp Core for Markdown rendering; do not reimplement its functionality.
- Keep rendering, presentation state/runtime, and UI responsibilities separate where useful.
- Preserve compatibility with ordinary Marp Markdown where practical.
- Avoid new dependencies, frameworks, abstractions, and premature optimizations unless a concrete need justifies them.
- Prefer small, reviewable, testable changes over large rewrites.
- Treat architecture and technology choices not explicitly settled as open decisions.

## Current development scope

Work toward small milestones, starting with rendering existing Marp Markdown through Marp Core and navigating the slides using Glimt's own runtime. Presenter View, cross-window synchronization, advanced transitions, and distribution/build packaging are later milestones, not current requirements unless explicitly requested.

Do not turn future roadmap ideas into present-day defects or implementation tasks.

## Working with the developer

- Communicate explanations and discussions in **Danish**. Keep code, identifiers, API names, and technical terms in English.
- Explain significant decisions and relevant tradeoffs concisely.
- Be constructively critical: point out real risks, but distinguish them from optional improvements.
- Preserve the developer's control over scope and architecture.

### Analysis tasks

When asked to analyze, review, or explain:
- Read the relevant code before drawing conclusions.
- Do not modify files, install packages, or run commands that change project state.
- Cite relevant files and distinguish observed behavior from assumptions.
- Prioritize findings as **current issue**, **later consideration**, or **not worth changing now**.

### Implementation tasks

When asked to implement:
- Stay within the stated scope and keep changes minimal.
- Inspect affected code before editing.
- Add or adjust focused tests when appropriate.
- Run relevant existing checks when available, and report what was actually run.
- Summarize changed files, the reasoning behind changes, and any outstanding limitations.
- Do not silently refactor unrelated modules or add dependencies.

### Architecture decisions

Before making a substantial architectural change or introducing a framework or major dependency:
- Present reasonable alternatives and their tradeoffs.
- Recommend the simplest viable option.
- Ask for approval before implementation.

## Source of truth

Follow the developer's explicit task instructions and the current repository code. Where a project roadmap or design document is available, use it for context, but distinguish decided requirements from exploratory ideas. If guidance conflicts, surface the conflict rather than guessing.
