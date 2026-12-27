# OpenCode | Glimt 0.4B | Independent implementation review

## Mandate

Use a fresh context. Independently assess the complete 0.4B implementation for Lars, Product Owner. This is an Extended review of Junie's uncommitted delivery. ChatGPT and Lars will assess findings and task size. Junie owns remediation. Lars alone accepts the product.

Review smedje-online/glimt on feature/0.4b-document-model-navigation against 6754e37772aeefc2dbfec12d95999428d86ba82a. Input is review/0.4B/review.zip, SHA-256 d3c4a3a26f1f1d51e4aaee9b3565cc05b7b2e7d90932492bed8ddaf6dab96f9f. Preserve the original archive, uncommitted work and personal files. Keep the untracked colleagues deck private and outside all tests, diffs and reports. The supplied assignment is a separate input.

Read AGENTS.md, STATUS.md, the approved revised docs/design/v0.4.md, its change record, decision matrix and delivery plan, docs/architecture.md, docs/markdown.md and the archived assignment.md. Follow the independent review guidance and templates at https://github.com/smedje-online/development-practices/tree/05c9ac922a188999ca909e8be365625dc753041c. Older history describes previous behavior. B.11 was delivered before B implementation. The revised N.1–N.5 decisions govern.

## Establish the review target

1. Record branch, HEAD, worktree state, tool versions and archive identity. Inspect the complete package, including nested source snapshot, diff, tests, reports and verification script. Check paths before extraction. Verify that applying implementation.diff to the baseline reproduces the submitted source including additions. Compare with the local checkout and distinguish unrelated inputs. Report any mismatch and identify exactly which revision was tested.
2. Form an independent requirements checklist and inspect implementation and test changes before relying on Junie's conclusions. Cross-check README.md, mapping.md, evidence.md and follow-ups.md against code and observations. Distinguish product defects, test gaps, evidence discrepancies and procedural deviations.
3. Review all five work packages and each B-owned part of shared criteria. Record pass, fail, partial or unverified against each applicable range, with reproducible evidence. Explicitly defer later obligations. Check for scope expansion, diluted existing tests, regressions, privacy issues and duplicated navigation policy.

## Independent checks

Use a clean isolated copy of the exact delivery for experiments. Preserve the submitted checkout. Inspect scripts and use the project's npm workflow. Run npm test, npm run build and the complete Playwright suite in Chromium. Compare default worker behavior and a serial run where results differ. For failures reproduce on baseline under equivalent conditions where possible. Record exact commands, environment, outcomes, missing coverage and limits. Inspect actual browser state in local mode and in a Presenter/Audience pair. Do not equate reported passes with independent evidence.

Derive additional cases beyond submitted tests. At minimum examine the following against the approved rules.

- DOC, HIE and B.1–B.5, B.9, B.12. Probe block context, Setext, exact delimiters, indentation, code literals, multiline and unclosed comments, blank versus comment-only slides, diagnostic privacy, zero-slide startup, inherited rank, gaps, references and all six ranks.
- NAV, MEM, B.10 and N.1–N.4. Exercise document-order movement in both directions, section jumps from descendants, hidden roots, endpoints, aliases, focus, dialogs and Overview isolation. Compare Next preview, toolbar availability and actual destinations. Check that obsolete child memory and configurable splitting are gone.
- VIS, B.6 and N.5. Test explicit and inherited hiding together, active ancestor blackout, escape in each direction and edits while hidden. Include all roots hidden and all slides explicitly hidden, unchanged-index synchronization, Show All and restoration. Verify privacy and visible output across both windows.
- B.11 and integration. Verify both demo files against baseline and the default import. Independently derive logical references and compare rendered destinations, numeric positions, keyboard actions and handoff claims. Exercise the HTTP agenda with actual navigation and preview. Verify existing overflow behavior and usable controls. Avoid imposing later fragment, recovery or final UI requirements.

## Deliverables and stopping point

Write English review artifacts only under ignored review/0.4B/opencode-review/. Produce a self-contained review report, coverage matrix and evidence with a portable ZIP there. Preserve the submitted package separately. Include baseline and reviewed identity, checks performed, skipped checks, risks, actionable findings and a recommendation consistent with the guide. For each finding give a stable FIND-NN ID, severity, impact, requirement, file and line, reproduction, expected and actual outcomes, evidence level and remediation verification. Separate confirmed defects from hypotheses. If no findings remain, explain residual risks.

Add a short, separate assessment of the single-assignment experiment. Consider cohesion across WP1–WP5, missed interactions, review effort, traceability and whether the next iteration warrants a different split. Base it on observations. Keep process recommendations distinct from acceptance.

Return a concise Danish summary, exact report and package paths, findings and recommendation. Stop for Lars and ChatGPT. Do not fix implementation, edit tracked documentation, close the iteration, accept the product, commit, push or publish. Documentation updates are a separate later activity.
