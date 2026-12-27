# Glimt 0.4B-DESIGN-R1 | OpenCode documentation assignment

Issued 26 December 2026 · smedje-online/glimt · Documentation only

Prepare a reviewable revision of the v0.4 design, delivery plan and acceptance criteria for fenced Markdown notes. Lars (Product Owner) approved NM.1–NM.12 and ARCH-01–ARCH-05. The integrated revision still requires independent review by ChatGPT and acceptance by Lars. Junie will receive a separate implementation assignment afterwards. Report to Lars in Danish. Write repository documentation and evidence in English.

## 1. Establish the baseline

Follow AGENTS.md and the Smedje development guide at https://github.com/smedje-online/development-practices/blob/main/DEVELOPMENT-GUIDE.md. Record the guide revision used. Read STATUS.md, README.md, docs/design/v0.4.md, docs/project-foundation.md, docs/architecture.md and docs/markdown.md. Inspect relevant source and tests read-only to distinguish implemented, submitted and planned behavior.

The last completed product baseline is v0.3.0. Preserve the 25 December approvals of DP-01, 0.4A and 0.4B-DESIGN. The expected working context is feature/0.4b-document-model-navigation against 6754e37772aeefc2dbfec12d95999428d86ba82a with uncommitted R2 work. R2 received Changes requested. The ARCH prototype was an investigation. Neither is an accepted product baseline.

Record branch, HEAD, index and working state. Preserve pre-existing changes including untracked work. Capture byte copies of each in-scope document before editing. Compare against these copies, since HEAD alone cannot isolate this assignment. If the branch or baseline differs, establish and explain the actual relationship before editing. Stop only affected edits if conflicting work cannot be separated safely.

Locate existing evidence under review/0.4B/ including R2/Glimt-0.4B-R2.zip (SHA-256 2367f55ea08383daa85a97b9898b5c3dba2e8130e5f406c694e719ade5d915dd), Glimt-0.4B-independent-review-R2.zip or opencode-review-R2/, and ARCH/Glimt-0.4B-ARCH-independent-review.zip or extracted equivalents. Read reports, matrices, requirements and relevant fixtures. Verify identities from actual artifacts. The older ARCH prompt misattributes an R1 hash to the independent R2 archive. Record missing evidence explicitly and continue supported work. Never invent a verification result.

## 2. Apply the approved decision delta

This assignment supersedes conflicting comment-model rules only within the stated scope. Keep every unaffected decision, iteration boundary and acceptance obligation. Preserve historical wording or a traceable historical reference. Explain why Model C (hybrid HTML comment recognition) was rejected following R2 and ARCH. Map earlier CM decisions where evidenced. Do not invent missing CM wording or adopt the exploratory ARCH-06 proposal.

### Notes model

- NM.1 — Notes are authored in the Markdown document as private fenced blocks. Keep presentation configuration separate. Recommend a line containing ~~~notes at column one, Markdown body, then ~~~ on its own line.
- NM.2 — Accept standard tilde and backtick fences of all valid lengths under the project's markdown-it rules. Closing marker must match the character and be at least as long as the opening marker.
- NM.3 — Match the first raw info word notes case-insensitively in ASCII after optional spaces or tabs. Require end of info or a space/tab after it. Retain the original info. Ignore all subsequent parameters silently. Even notes public is private. notesbook is ordinary code. Future publication requires an explicit compatibility decision.
- NM.4 — Allow zero or more independent top-level notes anywhere on a slide. Preserve source order, location, original info and Markdown body. Notes do not create navigation steps, hierarchy nodes or public overflow. Sequential display and fragment associations remain future ideas.
- NM.5 — An unclosed recognized note blocks activation. Report its opening line to the presenter. No partial public projection. Preserve normal Markdown behavior for ordinary unclosed code.
- NM.6 — Recognized note fences nested in lists or block quotes block activation with source location. Literal notation inside an ordinary outer code block remains code. Determine nesting from parsed structure.
- NM.7 — Retain notes-only slides, including both edges. Inherit the previous rank, defaulting to H1 without a predecessor. The audience sees a blank slide distinct from blackout. Preserve the approved whitespace-only edge and interior rules.
- NM.8 — No special HTML comment semantics, validation, masking or general comment-out feature. With raw HTML disabled, comment syntax and its contents may appear publicly. Document this prominently. No privacy guarantee for source files or external parsers.
- NM.9 — Preserve body Markdown for later private rendering as a separate fragment without recursive notes extraction. Presenter notes UI, public handouts and rendering features are outside this revision.
- NM.10 — Skip notes and blanks when identifying the first substantive public block for heading rank. Ordinary code counts as substantive. Preserve the existing rank rules otherwise.
- NM.11 — Retain empty notes without warning, including on an otherwise empty slide.
- NM.12 — No production decks exist. No migration, legacy compatibility, historical demo preservation or byte equality requirement. Demos may be replaced, adapted or removed in later authorized work. Retain Introducing Glimt as primary demo and keep technical tests in dedicated fixtures. Demos must follow the current specification. Revise B.11 accordingly. Do not edit demo files here or prescribe conversion of the 27 old comments.

### Architecture

- ARCH-01 — Keep the original source immutable with reliable source locations. Distinguish original text from parser-normalized content.
- ARCH-02 — Use markdown-it as the authority for Markdown structure. No independent general Markdown parser.
- ARCH-03 — Classify blocks once from the same token interpretation for notes, slide boundaries, rank and public content. Preserve public block boundaries. Avoid deletion and reparsing that changes Setext headings, indentation or code ownership. No private note body or metadata in public slide projections or audience synchronization payloads.
- ARCH-04 — Validate the complete candidate before activation. Distinguish blocking diagnostics from warnings. Preserve existing non-note diagnostics and specify observable failure behavior without inventing new UI.
- ARCH-05 — Bound full-document parses independently of note count. Avoid repeated suffix scans. Require evidence across increasing input sizes. Do not infer linear complexity from parse counts.

The feasibility probe in the appendix is supporting evidence only. A fence token alone does not certify closure. A second opener inside a valid note may be literal body text. Four leading spaces can produce public indented code. Explain these limits to authors without adding a heuristic parser or promising detection of author intent.

## 3. Deliver the integrated revision

1. Edit docs/design/v0.4.md as the canonical design. Update normative prose, decision matrix, change history, delivery responsibilities, examples, acceptance tables, risks and open questions. Trace at least DOC-01–05, HIE-05–08, SYN-01–04, B.3–B.5, B.11 and B.12 and search for indirect effects throughout B–F. Preserve all original 152 decision IDs and 17 planning IDs with explicit dispositions. Retain stable anchors where possible. Do not leave contradictory active rules.
2. Align docs/markdown.md with author guidance and safe literal examples. Align docs/architecture.md with ownership, validation, projections and complexity. Clearly label planned functionality alongside current behavior. Update docs/project-foundation.md and STATUS.md for scope and pending gates. Edit README.md or AGENTS.md only where needed for consistency. Keep historical acceptance records intact. No changes to shared practices.
3. Produce a traceability matrix mapping each NM and ARCH ID to affected prior IDs, changed sections, observable acceptance cases and owning iteration. Give every FIND-01–13 and ARCH-FIND-01–08 a separate row with source, historical outcome, current applicability, rationale and remaining evidence. Preserve FIND-09 partial and FIND-11–13 regressions as historical R2 results. ARCH-01 and ARCH-FIND-01 are distinct namespaces. Separate obsolete mechanisms from surviving obligations such as public fidelity, adjacency, rank, diagnostics, navigation and performance. A superseded requirement does not prove a defect fixed.
4. Define reproducible future test cases with concrete input, expected public output, private blocks, ranks, diagnostics and activation outcome as applicable. Include both fence characters, length and whitespace variants, empty and multiple notes, misleading info, notes-only edges, ordinary blanks, separators and headings inside notes, code literals, nested and unclosed cases, HTML text, adjacency and Setext, and projection privacy. Include scaling and unchanged navigation regressions. Assign tests to the proper iteration. Document any genuine unresolved decision for Lars without silently choosing policy.

## 4. Verification and handoff

Acceptance requires a documentation-only diff, complete decision and finding coverage, consistent status and cross-links, explicit separation of historical and planned behavior, and a reproducible package. Check relative links and anchors, ID coverage and duplicates, obsolete normative text, whitespace and scope. Check the actual incremental diff as well as git diff --check. Compare initial and final product and index state. Record exact commands, outputs, limitations and any pre-existing failures. No build or runtime test is required for documentation alone. Do not present future tests as passed.

Use ignored review/0.4B/DESIGN-R1/ for evidence. Deliver Glimt-0.4B-DESIGN-R1-review.zip there with a README, this original assignment, before/after copies of affected documents, complete incremental unified diff, decision and finding matrices, evidence log, open items and checksum manifest. Include enough unchanged context to review cross-references. Verify clean extraction, manifest and patch replay against before copies with byte comparison to after copies. Exclude private material, dependencies, recursive packages and unrelated changes. Do not link tracked docs into ignored review paths.

No product, demo, test, configuration, dependency or lockfile edits. Do not read or package the private colleagues deck. Preserve previous assignments and review evidence. No staging, commits, pushes, merges, tags, releases or closure. Report changed files, verification results, unresolved issues, package path and SHA-256 to Lars. Set the next gate to independent documentation review by ChatGPT, followed by Lars's acceptance before Junie planning.

---

## Appendix | Isolated feasibility evidence
Historical probe, written before NM.12. Its migration and preservation recommendations are superseded in full by NM.12. The conversion was an in-memory experiment only.


### Glimt 0.4B | Notes feasibility check
26 December 2026 · R2 source snapshot · Node 24.24.0 · markdown-it 15.0.3

ARCH-01 through ARCH-05 and NM.1–NM.11 inform this isolated experiment. Model C is retired. This is neither an implementation review nor product acceptance.

#### Findings

All assertions below passed. One parse per input sufficed for 1, 100 and 1,000 ordered notes. The probe preserves the source and captures opening line, raw token info and parser-normalized body. It checks closing syntax against the final mapped source line because the fence token has no explicit closed flag. Nested list and quote fences and unclosed notes return the opening line before rendering.

A second same-length notes opener inside a note is literal text until a valid closer. Missing intervening closure cannot be inferred. Four initial spaces can create ordinary indented code and expose the example. Recommend column one for authors. Classify structural boundaries before removing notes to avoid Setext reinterpretation.

The probe checks public block order and separator counts only. It does not exercise slide retention policy, inherited ranks, UI, synchronization, overflow, diagnostics presentation, or end-to-end activation. Private Markdown rendering remains deferred.

#### Compatibility

With HTML disabled, all 26 HTTP/API notes and one overflow note surfaced as public text. Three HTTP/API notes span multiple lines. In-memory delimiter conversion removed all 27 labels from public output. HTTP/API retained 30 segments, overflow 1 and Introducing Glimt 19. No other demo yielded the label. B.11 requires PO approval before changing the HTTP/API example. Preserve the original as historical evidence and verify note bodies and public slide content separately during migration.

#### Reproduction

Save this block outside the checkout as probe.cjs and run node with that script path from the R2 root with locked dependencies installed. Output columns are filename, segments, public labels before conversion and private blocks after conversion. The replacement is specific to these fixtures.

```js
const fs=require('fs'),eq=require('assert').deepStrictEqual
const md=require(process.cwd()+'/node_modules/markdown-it')({html:false,linkify:true,typographer:false})
function probe(s){
 const lines=s.replace(/\r\n?/g,'\n').split('\n'),notes=[],pub=[],slides=[[]]
 for(const t of md.parse(s,{})){
  if(t.type==='fence' && /^[ \t]*notes(?:[ \t]|$)/i.test(t.info)){
   const [a,b]=t.map,m=/^ {0,3}(~{3,}|\x60{3,})[ \t]*$/.exec(lines[b-1])
   if(t.level || b-a<2 || !m || !m[1].startsWith(t.markup))return 'error '+(a+1)
   notes.push([a,t.info,t.content]);continue
  }
  pub.push(t)
  if(t.level===0 && t.type==='hr' && /^ {0,3}---[ \t]*$/.test(lines[t.map[0]]))slides.push([])
  else if(!t.level && t.nesting>=0)slides.at(-1).push(t.tag)
 }
 return {notes,slides,html:md.renderer.render(pub,md.options,{})}
}
const n='~~~notes\nSECRET\n~~~',bt='\x60'.repeat(3)
for(const f of ['~~~','~~~~',bt,bt+('\x60')]){
 const p=probe('   '+f+' NoTeS\tpublic\r\nSECRET\r\n'+f+f[0])
 eq(p.notes,[[0,' NoTeS\tpublic','SECRET\n']]);eq(p.html,'')
}
for(const s of ['~~~notes','~~~notes\nx','~~~~notes\n~~~','~~~notes\n'+bt,'~~~notes\n~~~ x','> ~~~notes\n> x\n> ~~~','- ~~~notes\n  x\n  ~~~'])eq(probe(s),'error 1')
eq(probe('# A\n\n~~~notes\nx'),'error 3')
for(const s of ['~~~notesbook\nSECRET\n~~~','    '+n.replaceAll('\n','\n    '),'~~~~md\n'+n+'\n~~~~','~~~js\nSECRET'])eq(probe(s).html.includes('SECRET'),true)
eq(probe('~~~notes\n~~~').notes,[[0,'notes','']])
eq(probe(n+'\n# A\n\n---\n\n~~~notes\n# X\n---\n~~~\n\n---\n\n'+n).slides,[['h1'],[],[]])
eq(probe('~~~js\nx\n~~~\n# A').slides,[['code','h1']])
eq(probe('A\n'+n+'\n---\n## B').slides,[['p'],['h2']])
eq(probe('~~~notes\nA\n~~~notes\nB\n~~~').notes.length,1)
for(const k of [1,100,1000]){
 const p=probe((n+'\n').repeat(k));eq(p.notes.length,k);eq(p.html,'');eq(p.notes.at(-1)[0],3*(k-1))
}
for(const file of fs.readdirSync('src/demos').filter(x=>x.endsWith('.md'))){
 const s=fs.readFileSync('src/demos/'+file,'utf8'),p=probe(s)
 const q=probe(s.replace(/^<!-- (Underviser-note: .*?) -->$/gms,'~~~notes\n$1\n~~~'))
 eq(q.slides.length,p.slides.length);eq(q.html.includes('Underviser-note:'),false)
 console.log(file,p.slides.length,(p.html.match(/Underviser-note:/g)||[]).length,q.notes.length)
}
```
