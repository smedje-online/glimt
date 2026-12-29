# Project status

## Current position

- **Completed product baseline:** v0.3.0 — a functional experimental prototype, not a claim of public release.
- **0.4B-DESIGN-R1 — Completed.** The accepted [design](docs/design/v0.4.md) incorporates Lars's decisions NM.1–NM.12 and ARCH-01–ARCH-05. Transitions & Animations follow in v0.5; see the [roadmap](docs/project-foundation.md#8-development-roadmap).
- **v0.4 in progress.** [0.4B — Document Model & Hierarchical Navigation](#04b-acceptance) is implemented and accepted on this branch. v0.3.0 remains the last completed version. No release is authorized.
- **[0.4C-DESIGN — Completed](#04c-design-acceptance).** The accepted [design, delivery plan and acceptance criteria](docs/design/v0.4.md) are the authoritative baseline for Junie's 0.4C implementation. Local fragments remain planned.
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

## Relevant limitations

- The app loads a hardcoded Markdown import; general file loading is not implemented.
- Presenter speaker notes are placeholders, and the development session ID is fixed (`dev-session`).
- The app manages one Audience View window. Browser-specific screen-selection and fullscreen behavior remain variable.
- Reference links resolve within a slide. Cross-slide behavior, compatibility-string fidelity and public token map offsets remain [open follow-ups](docs/architecture.md#representation-limits).

## Planning dependencies

The 0.4A acceptance applies to the original baseline at `e1eb78bdbd98882925414ef77e327b6cddd11260`. The 25 December revised design is preserved at `6754e37772aeefc2dbfec12d95999428d86ba82a`. See the [change record](docs/design/v0.4.md#change-record) and [open questions](docs/design/v0.4.md#open-questions). Introducing Glimt remains the primary demo. No legacy deck preservation or migration is required.

## Known language deviation

The current user interface is in English, while the shared Smedje default for user interfaces is Danish. This existing deviation needs a future product-owner decision. DP-01 does not translate UI text or introduce internationalization.

## Next activities

**0.4C implementation:** one [Extended Junie assignment](docs/design/v0.4.md#fragment-implementation-plan) with two internal checkpoints and [shared acceptance cases](docs/design/v0.4.md#fragment-acceptance-cases). In C, only zero-step plans participate in Audience synchronization. A previous Audience window may retain old content. D removes the [temporary restriction](docs/design/v0.4.md#synchronization) with fragment synchronization.
