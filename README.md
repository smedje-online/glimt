# Glimt

**Present freely.**

*An experimental, Markdown-based presentation platform built with open web technologies.*

## What is Glimt?

Glimt is an experimental presentation platform that explores a different approach to creating and delivering presentations.

Instead of relying on traditional presentation software, Glimt embraces **presentation as code**:

- **Markdown** for content
- **CSS** for styling and layouts
- **TypeScript** for presentation logic and interaction
- **HTML** for browser-based presentations
- **Git** for version control

Glimt builds on [Marp](https://marp.app/) and aims to provide a flexible presentation experience with a particular focus on presenter tools, extensibility, and interactive content.

The long-term ambition is to explore how open web technologies can enable a more flexible, extensible, and expressive way of creating and delivering presentations.

## Why Glimt?

Glimt started with a simple frustration.

When presenting with two screens, the presenter should be able to control the entire presentation from the Presenter View, without having to interact with the audience-facing screen.

Marp provides an excellent foundation for creating presentations using Markdown, but its Presenter View is intentionally minimal.

Rather than extending the existing presentation interface, Glimt explores building a custom presentation experience on top of **Marp Core**.

What began as an idea for an extensible presenter toolbar gradually evolved into a broader experiment in browser-based presentation software.

## Design principles

Glimt is guided by a few principles:

**Open by design**  
Prefer open formats, web standards, and portable technologies over proprietary ecosystems.

**Markdown first**  
Presentation content should remain readable, editable, and version-controllable as plain text.

**Build on existing tools**  
Use Marp Core for Markdown rendering rather than reinventing functionality that already works well.

**Presenter experience matters**  
The presenter should have a useful, flexible interface for controlling and navigating presentations.

**Extensible, not complicated**  
Keep the core simple while allowing more advanced presentation features to evolve over time.

**Compatibility matters**  
Existing Marp presentations should work with little or no modification. Glimt-specific features should remain optional wherever possible.

## Architecture

Glimt separates rendering, presentation logic, and user interfaces.

```text
Marp Markdown + CSS
        |
        v
     Marp Core
        |
        v
 Glimt Presentation Runtime
        |
        +------------------+
        |                  |
        v                  v
  Audience View      Presenter View
```

The main responsibilities are:

- **Marp Core:** Rendering Markdown into HTML and CSS.
- **Glimt Runtime:** Slide navigation, presentation state, transitions, and synchronization.
- **Glimt UI:** Audience View, Presenter View, controls, and navigation tools.
- **Build tooling:** Packaging presentations for browser-based delivery.

The architecture is still experimental and may evolve as the project develops.

## Roadmap

Glimt is being developed incrementally, starting with a minimal presentation runtime.

| Milestone | Goal |
|---|---|
| 0.1 | Render Marp Markdown and implement custom slide navigation |
| 0.2 | Introduce Presenter View and synchronize presentation windows |
| 0.3 | Add an extensible presenter toolbar and slide overview |
| 0.4 | Explore transitions and incremental content reveals |
| 0.5 | Experiment with advanced layouts and themes |
| 0.6 | Package presentations for standalone, preferably offline, use |

These milestones describe a direction rather than a fixed release schedule.

### Future possibilities

Beyond the initial milestones, Glimt may explore interactive slides, configurable presenter layouts, non-linear navigation, animated diagrams, and richer presentation experiences.

These are ideas, not commitments.

## Technology

The initial technology choices are:

- TypeScript
- Marp Core
- HTML and CSS
- Node.js
- Git

Additional tools and frameworks will be introduced only when they solve a concrete problem.

## Project status

**Status: Early experimentation / Pre-alpha**

Glimt is currently a personal learning and experimentation project.

The first objective is deliberately small:

> Render an existing Marp Markdown presentation using Marp Core and navigate its slides using Glimt's own presentation runtime.

There is no stable release or installation procedure yet.

## Open source

Glimt is currently a personal project, but it may become an open source project in the future.

The choice of license, distribution model, and contribution guidelines has not yet been finalized.

## The name

*Glimt* is a Scandinavian word associated with a brief flash or glimpse of light.

It reflects the idea of making something visible, sharing an insight, or illuminating a subject — one slide at a time.

---

*Glimt — Present freely.*
