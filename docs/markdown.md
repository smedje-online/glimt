# Markdown and slide boundaries

This guide covers v0.3.0. The [v0.4 design](design/v0.4.md#document) retires configurable splitting and uses headings for hierarchy. Its [optional YAML definitions](design/v0.4.md#definitions) are planned work.

Glimt uses ordinary Markdown as presentation content and `markdown-it` to parse its block structure. There is no required front matter or Glimt-specific Markdown syntax. The document parser identifies slide boundaries from top-level Markdown tokens, then keeps the Markdown for each slide for rendering.

## Strategies

`parseDocument` in `src/document.ts` accepts a `slideBreak` option with three values:

| Strategy | Behavior |
|---|---|
| `separator` | A top-level thematic break starts a new slide. This is the parser default. |
| `heading` | A heading at the configured `headingLevel` starts a new slide. |
| `both` | Both top-level thematic breaks and configured headings start new slides. This option is experimental. |

The relevant TypeScript options look like this:

```ts
parseDocument(markdown, {
    slideBreak: 'heading',
    headingLevel: 2
})
```

`headingLevel` can be `1` through `6`. When `heading` or `both` is selected and no level is supplied, it defaults to H2. It is ignored with `separator`. These options are currently passed in TypeScript (`src/main.ts`); external configuration files are not supported. The prototype explicitly selects `separator`, matching the parser default.

### `separator`

Use a thematic break between slides:

```markdown
# Opening

First slide content.

---

# Next slide

More content.
```

Top-level thematic breaks written as `---`, `***`, or `___` can be boundaries. With this strategy they cannot also be used as horizontal rules between slide content.

### `heading`

With the default `headingLevel` of 2, each top-level H2 starts a slide. A heading boundary belongs to the slide it starts; content before the first matching heading remains a slide of its own:

```markdown
# Presentation title

## First slide

First slide content.

## Second slide

More content.
```

Headings at other levels do not create boundaries unless `headingLevel` is changed.

### `both` (experimental)

Either an H2 heading or a top-level thematic break starts a slide when using default heading settings:

```markdown
## First slide

First slide content.

---

## Second slide

More content.
```

Because both kinds of boundary are active at once, use this option only where that combined behavior is intended. Empty sections caused by adjacent boundaries are omitted.

## Markdown parsing details

- A Setext heading underline is not a thematic break. For example, `A title` followed by `---` forms an H2 Setext heading, so it does not split a document using `separator`. With `headingLevel: 2`, it is recognized as a heading boundary just like an ATX H2 (`## A title`).
- Boundaries are recognized only at the top level. Thematic breaks and headings inside blockquotes, list items, fenced code blocks, and indented code blocks do not split slides.
- Leading, trailing, or consecutive boundaries do not produce empty slides. Each slide's Markdown is trimmed, and empty results are omitted. An empty or whitespace-only source therefore parses to zero slides.
- The runtime requires at least one slide, so an empty/whitespace-only presentation cannot currently be started by the app.

These behaviors are covered by the parser tests in `src/document.test.ts`.
