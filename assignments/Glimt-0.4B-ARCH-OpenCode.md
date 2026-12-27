# OpenCode | Glimt 0.4B-ARCH | Independent feasibility review

26 December 2026 · Extended · Fresh context · No implementation

Advise Lars and ChatGPT whether Model C can satisfy CM.1–11 and ARCH-01–05. Assess the candidate and the evidence separately. A failing prototype does not by itself disprove the approach. No R3, product acceptance, documentation edits, commits, pushes or changes to prior evidence.

## Inputs and identity

Work in smedje-online/glimt, feature/0.4b-document-model-navigation, Git base 6754e37772aeefc2dbfec12d95999428d86ba82a. Verify SHA-256 values before using these inputs.

- review/0.4B/ARCH/Glimt-0.4B-ARCH-prototype.zip — ec53d3b789d1b913d769032bf857f34be488008fee9ecece56132ea039c16c33
- review/0.4B/R2/Glimt-0.4B-R2.zip — 2367f55ea08383daa85a97b9898b5c3dba2e8130e5f406c694e719ade5d915dd
- review/0.4B/opencode-review-R2/Glimt-0.4B-independent-review-R2.zip — f5759a6a5d1f3d1f81fb3815b7366c72689348232db3e8fc74f2c3ec14743f58

Correction to the original assignment: fea8437f… is the R1 review digest. Preserve the original assignment. Read its CM and ARCH clauses as binding for the prototype, overriding conflicting earlier expectations only in this investigation. Read AGENTS.md, STATUS.md, the approved design, prior review and Smedje guide at 05c9ac922a188999ca909e8be365625dc753041c. Record branch, versions and state. Preserve all unrelated changes and private material.

## Review method

1. Inspect archive paths and code. Run the unmodified harness in a clean extraction against an isolated R2 source including the assignment and locked dependencies. Compare machine-readable outputs with the archive. Keep transient copies outside normal project test discovery. Record actual Node version independently of generated benchmark headings.
2. Build independent expectations before consulting candidate results. For every one of the 57 historical inputs, give an explicit verdict on activation, original range and line, private note versus ignored source comment, public Markdown and HTML including attributes, rank, reference, following slides and diagnostics. Account for all 43 positive rows, 13 rejection cases and markerOpen. Preserve intended code and genuine public text. Marker absence alone cannot establish correctness. Verify the 22 additional tests and three checkpoint cases. Separate unresolved policy from implementation defects.
3. Inspect the rule anchors, silent mode, state lifetimes, child token traversal, original UTF-16 offsets, container boundaries and transformed inline sources. Verify actual public extension contracts against markdown-it 15.0.3. Distinguish documented hooks from reliance on internals. Challenge repeated strings, CRLF, tabs, escaped syntax, tables, links, images, nested containers, independent note Markdown and note-only edge slides. Check ambiguous or missed events and privacy before rendering. Do not equate equal rendering of already filtered fragments with correct filtering.
4. Independently construct new cases before reproducing the three observations below. Use synthetic data. Report exact inputs and expected/observed output, including title and alt attributes. Identify any contract decision needed. Examine markerOpen with linkify both ways and propose a consistent interpretation given production renderer settings.
5. Verify ARCH-05 instrumentation and timing on both real demos and every assigned workload. Distinguish full-document passes from fragment parsing and helper costs. Probe increasing comment density on one large slide. Explain measurement limitations and any nonlinear behavior with evidence. No arbitrary time gate.
6. Assess R2 preservation, isolation and handoff reproducibility. Browser integration is outside the prototype mandate. Identify required later checks without representing them as executed. No production changes.

## Additional observations for independent reproduction

Use these JSON strings in an isolated wrapper around the candidate inspect function. Preserve the original runner and document any harness delta.

~~~json
{"table":"| A | B |\n|---|---|\n| ok | <!-- PRIVATE --> |","image":"![<!-- PRIVATE -->](url)","title":"[foo](url \"<!-- PRIVATE -->\")"}
~~~

Preliminary parser-level observations were blocked activation with unknown source line for table and image, and retained marker in public Markdown and the HTML title attribute for title. Determine independently whether each is a mapping defect, a classification gap or an unresolved syntax decision. Include visible prose, literals and valid controls. No actual projected display has been claimed.

## Deliverable

Prepare review/0.4B/ARCH/opencode-review/Glimt-0.4B-ARCH-independent-review.zip with English report, requirements and fixture matrices, independent tests, logs, reproducible commands, benchmark methodology, limitations and input identities. Use ARCH-FIND-NN IDs with severity, confidence, location, impact and reproduction. Give separate feasibility and readiness recommendations and identify decisions for Lars. Stop with a short Danish summary and exact paths. Do not start remediation.
