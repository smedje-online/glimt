# Glimt v0.3D.2A – Multi-Screen & Fullscreen Proof of Concept

## Status

**Proof of concept prepared — manual browser verification pending.** The test harness is ready, but findings below are based on API documentation and hypotheses until verified on the three target browsers with two physical displays.

## How to Run the PoC

The PoC is a standalone HTML page served by Vite's dev server:

```bash
npm run dev
# Then open: http://localhost:5173/docs/poc/multi-screen-poc.html
```

The page is self-contained — no TypeScript compilation or build step is needed. It works directly through Vite's dev server which serves static files from the project root.

**Important:** The Window Management API requires a **secure context** (HTTPS or localhost). Vite's dev server on `localhost` satisfies this requirement.

## How to Export Test Results

The PoC automatically collects environment information and all test log entries in memory.

1. **Run your tests** by interacting with the PoC page — click buttons, open popups, test fullscreen, etc.
2. **Download the report** at any time by clicking the **Download Test Report (JSON)** button at the top of the page. The file is named with the browser identifier and timestamp, e.g. `glimt-multi-screen-test-firefox-2026-11-22T13-44-00Z.json`.
3. The report includes:
   - **Browser identifier** (user agent, platform, language).
   - **Test timestamp** and secure context status.
   - **API capabilities** detected at page load.
   - **Fullscreen permissions** — whether `fullscreen` and `automatic-fullscreen` are queryable via the Permissions API.
   - **Window screen properties** (dimensions, available area).
   - **Screen enumeration results** if permission was granted — all raw `ScreenDetailed` properties per display: `left`, `top`, `width`, `height`, `availLeft`, `availTop`, `availWidth`, `availHeight`, `isPrimary`, `isInternal`, `label`, `pixelRatio`, `orientation`.
   - **Coordinate validation** — flags zero or suspicious values for non-primary screens.
   - **Permission results** — whether screen permission was granted or denied.
   - **Structured experiment results** — fullscreen experiments with `expectedFailure` markers, error names/messages, and `document.fullscreenElement` state.
   - **All test log entries** with timestamps, section labels, severity levels, and messages.
   - **A summary** with entry counts by severity, by test section, expected failures, and unexpected failures.
4. **Clear the log** at any time with the **Clear Log** button — this resets the log but re-detects the environment so the report remains useful.
5. Reports can be downloaded after unsuccessful tests — no successful test is required.

The report contains only test-related data — no browsing history, presentation content, or unrelated browser data.

---

## 1. Browser Capability Findings

### A. Window Management API (`window.getScreenDetails()`)

| Capability | Chromium 100+ | Firefox | Safari |
|---|---|---|---|
| `window.getScreenDetails()` | ✅ Supported | ❌ Not supported | ❌ Not supported |
| `window.screen.isExtended` | ✅ Supported | ❌ Not supported | ❌ Not supported |
| `ScreenDetails.screens` array | ✅ Supported | ❌ N/A | ❌ N/A |
| `screenschange` event | ✅ Supported | ❌ N/A | ❌ N/A |
| `ScreenDetailed` interface | ✅ Supported | ❌ N/A | ❌ N/A |

**Key findings:**

- **Chromium-based browsers** (Chrome, Edge, Opera, and likely Brave and Vivaldi) support the full API since Chrome 100 (2022). *[Documented API behavior.]*
- **Firefox has no implementation** and no public timeline for adoption. Mozilla's standards position is open but unresolved. *[Documented API behavior.]*
- **Safari has no implementation.** *[Documented API behavior.]*
- The API requires a **secure context** (HTTPS or localhost).
- `window.getScreenDetails()` **prompts the user for permission** (`window-management` permission). This is an async permission dialog. *[Documented API behavior.]*
- `window.screen.isExtended` is a **no-permission hint** — it returns `true` if multiple screens are detected, without prompting the user. *[Documented API behavior.]*

### B. `window.open()` Positioning

| Capability | All browsers |
|---|---|
| `left`, `top` features | ⚠️ Best-effort only |
| `width`, `height` features | ✅ Generally respected |
| `popup=yes` | ✅ Opens popup (may be overridden to tab) |

**Key findings:**

- `window.open()` with `left`/`top` coordinates is **best-effort**. Browsers may ignore positioning entirely and open the window on the primary display or the current display. *[Documented API behavior.]*
- **Chromium with Window Management API permission** tends to honor `left`/`top` coordinates that fall within an enumerated `ScreenDetailed`'s `availLeft`/`availTop`. *[Expected browser behavior — requires physical display verification.]*
- **Without the API** (Firefox, Safari, or denied permission), browsers place popups at their discretion. *[Expected browser behavior.]*
- Browser popup blockers and user preferences (e.g., "always open popups as tabs") can override all positioning. *[Expected browser behavior.]*
- **You cannot programmatically verify** that a popup landed on the intended screen — `screenX`/`screenY` report the actual position, but the browser may have already moved it. *[Documented API behavior.]*

### C. Fullscreen API

| Capability | Chromium 100+ | Firefox | Safari |
|---|---|---|---|
| `requestFullscreen()` | ✅ Supported | ✅ Supported (64+) | ✅ Supported (prefix) |
| `requestFullscreen({ screen })` | ✅ Supported | ❌ Ignored | ❌ Ignored |
| Fullscreen from opener on popup | ⚠️ May fail (activation) | ⚠️ May fail (activation) | ⚠️ May fail (activation) |
| Local fullscreen in popup | ✅ With user gesture | ✅ With user gesture | ✅ With user gesture |

**Key findings:**

- The `screen` option in `FullscreenOptions` is **Chromium-only**. Firefox and Safari silently ignore it. *[Expected browser behavior — Firefox and Safari should silently ignore unknown options per spec.]*
- `requestFullscreen()` **requires transient user activation**. Calling it from a `setTimeout` or after an `await` may fail. *[Documented API behavior.]*
- **User activation from the opener window does not transfer** to a newly opened popup for fullscreen purposes. The popup needs its own user gesture. *[Expected browser behavior — requires verification.]*
- **`getScreenDetails()` permission prompt may consume user activation.** After `await window.getScreenDetails()`, subsequent `window.open()` or `requestFullscreen()` calls may be blocked because the activation token expired during the permission dialog. *[Hypothesis — requires physical browser verification.]*
- **Local user gesture in the popup** (clicking a button inside the popup) reliably triggers fullscreen across all browsers. *[Expected browser behavior — standard Fullscreen API requirement.]*

### D. User Activation Behavior

**Hypothesis — requires physical browser verification via Section E of the PoC test harness.**

The expected sequence if the hypothesis holds:

1. User clicks button → `navigator.userActivation.isActive = true`
2. `await window.getScreenDetails()` shows permission dialog → user grants permission
3. After `await` resolves → `navigator.userActivation.isActive = false` (activation expired)
4. `window.open()` called after step 3 → **may be blocked** by popup blocker
5. `requestFullscreen()` called after step 3 → **will be rejected**

**If confirmed:** The permission request for `getScreenDetails()` **consumes the user activation token**. Any `window.open()` or `requestFullscreen()` that depends on that activation must happen **before** the `await`, or the user must perform a new gesture.

**If not confirmed:** The activation may survive the permission dialog in some browsers, allowing a simpler single-click workflow.

### E. Fallback Behavior

When Window Management API is unavailable:

- `window.open()` with no positioning opens a popup on the browser's default display.
- The user must **manually drag** the popup to the secondary display.
- The user must **manually press F11** (or use browser menu) for fullscreen.
- This fallback path works identically across all three target browsers.

---

## 2. Manual Test Checklist

Test with **two physical displays** connected. Do not use virtual displays or Playwright.

### Test Matrix

| Test | Firefox Linux Mint | Brave Linux Mint | Vivaldi Linux Mint |
|---|---|---|---|
| **A1. API detection** | | | |
| `getScreenDetails in window` | ⬜ Pending | ⬜ Pending | ⬜ Pending |
| `window.screen.isExtended` | ⬜ Pending | ⬜ Pending | ⬜ Pending |
| **A2. Permission** | N/A | ⬜ Pending | ⬜ Pending |
| **A3. Screen enumeration** | N/A | ⬜ Pending | ⬜ Pending |
| **A3a. Raw ScreenDetailed properties** | N/A | ⬜ Pending | ⬜ Pending |
| **A3b. Coordinate validation** | N/A | ⬜ Pending | ⬜ Pending |
| **A3c. Primary screen marked** | N/A | ⬜ Pending | ⬜ Pending |
| **B1. Popup on primary screen** | ⬜ Pending | ⬜ Pending | ⬜ Pending |
| **B2. Popup on secondary screen** | N/A (fallback) | ⬜ Pending | ⬜ Pending |
| **B3. Position verification** | N/A | ⬜ Pending | ⬜ Pending |
| **B3a. Raw placement data in report** | N/A | ⬜ Pending | ⬜ Pending |
| **C0. Fullscreen permissions** | ⬜ Pending | ⬜ Pending | ⬜ Pending |
| **C1. Direct fullscreen from opener** | N/A | ⬜ Pending | ⬜ Pending |
| **C1a. Fullscreen state verification** | N/A | ⬜ Pending | ⬜ Pending |
| **C2. Local fullscreen in popup** | ⬜ Pending | ⬜ Pending | ⬜ Pending |
| **C2a. Fullscreen state in report** | ⬜ Pending | ⬜ Pending | ⬜ Pending |
| **D. Fallback popup** | ⬜ Pending | ⬜ Pending | ⬜ Pending |
| **E. User activation after permission** | N/A | ⬜ Pending | ⬜ Pending |
| **Browser chrome in popup** | ⬜ Pending | ⬜ Pending | ⬜ Pending |
| **Fullscreen exit behavior** | ⬜ Pending | ⬜ Pending | ⬜ Pending |

### Instructions for Each Test

1. **Open the PoC page** in the target browser via `http://localhost:5173/docs/poc/multi-screen-poc.html`.
2. **Section A:** Click "Detect API Support", then "Request Screen Permission" (if available). Record all raw `ScreenDetailed` properties shown for each screen.
3. **Section A — Coordinate validation:** For non-primary screens, check whether the PoC flags zero coordinates or dimensions. Note the warning messages.
4. **Section B:** For each enumerated screen, click "Open Popup on Screen N". Verify visually which display the popup appears on. Check the popup's reported `screenX`/`screenY` and outer dimensions.
5. **Section C0:** Click "Check Fullscreen Permissions". Record whether `fullscreen` and `automatic-fullscreen` permissions are queryable and their state.
6. **Section C1:** Click "Open & Fullscreen on Screen N". Observe whether fullscreen is entered and on which display. Check the log for `document.fullscreenElement` state.
7. **Section C2:** Click "Open Popup with Local Fullscreen Button". In the popup, click the fullscreen button. Observe result and check the opener window's log for confirmation.
8. **Section D:** Click "Open Normal Popup". Manually drag to secondary display and press F11.
9. **Section E:** Click "Test User Activation Chain". Read the log output carefully.
10. **Download the report** after completing all tests and inspect the JSON for correctness.

### What to Record

For each browser, note:
- **Screen properties:** All raw `ScreenDetailed` values (`left`, `top`, `width`, `height`, `availLeft`, `availTop`, `availWidth`, `availHeight`, `isPrimary`, `isInternal`, `label`). For Brave specifically, whether Screen 2 reports zero coordinates and whether the PoC flags this.
- **Popup placement:** Whether the popup actually appeared on the requested screen (visual confirmation). Whether `screenX`/`screenY` matched the requested coordinates. Whether the JSON report contains correct `requestedPlacement` and `actualPlacement` data.
- **Fullscreen permissions:** Whether `fullscreen` and `automatic-fullscreen` are queryable via the Permissions API. What state they report.
- **Automatic fullscreen:** Whether `requestFullscreen({ screen })` from the opener succeeds or fails. Record the exact error name and message. Whether `document.fullscreenElement` confirms the state.
- **Local fullscreen:** Whether clicking the button inside the popup enters fullscreen. Whether the opener window detects the state change. Whether the JSON report captures the outcome.
- **User activation:** Whether the permission dialog consumed user activation.
- **Expected vs. unexpected failures:** Whether the JSON report correctly marks expected failures (e.g., fullscreen after expired activation) vs. unexpected errors.
- **Browser chrome:** Any unexpected browser chrome, window decorations, or error messages.
- **Display mode:** Whether mirrored display mode (vs. extended) changes behavior.

---

## 3. Architectural Risks

### Risk 1: Firefox Cannot Enumerate Screens

**Impact:** Glimt users on Firefox (Linux Mint) cannot get automatic multi-screen placement.

**Mitigation:** The fallback path (manual drag + F11) is the only option for Firefox. This is a known limitation that should be communicated to users.

### Risk 2: User Activation Consumption

**Impact:** If `getScreenDetails()` is called before `window.open()`, the popup may be blocked.

**Mitigation:** In production, the workflow must be:
1. User clicks "Start Presentation" → this is the user gesture.
2. Call `getScreenDetails()` **inside the same click handler** but `await` it.
3. After the await, the activation is likely expired. The production code must either:
   - Call `window.open()` **before** the `await` (opens on default screen, then try to move it).
   - Accept that the popup opens on the primary screen and let the user move it.
   - Use a two-step flow: first click for permission, second click for opening.

**Recommended approach:** Two-step flow. First button grants permission and shows screen selector. Second button (on the selected screen) opens the popup. This second click provides fresh user activation.

### Risk 3: Browser Ignores `left`/`top` Coordinates

**Impact:** Even with correct coordinates, the browser may place the popup on the wrong screen.

**Mitigation:** This is a browser behavior we cannot control. The best we can do is:
- Use `ScreenDetailed.availLeft`/`availTop` as coordinates.
- Accept that some browsers will override placement.
- Provide clear fallback instructions.

### Risk 4: `requestFullscreen({ screen })` is Chromium-Only

**Impact:** Even in Chromium browsers, targeting fullscreen on a specific screen may not work if the popup is on a different screen than the one specified.

**Mitigation:** Use **local fullscreen** (C2 pattern) — open the popup on the target screen, then let the user click a button inside the popup to enter fullscreen. This is the most reliable cross-browser approach.

### Risk 5: Brave and Vivaldi May Diverge from Chrome

**Impact:** Brave and Vivaldi are Chromium-based but may have different default settings for popups, permissions, or window management.

**Mitigation:** Manual testing on each browser is essential. Do not assume Chrome behavior applies.

---

## 4. Recommendations for v0.3D.2B (Production Implementation)

### Recommended Workflow

Based on the PoC analysis, the **recommended production workflow** uses a two-phase approach to avoid user activation consumption:

### Phase 1 — Initial setup interaction (permission + screen discovery)

1. **Presenter clicks "Presenter View"** (or similar entry point).
2. **Synchronously check** `window.screen.isExtended` (no permission needed) to determine if multi-screen is possible.
3. **If extended and `getScreenDetails` is available:** Call `await window.getScreenDetails()` to request the `window-management` permission.
4. **Store the resulting screen information** in a module-level variable for the current session.
5. **Display a screen selector** (e.g., dropdown or list) showing the enumerated displays.
6. At this point, user activation may have expired — **do not call `window.open()` here**.

### Phase 2 — Explicit click opens the popup

7. **Presenter selects a target screen** from the selector.
8. **Presenter clicks "Open Audience View"** (or the selected screen item itself).
9. **This click provides fresh user activation.** Call `window.open()` **synchronously** inside the click handler, without any preceding `await`.
10. Use the stored screen coordinates from Phase 1 for `left`/`top` positioning.
11. **The popup loads** with a small "Enter Fullscreen" button for the user to click locally.
12. **BroadcastChannel synchronization** (existing `PresenterSync`/`AudienceSync`) handles slide state.

### Handling stale screen information

- If the presenter dismisses the screen selector and later re-opens it, **re-call `getScreenDetails()`** to refresh screen data. Screens may have been disconnected or reconfigured.
- Listen for the `screenschange` event on the `ScreenDetails` object to detect display changes during the session. When fired, re-enumerate screens and notify the presenter that screen configuration has changed.
- If `getScreenDetails()` throws (e.g., permission revoked), fall back to the Firefox/manual path.
- If a popup opened on a screen that was subsequently disconnected, the browser handles window migration — no special handling is required.

### Firefox and unsupported browsers

- **For Firefox** (and any browser without `getScreenDetails`): Skip screen selection entirely. Open a normal popup and show brief instructions for manual placement and fullscreen.

### What NOT to Implement

- **Do not** try to forward user activation through `postMessage` or `BroadcastChannel` — this is unreliable and explicitly called out in the issue.
- **Do not** call `requestFullscreen()` from the opener window on the popup's document — activation doesn't transfer.
- **Do not** assume `window.open()` with coordinates will always place the window correctly.
- **Do not** depend on `requestFullscreen({ screen })` working in Firefox.

### Code Organization

- Keep the screen detection and window opening logic in a new development-only module (e.g., `src/poc/screen-experiment.ts`) that is **not imported by production code**.
- The production `AudienceWindowOpener` should remain unchanged until v0.3D.2B explicitly designs the new behavior.
- The PoC HTML page serves as both test harness and living documentation.

---

## 5. Files Created

| File | Purpose |
|---|---|
| `docs/poc/multi-screen-poc.html` | Standalone test harness — no build needed |
| `docs/poc/README.md` | This document |

No production code was modified. No tests were changed. No commits were made.
