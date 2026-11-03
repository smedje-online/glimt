# Glimt

**Present freely.**

*An experimental, Markdown-first presentation platform built with open web technologies.*

## What is Glimt?

Glimt explores a simple idea: **presentation content should belong to its author, not to the software used to display it.**

A Glimt presentation starts as an ordinary Markdown document. Its content stays readable, editable, reusable, and version-controllable without Glimt or any particular presentation application. Styling, navigation, and interaction are concerns of the presentation layer.

Glimt embraces **presentation as code**:

- **Markdown** for content and structure
- **CSS** for visual presentation
- **TypeScript** for presentation logic and interaction
- **HTML** for browser-based delivery
- **Git** for version control

The long-term ambition is to explore how open web technologies can enable a more flexible, extensible, and expressive way of creating and delivering presentations.

## Why Glimt?

Glimt began with a practical need: a more capable **Presenter View** for teaching with two screens. The presenter should be able to navigate and control a presentation without interacting with the audience-facing display.

The original idea emerged while using [Marp](https://marp.app/), whose Markdown-based approach remains an important inspiration. Over time, the project evolved into an experiment with a **standalone presentation architecture**, independent of any particular Markdown rendering engine or presentation framework.

## Design principles

**Content belongs to the author**  
Presentations remain ordinary Markdown documents, accessible and useful without Glimt.

**Separate content from presentation**  
Themes, layouts, navigation, and other presentation settings should be configurable without embedding tool-specific instructions in the content.

**Use established standards**  
Prefer standard Markdown, HTML, CSS, browser APIs, and open tooling over proprietary file formats or custom syntax.

**Keep the rendering engine replaceable**  
Glimt determines slide boundaries and presentation behavior independently of the renderer. Existing Markdown libraries can handle parsing and HTML rendering.

**Presenter experience matters**  
Design presenter controls and multi-screen workflows as first-class features.

**Keep it small and extensible**  
Explore working features incrementally before introducing more elaborate infrastructure.

## Markdown and slide boundaries

Glimt aims to work with ordinary Markdown, without requiring presentation-specific front matter or directives.

For example:

```markdown
# Introduction to cybersecurity

Why does software security matter?

---

## Threat modeling

An introduction to STRIDE.

---

## Secure coding

How can we prevent vulnerabilities?
```

The slide boundaries are derived from standard Markdown constructs, using a configurable strategy:

| Strategy | Behavior |
|---|---|
| `separator` | A thematic break (for example `---`) starts a new slide |
| `heading` | A configured heading level (H1 by default) starts a new slide |
| `both` | Either a thematic break or the configured heading level starts a new slide |

**Proposed default:** `separator`, so document heading levels retain their semantic meaning. When thematic breaks are used as slide boundaries, they cannot simultaneously serve as horizontal rules within slides.

The parser must distinguish a thematic break from Setext headings, fenced code blocks, and other Markdown constructs. The exact configuration format is not finalized.

## Architecture

Glimt separates document interpretation, HTML rendering, presentation behavior, and user interfaces:

```text
Markdown document (.md)      External presentation settings
           |                              |
           +---------------+--------------+
                           |
                           v
                 Glimt document layer
              (structure & slide boundaries)
                           |
                           v
                Markdown rendering adapter
                   (replaceable engine)
                           |
                           v
                 Glimt presentation runtime
              (navigation, state, interaction)
                           |
                    +------+------+
                    |             |
                    v             v
              Audience View   Presenter View
```

The diagram is conceptual. A Markdown parser and renderer still need to be selected. Marp may remain useful as a reference or optional adapter, but **Glimt must not depend on Marp to define slides or presentation state**.

## Roadmap

Glimt is being developed through small experiments rather than fixed releases.

| Milestone | Goal |
|---|---|
| 0.1 | Parse a standard Markdown file, split it into slides, render HTML, and navigate between slides with Glimt's own runtime |
| 0.2 | Add Presenter View and synchronize it with Audience View |
| 0.3 | Add an extensible presenter toolbar and slide overview |
| 0.4 | Explore transitions and incremental reveals |
| 0.5 | Explore themes and advanced layouts |
| 0.6 | Package presentations for convenient browser-based, preferably offline, delivery |

Future possibilities include speaker notes, configurable presenter layouts, non-linear navigation, interactive slides, and animated diagrams. These are ideas, not commitments.

## Technology

Current direction: TypeScript, standard Markdown, HTML/CSS, browser APIs, Node.js, and Git. The Markdown parser, renderer, UI framework, build tooling, and testing tools have **not yet been finalized**.

## Project status

**Early experimentation / pre-alpha.**

The first technical goal is to open a standard Markdown document in the browser as multiple slides, with Glimt controlling the navigation. There is no stable release or installation procedure yet.

## Open source

Glimt is currently a personal learning project with the possibility of becoming open source. Repository publication, licensing, and contribution arrangements are not yet finalized.

## The name

*Glimt* is a Scandinavian word associated with a brief flash or glimpse of light: a small moment of insight.

---

*Glimt — Present freely.*
