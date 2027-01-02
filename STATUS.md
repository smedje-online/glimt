# Project status

## Current position

- **Completed product baseline:** v0.3.0 — a functional experimental prototype, not a claim of public release.
- **0.4B-DESIGN-R1 — Completed.** The accepted [design](docs/design/v0.4.md) incorporates Lars's decisions NM.1–NM.12 and ARCH-01–ARCH-05. Transitions & Animations follow in v0.5; see the [roadmap](docs/project-foundation.md#8-development-roadmap).
- **v0.4 in progress.** [0.4B — Document Model & Hierarchical Navigation](#04b-acceptance) is implemented and accepted on this branch. v0.3.0 remains the last completed version. No release is authorized.
- **[0.4C — Completed](#04c-acceptance).** Local fragments are accepted against the [design through R2](#04c-design-acceptance).
- **[ANS-PILOT-01 — Completed](#ans-pilot-01-acceptance).** Next: [0.4D — Synchronization & Recovery planning](#next-activities) using Anslag as the development automation pilot.
- **Privacy:** Glimt excludes recognized [fenced notes](docs/markdown.md#private-notes) from public output. Both windows load the source. HTML comments can appear publicly.

## Product Owner Acceptance

On 25 December 2026, Lars accepted the following iterations as Product Owner.

- **DP-01 — Completed.** Acceptance covers adoption of Smedje development practices following independent review (**Approved with observations**) and remediation.
- **0.4A — Completed.** Approval covers the [v0.4 design baseline, iteration plan and acceptance criteria](docs/design/v0.4.md) for Hierarchical Navigation & Fragments. Independent re-review: **Approved**. FIND-01 and FIND-03 were resolved; FIND-02 was accepted as a non-blocking observation. See the [original assignment](assignments/Glimt-0.4A-OpenCode.md) for the scope of this documentation iteration.

- **0.4B-DESIGN — Completed.** ChatGPT's independent review concluded **Approved**, with zero findings. Lars approved the revised design baseline, delivery plan and acceptance criteria on 25 December 2026. See the [revision assignment](assignments/Glimt-0.4B-DESIGN-OpenCode.md).

On 26 December 2026, Lars accepted the following iteration as Product Owner.

- **0.4B-DESIGN-R1 — Completed.** Independent review (ChatGPT): **Approved — 0 findings**. Lars approved the revised design baseline, delivery plan, architecture principles and acceptance criteria. Acceptance covers documentation only.

### 0.4B acceptance

**Completed — 27 December 2026.** OpenCode independently recommended **Approved with observations**. Lars Nysom, Product Owner, accepted R5 of **Document Model & Hierarchical Navigation** with all three observations below as non-blocking. No R6 is requested. Acceptance identifies the uncommitted candidate on `feature/0.4b-document-model-navigation` based on `6754e37772aeefc2dbfec12d95999428d86ba82a`.

| Evidence | Local archive | SHA-256 |
|---|---|---|
| Accepted R5 | `review/0.4B/R5/Glimt-0.4B-R5.zip` | `d08991797293513f4bd75df0f30616e6cfe44f768d790322c99cfb35b9ccd46f` |
| Independent review | `review/0.4B/opencode-review-R5/Glimt-0.4B-independent-review-R5.zip` | `ab7c1839b0ec96fe2417f6b182ec240aca6395e3f53d375ff51030c6f88f994f` |

The independent review verified both R4 product corrections and found no new product regression in scope. The following limitations concern evidence and remain accepted:

- **R5-E1:** The measured data agreed across all 16 workloads. The probe can still accept missing or inconsistent render parser input volumes when render parse calls are zero.
- **R5-E2:** The submitted replay instructions name a missing R3 archive and omit the original `browser.mjs` input. The independent archive's `report.md` and `reproduce.md` document the verified replay using `provenance/start-of-r4-source.tar.gz` from R4 and `browser.mjs` from the independent R4 archive.
- **R5-E3:** The historical R4 description mislabels the overflow. It was horizontal: 4,744 px scroll width, one affected slide and one warning per role. The original evidence is unchanged.

Earlier reviews stand. The initial implementation and R1 through R4 received **Changes requested**. The ARCH investigation found blocking defects in Model C; the owner rejected that approach. R5 uses fenced notes instead of R2's HTML comment masking.

Process feedback: the independent whitespace case and the R4/R5 regression comparisons provide examples for existing shared backlog entries DP-IMP-002 and DP-IMP-004.

### 0.4C-DESIGN acceptance

**Completed — 29 December 2026.** Lars Nysom, Product Owner, accepted 0.4C-DESIGN, including R1 and R2. Acceptance covers documentation only. All observations from the independent ChatGPT design reviews have been addressed.

| Assignment | Independent ChatGPT review |
|---|---|
| [Original](assignments/Glimt-0.4C-DESIGN-OpenCode.md) | Approved with observations |
| [R1](assignments/Glimt-0.4C-DESIGN-R1-OpenCode.md) | Approved with observations |
| [R2](assignments/Glimt-0.4C-DESIGN-R2-OpenCode.md) | Approved — 0 findings |

- Accepted R2 archive: `review/0.4C-DESIGN/R2/Glimt-0.4C-DESIGN-R2.zip`
- SHA-256: `3a15cf04433749a075cd3c83a3da0f80b80fdb6f502122f5ceb9eb4bf051555d`

### 0.4C acceptance

**Completed — 2 January 2027.** Lars Nysom, Product Owner, formally accepted the uncommitted R4 candidate on `feature/0.4c-fragments` over `6b7542714042ea5f4c22151fd754a2271abf5b84`.

- Accepted archive: `review/0.4C/R4/Glimt-0.4C-R4.zip`, SHA-256 `b9749471ab3baf49f22dab6b192bad3a2e721664d17a76c787281bb9eab7aeba`.
- Independent OpenCode reviews: original **Changes requested**; R1 **Changes requested**; R2 **Changes requested**; R3 **Changes requested**; R4 **Approved**. All eight original findings are closed. Final report: `review/0.4C/opencode-review-R4/report.md`. Evidence remains local and Git-ignored.
- The [implementation assignment](assignments/Glimt-0.4C-Junie.md) preserves `review/0.4C/ASSIGNMENT.md` verbatim. Each R1–R4 folder contains `REMEDIATION-REPORT.md`. Original remediation assignments were unavailable and have not been reconstructed.
- The implementer missed the required initial working-tree check. Lars authorized continuing with the existing uncommitted direct `yaml@2.9.1` dependency in `package.json` and `package-lock.json` and untracked `public/pic.png`. R4 includes these inputs; the baseline commit remains unchanged.

**Firefox manual acceptance (Lars).** Confirmed sequential local reveals and reversal, stable layout, Presenter restriction feedback, plain-mode navigation and restoration of next-preview visibility. In plain mode Audience followed navigation, blackout and restoration and reopened at the retained position. Reloading into fragment mode isolated the new presentation from the previous Audience window.

**Accepted limits.** Progress after Overview was confirmed indirectly. Automatic external-screen selection was unavailable in the tested Firefox environment. Audience opened in a separate window on the same screen; physical two-screen placement remains unverified.

**Development Practices feedback (local).** DP-IMP-001: one Extended assignment with two internal checkpoints (definition/resolution, then runtime/rendering) supported integrated delivery using shared fixtures. DP-IMP-008: recurring YAML validation defects prompted an architecture investigation after R3. [Approved Model B](docs/architecture.md#yaml-interpretation) unified scalar semantics and resolved C-R1 in R4. Investigate shared architectural causes earlier when defects recur across revisions.

### Product Owner observations for 0.4E planning

Consider each explicitly during planning. OBS-01 reaffirms approved scope. OBS-02–04 are proposals awaiting decisions.

- **OBS-01:** Keep the approved Presenter cues: dim future fragments and indicate upcoming content.
- **OBS-02:** Prefer consistent sequential numbering in Presenter and Overview, with a subdued hierarchical reference centered below each thumbnail. Keep logical references for YAML.
- **OBS-03:** Disable Show All only when no slides are hidden. Keep it available even when every slide is hidden.
- **OBS-04:** Consider a Home button immediately before Previous in the Presenter toolbar, using Home-key semantics. Keep Home distinct from Restart Presentation.

### ANS-PILOT-01 acceptance

**Completed — 2 January 2027.** Lars Nysom, Product Owner, formally accepted R0, including OpenCode's independent recommendation **Approved with observations** and the evidence limitations below. Junie implemented the [original assignment](assignments/Glimt-ANS-PILOT-01-Junie.md) through [anslag.yaml](anslag.yaml) and [pilot instructions](AGENTS.md#anslag-verification-pilot). The direct npm and Playwright workflow remains available.

- Accepted review: `review-ans-pilot-01--gbfyvuwmazwux7yatgf5e5r7ot` on `feature/ans-pilot-01`, Glimt baseline `82785e3d551a2e4ae1bbafc7f9f2582a609d689b`.
- Pinned Anslag revision: `6cb9057c630916021df7d6e912db3041fd51e9d3`.
- Verification: 927 Vitest tests passed. A second check reused the original execution in 26 ms. A fresh build succeeded and all 89 Chromium tests passed. Reuse was disabled for both build and Chromium.
- OpenCode validated the exact review ID and inspected the candidate, diff, manifests and logs without repeating project tests. The local report `review/ANS-PILOT-01/opencode-review-R0/review.md` records the execution and reuse IDs.

**Accepted evidence limitations (DP-IMP-006).** The retained evidence could not independently establish the clean starting tree, who authorized the configuration, the temporary invalidation probe's status changes or the separate port 4173 preflight. Source inspection supported invalidation, and the Chromium log showed preview startup.

**Pilot feedback identified for transfer to Anslag:** PF-001 — Executable consistency semantics; PF-002 — Historical verification limitations; PF-003 — Independent review without repeated tests; PF-004 — Verification evidence reuse.

## Relevant limitations

- [URL selection](docs/getting-started.md#roles-and-urls) is limited to the bundled demo collection.
- Presenter speaker notes are placeholders, and the development session ID is fixed (`dev-session`).
- The app manages one Audience View window. Browser-specific screen-selection and fullscreen behavior remain variable.
- Reference links resolve within a slide. Cross-slide behavior, compatibility-string fidelity and public token map offsets remain [open follow-ups](docs/architecture.md#representation-limits).

## Planning dependencies

The 0.4A acceptance applies to the original baseline at `e1eb78bdbd98882925414ef77e327b6cddd11260`. The 25 December revised design is preserved at `6754e37772aeefc2dbfec12d95999428d86ba82a`. See the [change record](docs/design/v0.4.md#change-record) and [open questions](docs/design/v0.4.md#open-questions). Introducing Glimt remains the primary demo. No legacy deck preservation or migration is required.

## Known language deviation

The current user interface is in English, while the shared Smedje default for user interfaces is Danish. This existing deviation needs a future product-owner decision. DP-01 does not translate UI text or introduce internationalization.

## Next activities

**0.4D — Synchronization & Recovery planning.** Plan Presenter sessions, audience-safe snapshots and recovery under the [delivery plan](docs/design/v0.4.md#delivery-plan). Keep [C.16 and C.19](docs/design/v0.4.md#synchronization) until fragment synchronization is established.
