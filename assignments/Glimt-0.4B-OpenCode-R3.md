# Glimt 0.4B-R3 | Independent implementation review

OpenCode · 26 December 2026 · assignments/Glimt-0.4B-OpenCode-R3.md

Review Junie's entire 0.4B-R3 submission for Lars. Communicate in Danish and write evidence in English. Provide an independent recommendation. No remediation, product edits, documentation edits, acceptance or closure. No staging, commits, pushes, merges, tags or releases. Preserve prior evidence and unrelated changes. Never inspect, hash or package the private colleagues presentation.

## Authority and target

Read AGENTS.md, STATUS.md, docs/design/v0.4.md, docs/architecture.md, docs/markdown.md, docs/project-foundation.md and assignments/Glimt-0.4B-Junie-R3.md (verbatim under inputs/ in the submission). Follow https://github.com/smedje-online/development-practices/blob/main/DEVELOPMENT-GUIDE.md and record the revision used. The accepted DESIGN-R1 revision of 26 December governs. Original comment-model expectations conflicting with that revision are retired. R2 remains Changes requested. v0.3.0 remains the completed baseline.

- Target review/0.4B/R3/Glimt-0.4B-R3.zip, SHA-256 3ba08c4c48b01775b6bc10d1647865d15e9058afebf4a93f68b2ea3cbed71a2b.
- Branch feature/0.4b-document-model-navigation, base 6754e37772aeefc2dbfec12d95999428d86ba82a. The uncommitted start includes R2 and accepted documentation.
- Expected design SHA-256 0347441d271b19f94be7f6414591d07cc1bf5c2015507259d5f0ecb204052201. Junie assignment SHA-256 987acc5e3017be6cbc115586085532d1089ddd36fef86f9a28501af818ba8c30.

Record checkout and index state before and after. Use clean isolated extractions outside project discovery. Verify ZIP identity, SHA256SUMS, actual inventory, assignment, design, package scope and provenance. Independently replay diffs/baseline-to-final.diff on replay/base-source.tar.gz and diffs/r3-only.diff on replay/start-of-r3-source.tar.gz. Compare both results with source-snapshot.tar.gz including added and deleted paths. Compare relevant paths to the actual base, R2 and checkout. Explain differences. Never silently substitute the working tree for the submission. If identity differs, separate verified results from unresolved provenance.

## Independent review method

Inspect code and derive expected results from the approved design before relying on Junie's matrices. Read prior/design-r1/, prior/r2/ and prior/arch/. Audit requirements-matrix.md, findings-matrix.md, probe adaptations and the assertions actually executed. Prioritize user-visible outcomes and evidence over test counts. Continue the full review after the first defect.

### Specific reproduction lead for ARCH-03

ChatGPT observed a structural difference using the submitted parseDocument, projectPublicSlides and MarkdownItRenderer with markdown-it 15.0.3. Independently confirm or refute it. This is a review lead, not a prescribed verdict.

````markdown
1. A
~~~notes
SECRET
~~~
1. B
````

Derive the public block sequence from the original parsed document with the recognized private token excluded. Expect two independent ordered lists, each starting at 1. The preliminary render produced one loose ordered list with two items, making B item 2. Repeat with matching bullet markers. Record original tokens, private record count, public projection, final HTML and browser DOM in Presenter and Audience. Compare separate list containers, numbering, paragraph wrappers and spacing. Use a no-note control and a different-marker control. Verify that SECRET never appears publicly. Distinguish structural fidelity from privacy.

Trace src/document.ts publicMarkdownFor, projectPublicSlides, src/renderer.ts and downstream consumers. Determine where classification and reparsing disagree. Extend independently to block boundaries around indented code, lists with continuations, Setext, references, tables, adjacent notes and slide edges. Isolate any parser-native behavior using the same options. Do not prescribe an implementation. Treat future selector behavior only as potential impact. Report minimal reproducible current B failures with exact file and line evidence.

### Full scope

1. Map B.1–B.12, N.1–N.5, NM.1–NM.12, ARCH-01–05 and the B responsibilities of the decision matrix to independent evidence. Respect B.7 supersession and B.8 withdrawal. Execute the B parts of T01–T14 including their variants. Identify all deferred assertions separately. Do not demand future C–F features.
2. Check both fence characters, lengths, raw info, spaces/tabs, ASCII case, ignored parameters, lookalikes, source locations, LF/CRLF, indentation, nesting, literal fences, malformed tails and multiple/empty notes. Distinguish ordinary unclosed code from invalid notes. Exercise errors after valid slides. Verify visible Presenter errors at original opener lines, warnings for skipped ranks, zero-slide rejection, no partial activation and no Audience diagnostics. HTML comments can be public. No legacy masking or mandatory migration.
3. Independently trace public output through previews, Overview, thumbnails, overflow measurement, local mode, paired Audience and synchronized messages. Use unique body and info markers. Inspect actual rendered HTML, attributes, DOM, console and payloads, including long notes and invalid startup. Source-file secrecy and D reload are outside B. Check B.11 and the active English demo.
4. Exercise ranks 1–6, mixed roots, numbering, notes-only edge slides, internal blanks, sequential navigation including Dagens program, section jumps from depth, aliases, Home/End, focus, modal and read-only contexts. Independently reset the prior 3.3 fixture for keyboard Right, toolbar Next and section Down. Check logical references and actual positions separately. Verify visibility-only updates, badges, preview agreement, explicit and inherited flags, active ancestor hiding, directional blackout escape, all-hidden state and Show All Slides. Distinguish blanks from blackout by state and exact content. Use real local and paired browser sessions.
5. Reassess FIND-01–13 and ARCH-FIND-01–08 individually. Separate obsolete mechanisms, surviving requirements, verified resolutions, partial results and new regressions. Preserve historical status. Confirm adapted probes retain applicable assertions. Give new findings stable distinct IDs and avoid double counting.
6. Independently measure T12 for 0, 1, 100 and 1,000 notes on one slide and growing decks, including malformed final notes. Record input bytes, parser calls and volumes, helper work, warmups, samples and per-invocation medians. Inspect rendering and repeated suffix work separately. Distinguish fixed full passes from total cost. Explain discrepancies with probes/scale.mjs and its evidence.
7. In a clean snapshot use npm ci with the lockfile. Run npm test, npm run build, npx playwright test and npx playwright test --workers=1. Inspect and reproduce supplied probes according to the README and verification.md, distinguishing historical red controls from final assertions. Add independent cases outside the product tree. Record exact commands, versions, exit codes, scenario counts, skipped checks and failed attempts. Verify all assertions reach the last scenario. State any environmental limitation precisely.

## Handoff

Deliver review/0.4B/opencode-review-R3/Glimt-0.4B-independent-review-R3.zip under the ignored review tree. Include this assignment, report.md, requirement and prior-finding matrices, exact target hashes, provenance and replay checks, runnable independent probes and fixtures, browser evidence, scaling data, command logs, reproduction instructions, limitations and a checksum manifest. Include enough evidence to reproduce against the original R3 ZIP without nesting it. Exclude unrelated data, caches, dependencies, private files and build outputs. Verify archive integrity, clean extraction and reproduction. Report path and ZIP digest separately.

Lead with the recommendation and findings by severity. For each finding give the requirement, minimal input/actions, expected and actual outcome, source location, evidence, user impact and retest criterion. Separate product defects from evidence gaps and future concerns. State whether the supplied list case reproduced and whether other block types are affected. Identify any material unverified scope. Leave remediation to Junie and acceptance to Lars.
