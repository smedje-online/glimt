# Markdown and slide boundaries

This guide describes [0.4C on this branch](../STATUS.md#04c-acceptance). The configurable splitting strategies from v0.3.0 have been retired.

## External fragment definitions

Keep the Markdown independent. For `five.md`, Glimt discovers `five.glimt.yaml` beside it unless you [override or bypass discovery](getting-started.md#roles-and-urls). With no sibling, all content starts visible. The bundled example reads:

```yaml
source: five.md
slides:
  "2":
    fragments:
      - showEach: list.items
```

`source` must resolve from the YAML file's directory to the selected Markdown file. Quote logical slide references such as `"2.10"` to keep them strings. Positive components and indices ignore leading zeros. Hidden slides keep their references.

Selectors follow direct public children, one dot-separated level at a time. Use `heading`, `paragraph`, `list`, `item`, `code`, `image`, `quote`, `table` or their regular plurals. Singular defaults to the first match; `lists.item[2]` takes each peer list's second item. Plurals take no index. Private notes never count. A lone image, optionally linked, counts as an image instead of a paragraph. Inline spans and individual code lines cannot be selected.

`show: [heading, paragraph]` reveals both together. `showEach: [code, list.items]` gives one step for the first code block and one per item, in document order. Entries and selector sequences follow YAML order. Unselected content starts visible unless an ancestor hides it. Explicitly scheduled descendants can appear later. Layout reserves their space throughout.

### Validation and local recovery

Presenter reports blocking errors for invalid YAML, duplicate keys anywhere, missing or mismatched source, invalid or duplicate normalized references, and malformed applicable configurations (including unknown properties, actions or selectors). Each fragment needs exactly one action with a selector or nonempty selector sequence. Absent slide references warn and skip the entire value after key validation. An omitted or empty fragment sequence gives zero steps.

Unmatched valid selectors warn. The first occurrence of a target wins; redundant ancestors adding no content are removed before checking order. If a child would still appear before a hidden ancestor, Glimt warns and removes reveals from the smallest affected list, quote or mixed container. The subtree still follows surviving outer visibility. Independent targets retain their grouping and order. Empty steps disappear. See the [validation matrix](design/v0.4.md#validation).

> **Do not put secrets in HTML comments.** `<!-- text -->` and its contents can appear on screen. Raw HTML is disabled, but this syntax does not hide text or prevent Markdown from affecting slide boundaries and rank.

## Slide boundaries

Put `---` on a line of its own between slides. Use exactly three contiguous hyphens, with up to three leading spaces and optional trailing spaces or tabs. Glimt splits only when `markdown-it` identifies a top-level thematic break. Leave a blank line after prose: `A title` followed immediately by `---` is a Setext H2 on the same slide.

```markdown
# Opening

---

## A question

---

# Discussion
```

Headings alone never split slides. Other rules (`----`, `- - -`, `***`, `___`) and breaks inside lists, quotes or code do not split them either. Keep meaningful indentation, including at the beginning of a slide.

## Rank and navigation

The first substantive public block sets the rank if it is an H1 through H6 heading. Leading blank lines and private notes are skipped. A paragraph or code block before a heading makes the slide inherit the preceding rank, defaulting to H1. A slide's parent is the nearest preceding slide with a smaller rank number. Without one it starts a section. A jump from H1 to H4 creates one child and a Presenter console warning at the heading line.

In the example, Overview labels the slides `1`, `1.1` and `2`. The position counter counts all three slides, so `1.1` is at position `2 / 3`. Right from Opening visits A question; Down jumps to Discussion. Hiding a slide leaves the numbering intact. See [keyboard shortcuts](getting-started.md#keyboard-shortcuts) and [visibility](getting-started.md#slide-visibility-and-blackout).

## Blank slides

Glimt discards whitespace-only segments at the document edges. Between slides it keeps each such segment as a navigable blank with inherited rank. Two consecutive separators between headings therefore create one blank slide. Even a segment containing only a link definition such as `[a]: /url` keeps its position, although the definition renders no HTML. Keep each reference and its definition on the same slide.

If no slides remain, Presenter shows a startup error. A notes-only document keeps its slide even if the note is empty.

## Private notes

For the clearest syntax, start a top-level fence in column one, outside lists and quotes:

````markdown
# A question

What would you try first?

~~~notes
Ask for **two** approaches.

- Compare their assumptions.
- Leave time for questions.
~~~
````

Only the heading and question belong on the public slide. Place any number of independent notes before, between or after public blocks. Each body is kept in order for later private use. Even an empty note keeps its slide. A notes-only slide looks blank, inherits the previous rank (initially H1) and participates in navigation. Leading notes and blanks do not prevent a heading setting rank. Ordinary code does.

- Use at least three tildes or backticks. Close on a separate line with the same character at least as many times, followed only by optional spaces or tabs. Markdown allows up to three leading spaces. A recognized nested or unclosed note blocks activation and identifies the opening line to Presenter.
- The first raw info word must be `notes` (ASCII case-insensitive), allowing spaces or tabs before it and requiring a space, tab or end after it. `NoTeS public` stays private; additional parameters have no effect. `notesbook` and `notes:` are ordinary **public** code. Four leading spaces can also create public indented code.
- A second `~~~notes` inside a note can simply be body text. Glimt cannot infer that you meant to close the first note earlier. Choose a longer outer fence when the body contains shorter fences. Bodies are kept separately without recursive extraction. Ordinary unclosed code follows Markdown.
- To **show the syntax publicly**, put it inside ordinary code as below. The outer four tildes protect the shorter example from recognition:

````markdown
~~~~markdown
~~~notes
This example is visible.
~~~
~~~~
````

Glimt excludes recognized notes from public slides, previews, thumbnails, overflow measurement and synchronized state. Both windows load the Markdown source. Anyone with source access can read the notes, and other Markdown tools may show them as code. Presenter notes display and handouts remain deferred. Earlier builds such as v0.3.0 can show these fences publicly.
