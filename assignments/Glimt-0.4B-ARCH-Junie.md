# Junie assignment | Glimt 0.4B-ARCH | Isolated comment model prototype

25 December 2026 · Extended · Technical feasibility only

## Question and decision boundary

Can Glimt classify comments, preserve literal Markdown examples, extract private notes and reject malformed input using markdown-it 15.0.3 without altering syntax during classification or repeatedly parsing the entire deck per comment?

Lars approved CM.1–CM.11 and ARCH-01–ARCH-05 for this investigation. Model C (a parser plugin plus Glimt-owned source mapping and classification) remains a candidate. Demonstrate feasibility or document a reproducible blocker. Either is a useful outcome. No production implementation, R3, approval or baseline amendment is authorized. OpenCode will independently reproduce the prototype. Lars and ChatGPT will decide the architecture afterwards.

## Starting material and isolation

- Repository smedje-online/glimt, feature/0.4b-document-model-navigation, Git base 6754e37772aeefc2dbfec12d95999428d86ba82a. R2 remains uncommitted with Changes requested.
- R2 review/0.4B/R2/Glimt-0.4B-R2.zip, SHA-256 2367f55ea08383daa85a97b9898b5c3dba2e8130e5f406c694e719ade5d915dd.
- Independent R2 review under review/0.4B/opencode-review-R2/ or Glimt-0.4B-independent-review-R2.zip, SHA-256 fea8437f4097b3f1c8a1344388c0d35a4808c995e9e838566b4ce5a22599af26. Read report.md, matrix.md, evidence.md and the probe sources. Preserve previous inputs.
- Read AGENTS.md, STATUS.md, docs/design/v0.4.md and relevant R2 code and tests. Follow Smedje Development Practices at 05c9ac922a188999ca909e8be365625dc753041c. Use English. This assignment supplies the newer prototype rules. Earlier documents remain historical evidence wherever they differ.
- Record branch, HEAD, versions and initial/final working state. Verify R2 identity and compare submitted paths without inspecting the private colleagues deck. Keep all prototype work under ignored review/0.4B/ARCH/ in its own directory. Do not copy entire source trees into test discovery. Use explicit standalone scripts or isolated tooling with no discoverable project test filenames. Leave R2 code, configuration, dependencies, lockfiles, tracked documentation and earlier evidence unchanged. No commits, pushes, staging or releases.

## Binding principles

- ARCH-01. Immutable original source. Maintain exact original offsets and line references through any newline normalization. Never insert markers, pad or delete earlier notes to infer code ownership for later openers.
- ARCH-02. markdown-it is authoritative for Markdown structure and code context. Use supported extension points. Keep raw HTML disabled. Document rule ordering, parser options, renderer parity, nested tokens and API stability. Do not build a parallel Markdown parser.
- ARCH-03. Establish one authoritative classification reused for structure, private notes, diagnostics and public output. Do not classify original notes again per slide or view. Explain how leading comments can expose a substantive heading without creating spurious code or slide boundaries.
- ARCH-04. Validate before activation. Invalid input produces presenter-side diagnostics and no activatable public result. Demonstrate this at the prototype boundary. Do not publish partial content or silently fall back to raw input.
- ARCH-05. Whole-document parse count must remain bounded independently of comment count. Include work performed by helpers, fragment parsing and rendering in the cost analysis. Avoid moving the same repeated work into scans of one large slide.

## Comment model for the prototype

- CM.1. Zero or one trailing private note block per slide. Preserve note-only slides. Notes do not contribute to public layout, overflow, rank or navigation.
- CM.2. Preserve ordinary source comments in original source only. Ignore them in public rendering, Presenter slide previews, notes and structural interpretation. No warning for valid syntax. Preserve genuine code literals.
- CM.3. The last qualifying top-level trailing block before a real separator or EOF is the note. Earlier blocks are source comments. Blank lines are permitted. An empty note is allowed and yields no note content. A one-line comment is a source comment.
- CM.4. Standalone opener and closer occupy their own lines. A standalone closer inside genuine code does not terminate the block. Literal HTML comment examples inside code are preserved.
- CM.5. An unterminated note blocks activation with an original opening-line error.
- CM.6. Every unclosed non-code comment blocks activation. This replaces B.5 warning-and-continue for the prototype, including ordinary inline comments.
- CM.7. An unmatched standalone closer outside code blocks activation with its line number. Keep ordinary text such as Input --> Processing and genuine code examples.
- CM.8. Accept up to three leading spaces and trailing whitespace for standalone note delimiters, subject to actual Markdown context. Four spaces alone do not prove code.
- CM.9. Preserve the note body as an independent Markdown fragment, including paragraphs, headings, lists, tables and code. Its thematic breaks never split slides. No raw HTML, notes UI or @public behavior.
- CM.10. Apply identical standalone block syntax before deciding whether the block is a note or an ordinary source comment. Inline and single-line comments retain ordinary closing behavior.
- CM.11. A closer within an unclosed code fence is literal. If no eligible closer remains, block activation and report the note opening line, adding the suspected fence opening line where identifiable.

Preserve unrelated approved document semantics including Setext, exact top-level separator spelling, intentional internal blanks, source indentation, six ranks and logical references. Keep diagnostics and teacher material out of all public outputs. Do not implement fragments, synchronization, navigation changes, distribution or notes UI.

## Checkpoint 1 — Prove ownership and precedence

Before broad testing, produce a small runnable example tracing original ranges, token context, classification and validation. Show how a fence inside a note cannot capture public content outside the note, and how an apparent opener inside a valid multiline code span cannot interrupt that span. Show the real boundary when a note contains a literal closer in fenced code.

Use exact strings from these JSON cases in addition to the appendix.

~~~json
{"spanAcrossOpener":"`alpha\n<!--\nomega`\n\n---\n## Next","literalCloser":"<!--\n~~~\n-->\n~~~\n-->\n\n---\n# Next","brokenFence":"<!--\n~~~\n-->\n\n---\n# Next"}
~~~

Expect two slides with literal code for spanAcrossOpener, a note-only slide followed by Next for literalCloser, and blocked activation with line 1 and fence line 2 for brokenFence.

Demonstrate exact mapping for repeated strings, CRLF, tabs, quoted lists, image descriptions and multiple adjacent comments. Explain the limitations of line-only token maps and offsets local to inline content. A rule that always interrupts paragraphs or checks only direct token children is insufficient. Report any ambiguity requiring a product decision, private parser APIs, dependency changes or a fork. Keep uncertain inputs out of public output and label them unresolved. Do not silently relax the contract.

## Checkpoint 2 — Evidence and scaling

Run all 57 appendix inputs. Preserve the two original groups of 33 and 24. Write explicit expected outcomes before comparing results. Include a row per ID with original expectation, applicable CM change, expected and actual activation, source range, private classification, public Markdown and rendered result, rank/reference, diagnostic and pass/fail/unresolved. Use real assertions and report skipped cases. A missing marker is insufficient if visible content or code was lost.

- Recheck FIND-09 and FIND-11 joined, joinedOpen, later, two, twoTab, twoOpen and threeSpaces. Retain all original source. No private marker may appear in public text, code, attributes or preview data.
- Recheck FIND-12 and FIND-13 schemeOpen, schemeClosed, altOpen, altClosed and altLink. Confirm real code and image alt text, no false truncation and the following slide. Document renderer differences for HTTPS variants.
- Preserve corrections to earlier findings. For unfinished, openTail, openRule, crossUnclosed, indentOpen, quoteOpen, twoOpen, joinedOpen and lineMap expect blocked activation instead of warnings. Re-evaluate missedWarning, tildeWarning, hiddenFence and tildeHidden under CM.11. Their apparent first closer lies inside a fence. Never treat showing a fragment of a rejected deck as a pass.
- Add independent cases for every CM rule including unmatched closers, empty notes, multiple trailing blocks, source comments before and after visible content, actual code next to private notes, and valid and invalid fences. Report ambiguous cases separately. Keep the two official demos unchanged and check their structure.
- Measure both demos and the earlier 200-slide workloads with 0, 1 and 3 comments per slide. Respect CM.1 by using at most one qualifying note per slide. Include a single large slide with many ordinary comments. Compare identical inputs on R2 and the prototype under the same runtime. Record byte counts, complete parses, total text processed, warmup, sample count, medians and limitations. No invented timing threshold.

## Handoff

Deliver review/0.4B/ARCH/Glimt-0.4B-ARCH-prototype.zip. Include the assignment, standalone source, runnable entry point, fixtures, assertions, all commands and setup, actual logs, benchmark data, outcome matrix, design rationale, failures, open questions and a feasible/partially feasible/blocked recommendation. Include a prototype-only diff or inventory and evidence of unchanged R2 files. Exclude dependencies, private material, caches and recursive archives. Verify the archive and reproduce from a clean extraction. State what was tested at parser/render level versus in a browser. Do not claim product integration.

Stop for independent OpenCode review. If blocked, deliver a minimal reproducer and partial evidence with the specific design question. Do not proceed to R3.

## Appendix — Exact synthetic inputs

Extract the following JSON object without altering whitespace inside strings. The first group ends at multiSlash. The second begins at two. These are inputs from the independent R2 logs, not an expected-output oracle.

~~~~json
{
  "prefix": "<!-- PRIVATE --> Visible",
  "heading": "<!-- PRIVATE --><!-- longer note --> ## Heading",
  "only": "<!-- `PRIVATE` -->",
  "unfinished": "<!-- note\n`PRIVATE`",
  "multiNote": "<!-- ``PRIVATE``\n~~~\n---\n# not a heading\n-->\n## Heading",
  "tail": "# A\n--- <!--\nPRIVATE\n-->\n## Child",
  "rule": "# A\n--- <!-- PRIVATE -->\n## Child",
  "openTail": "# A\n--- <!--\nPRIVATE\n## Child",
  "openRule": "# A\n--- <!-- PRIVATE",
  "adjacent": "# A\n<!-- PRIVATE -->\n   --- \t\n## Child",
  "setext": "Title\n---",
  "lostSlide": "`alpha\n<!-- literal\nomega`\n\n---\n## Next",
  "multiline": "`alpha\n<!-- literal -->\nomega`",
  "double": "``alpha\n<!-- literal `\nomega``\n\n---\n## Next",
  "triple": "Use ```alpha\n<!-- literal -->\nomega```\n\n---\n## Next",
  "missedWarning": "<!--\n```\n-->\n<!-- PRIVATE",
  "hiddenFence": "<!--\n```\n-->\n<!--\n# PRIVATE\n---\n-->\n## Title",
  "tildeWarning": "<!--\n~~~~\n-->\n<!-- PRIVATE",
  "tildeHidden": "<!--\n~~~~\n-->\n<!--\n# PRIVATE\n---\n-->\n## Title\n\n```html\n<!-- literal -->\n```",
  "genuine": "    <!-- literal indented -->\n\n~~~html\n<!-- literal fenced -->\n~~~\n\nUse `<!-- literal inline -->`",
  "quoteCode": "> ~~~\n> <!-- literal -->\n> ~~~\n\n<!-- PRIVATE -->",
  "crossHeading": "# `start\n<!-- PRIVATE -->\nend`",
  "crossList": "- `start\n- <!-- PRIVATE --> end`",
  "crossUnclosed": "# ``start\n<!-- PRIVATE\nend``\n---\n## Child",
  "paragraph": "Public\n    <!-- PRIVATE -->",
  "listIndent": "- Public\n    <!-- PRIVATE -->",
  "indentOpen": "Public\n    <!-- PRIVATE\n\n---\n## Child",
  "quoteEnd": "> ~~~\n> code\n\n<!-- PRIVATE -->\n## Public",
  "quoteOpen": "> ```\n> code\n\n<!-- PRIVATE\n---\n## Child",
  "listFence": "- ~~~\n  <!-- literal -->\n  ~~~\n\n<!-- PRIVATE -->",
  "indentedSpan": "`alpha\n    <!-- literal\nomega`\n\n---\n## Next",
  "slashClose": "`alpha <!-- literal \\`\n\n---\n## Next",
  "multiSlash": "``alpha\n<!-- literal\nomega\\``\n\n---\n## Next",
  "two": "<!-- first -->    <!-- PRIVATE -->",
  "twoTab": "<!-- first -->\t<!-- PRIVATE -->",
  "twoOpen": "<!-- first -->    <!-- PRIVATE\n\n---\n## Next",
  "threeSpaces": "<!-- first -->   <!-- PRIVATE -->",
  "joined": "Public <!-- first\n-->\n    <!-- PRIVATE -->",
  "joinedOpen": "Public <!-- first\n-->\n    <!-- PRIVATE\n\n---\n## Next",
  "later": "# Top\n---\nPublic <!-- first\n-->\n    <!-- PRIVATE -->\n\n~~~html\n<!-- literal -->\n~~~\n\n---\n## Next",
  "markerOpen": "<https://example.invalid/`<!--literal`>\n\n---\n## Next",
  "markerClosed": "<https://example.invalid/`<!--literal-->`>\n\n---\n## Next",
  "schemeOpen": "<note:`<!--literal`>\n\n---\n## Next",
  "schemeClosed": "<note:`<!--literal-->`>\n\n---\n## Next",
  "altOpen": "![`<!-- literal`](/absent.png)\n\n---\n## Next",
  "altClosed": "![`<!-- literal -->`](/absent.png)\n\n---\n## Next",
  "altLink": "[``<!-- literal``](/target) <!-- PRIVATE -->\n\n---\n## Next",
  "escapedTicks": "\\`alpha <!-- PRIVATE --> omega`\n\n---\n## Next",
  "escapedComment": "\\<!-- literal --> <!-- PRIVATE -->\n\n---\n## Next",
  "evenSlashes": "\\\\<!-- PRIVATE -->\n\n---\n## Next",
  "collision": "`GLIMT_COMMENT_CODE_0_END` <!-- PRIVATE --> `<!-- literal -->`\n\n---\n## Next",
  "afterNotes": "<!-- first -->\n<!-- second\n---\n-->\n> - ~~~~\n>   <!-- literal -->\n>   ~~~~\n\n<!-- PRIVATE -->\n\n---\n## Next",
  "lineMap": "# A\r\n---\r\n<!-- a\r\n---\r\n-->\r\n#### Gap\r\n<!-- PRIVATE\r\n---\r\n## Hidden",
  "span": "Use ````alpha\n<!-- literal ` and ``` \nend\\```` <!-- PRIVATE -->\n\n---\n## Next",
  "list": "- Text <!-- PRIVATE -->\n\n      <!-- literal -->\n\n<!-- PRIVATE -->\n\n---\n## Next",
  "realCode": "    <!-- literal -->\n\nPublic\n\n    <!-- literal -->\n\n<!-- PRIVATE -->\n\n---\n## Next",
  "bare": "Public\n    <!-- PRIVATE -->\n\n---\n## Next"
}
~~~~
