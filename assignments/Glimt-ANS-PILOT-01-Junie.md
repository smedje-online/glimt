# Glimt ANS-PILOT-01 — Anslag integration

Lightweight implementation assignment for Junie • 2 January 2027

Prepare Glimt for the 0.4D pilot on the accepted 0.4C baseline. Lars is Product Owner and controls trust and acceptance. ChatGPT supports planning and architecture. OpenCode independently reviews the candidate and handles closure documentation. Anslag supplies automation and evidence.

## Phase 1 — Prepare and stop

1. Read Glimt AGENTS.md, the linked Smedje Development Guide and relevant package, Vitest and Playwright settings. Follow the ANS-06 verification, evidence and CLI guides in smedje-online/anslag. Communicate with Lars in Danish. Write repository content in English.
2. In /home/lars/Projekter/Repos/smedje/glimt run anslag status --verbose before editing. Require a clean tree at 82785e3d551a2e4ae1bbafc7f9f2582a609d689b. Check that PATH resolves to /home/lars/.local/bin/anslag, built from 6cb9057c630916021df7d6e912db3041fd51e9d3 with SHA-256 657f03092bc60a61deee21f7254d2069bb705a51c53b53c34ec9eed2c3a5ee13. Stop on mismatch. Never install or update Anslag.
3. From that clean main create feature/ans-pilot-01 with git switch -c feature/ans-pilot-01, or use that branch if already checked out at the clean baseline. Do not overwrite an existing branch or work on main. Preserve this exact assignment at review/ANS-PILOT-01/ASSIGNMENT.md. Do not reconstruct or overwrite a differing original.
4. Limit tracked changes to root anslag.yaml and a short Glimt-specific section in AGENTS.md. Keep /review/ ignored and reserve review/anslag/ for Anslag. No changes to product code, dependencies, tests, CI, Anslag, shared practices or 0.4D. No staging, commits, pushes, merges or releases.

Use this version 1 configuration. Check the commands against the local installation without executing project checks before the checkpoint.

```yaml
version: 1
inputs:
  environment: [CI, NODE_ENV, NODE_OPTIONS]
verification:
  - id: test
    command: npm
    args: ["test"]
    timeout: 300
    reuse: true
  - id: build
    command: npm
    args: ["run", "build"]
    timeout: 180
    reuse: false
  - id: chromium
    command: npx
    args: ["--no-install", "playwright", "test", "--project=chromium"]
    timeout: 600
    reuse: false
```

Document the preflight, Lars-only trust, verification order, reuse limits, local handoff and independent review. Preserve direct npm and Playwright commands as fallback. Record Node and npm versions locally. Anslag does not fingerprint all interpreters or installed dependencies. Force a fresh test after environment or dependency changes or if uncertain. Never rely on earlier build evidence to supply dist. Require a successful fresh build and a free preview port 4173 before Chromium. Do not stop another user's server.

### Mandatory checkpoint — wait for Lars

Run anslag status --verbose. Show Lars the branch, baseline, complete YAML, concise AGENTS.md diff, resolved commands and configuration status. Explain that trust authorises the configured commands including project scripts. Ask Lars to inspect the files and personally run `anslag trust` from the Glimt root. Stop here until Lars explicitly confirms completion. Never run trust, use --trust-once or change trust records yourself. Any subsequent configuration change requires renewed approval.

## Phase 2 — Verify and hand off

After confirmation, recheck status, authorisation, scope and tool identity. Resolve unexpected changes with Lars. Finish tracked edits before collecting final evidence.

1. Run the following in order, proceeding only on success. Check port availability immediately before Chromium. Use separate checks to prevent a failed build from feeding stale output to Playwright.
   ```sh
   anslag verify --only test --force
   anslag verify --only test --verbose
   anslag verify --only build
   anslag verify --only chromium
   ```
2. Confirm one actual Vitest pass and one reuse referencing the original run ID. Confirm build and Chromium actually executed and reuse is disabled in the configuration. Inspect existing manifests and logs for results. Do not repeat the suites to populate a report.
3. Demonstrate invalidation with a unique, temporary, non-ignored untracked file in the repository root. Confirm it appears in anslag status --verbose and the previous test evidence becomes stale. Remove only your own probe even on failure. Confirm applicability returns after removal. If status cannot demonstrate invalidation, report the gap. Do not alter source or rerun the full suite to simulate it.
4. Check scope, git diff --check, the untracked configuration and ignored review paths. Confirm the original direct commands remain usable by inspecting the unchanged scripts and actual invocations. Label this as inspection, not a second execution.
5. Prepare one local R0 using existing evidence. Check for an existing series before publication and never publish a duplicate automatically.
   ```sh
   anslag review --base 82785e3d551a2e4ae1bbafc7f9f2582a609d689b --id ANS-PILOT-01 --assignment review/ANS-PILOT-01/ASSIGNMENT.md
   ```
   Omit --verify. Ordinary review preparation references current actual executions. Include the separate reuse run ID in the handoff. Preserve original assignments for later archival. No routine ZIP, source snapshot, duplicate diff or separate evaluation report.

## Acceptance and handoff

| ID | Observable requirement |
|---|---|
| AC-01 | Correct repository, clean starting revision and pinned executable confirmed. |
| AC-02 | Configuration recognised and personally authorised by Lars. |
| AC-03 | Vitest, build and Chromium pass with recorded evidence. |
| AC-04 | Unchanged Vitest check reuses the recorded execution. |
| AC-05 | Changed candidate invalidates previous Vitest evidence. |
| AC-06 | Build and Chromium execute with reuse disabled. |
| AC-07 | Named review pins the baseline and references the original assignment. |
| AC-08 | OpenCode independently validates the exact ID without repeating project checks. |
| AC-09 | Review outputs remain Git-ignored. |
| AC-10 | The existing workflow remains usable without Anslag. |
| AC-11 | No product or dependency changes. |

Return a concise Danish handoff to Lars for OpenCode. Include exact review ID, baseline, artifact path, changed files, commands and outcomes, run IDs, durations where available, exceptions and any missing evidence. Leave AC-08 pending for OpenCode. Ask OpenCode to run `anslag review --validate <exact-id>`, independently inspect the diff and assess evidence applicability, completeness and outcomes against the criteria. Validation alone does not establish passing checks. Target additional tests to identified risks. Keep the candidate unchanged for review. Lars alone accepts the iteration.
