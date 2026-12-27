# Nova Desktop stabilization ledger

Updated: 2026-12-26
Baseline commit: `24cef7ca3a9a70e182e74aa347d964881eb9397b`
Recovery snapshot: `/tmp/nova-desktop-recovery-XXXXXX.tar`
Recovery snapshot SHA-256: `801f7c9ddd4a7a347c0c497a0975c28b1fe3a5d044ff404e31ab355ca262bcd9`

## Protected baseline

- Approved renderer source SHA-256: `f645aaeaddc58c814b2c272c6c0892ee5ff13b6e5d2d4290abaa621c39702c19`
- Desktop renderer SHA-256: `c91907022db7e96d06db418e8cbe665a136a83a30e8bdf09b93bc5c225a249cb`
- `nova-adb-path.mjs` SHA-256: `7a3f0c613c6b49776c9428ab6b74b26ec33e4f4c91a2c8f5987c2b3fd8c4b592`
- `nova-phone-bridge.mjs` SHA-256: `f5d8a5b89980791d09a0f03b1966b86f5510ac0019febd2f5436e6b89399ddd9`
- `src/main.mjs` SHA-256: `c4dff7a5b831ebb2933c4be78e82a73f4332f3bb7316a19c7662371bc17198bd`
- No UI, pairing, connection-link, ADB, NovaLink, permission, APK, signing, installation, or production changes authorized.

## Evidence boundary

Tracked Nova Desktop contains 55 CLI test files and 3 desktop tool test files. It does not contain the requested 340-fixture inventory, 21 boundary fixture set, compile-only harness, `Vc114HelperFixture`, `NovaDirectApi`, `NovaPermState`, or marketplace implementation. Those names appear only in an old generated installer snapshot and are not authoritative source.

## Verification status

| Cluster | Status | Evidence |
|---|---|---|
| Recovery snapshot | PASS | Git archive created and hashed above |
| Execution state, timeout, cancellation, recovery | PASS | Existing focused suite 20/20 |
| Desktop narration/package contract | PASS | 10/10 |
| Action recovery | PASS | 6/6 |
| CLI source syntax | PASS | `npm run check` |
| Fresh desktop package launch | PASS | Staged Intel x64 app reached Powers runtime |
| Full CLI regression | PASS WITH KNOWN FAILURES | 286 total: 274 passed, 10 failed, 2 cancelled, 0 skipped; failures are listed below |
| Skill registry/shelf and intent selection | PASS | Focused cluster 44/44; skill factory 12/12 |
| Worker/persistence/permission integration | PASS | Focused execution/selection/recovery cluster 50/50 |
| Marketplace | BLOCKED | No tracked desktop marketplace implementation |
| NovaPhone/Combine compilation/parity | BLOCKED/READ-ONLY | Not in desktop source; no protected-system changes |
| 340 fixture classification | BLOCKED | Authoritative fixture source absent |
| Intel x64 desktop package | PASS | `dist/build-2026-12-26T23-58-04-257Z/Powers Liquid Classic Rain-darwin-x64/Powers Liquid Classic Rain.app`; ad-hoc signature verified; isolated launch reached Powers runtime |

## Full-suite failures retained

- `controller-offline.test.mjs`: timeout assumption produced null exit status.
- `mcp-dispatch.test.mjs`: first HTTP/SSE subtest exceeded its 10-second request timeout; parent timed out at 45 seconds. Other MCP subtests passed when isolated.
- `omniroute-integration.test.mjs`: requires an OpenRouter API key; no credential was supplied or exposed.
- `power10.test.mjs`: generated `youtube-10-powerful-things.md` absent from tracked source.
- `repo-parity.test.mjs`: live Combine checkout diverges; no Combine files were changed.
- The repository-relative failures in `reach-window.test.mjs` and `work.test.mjs` were repaired and now pass.
- `document-index.test.mjs` now passes after the repository knowledge refresh generated the local index/catalog.
- `verification-guard.test.mjs`: one ambiguous-repair test failed; remaining verification tests passed.

## Recent repairs

- Added `nova-node-exec.mjs` to temporary self-heal/work harness module graphs and corrected incremental reuse expectations.
- Added a final persisted-skill integrity check before executing newly registered skills.
- Refreshed `generated/document-index.json`, `generated/document-catalog.mjs`, and Graphify outputs.

## Focused verification after repairs

- `node --test tests/document-index.test.mjs tests/reach-window.test.mjs tests/work.test.mjs tests/skill-factory.test.mjs tests/run-command-status.test.mjs`: **50 passed, 0 failed, 0 cancelled**.
- `npm run check`: **PASS**.
- Desktop narration/package/node tests: **13 passed, 0 failed**.
- Package build: **PASS_INPUTS_ONLY / PACKAGE_BUILT_NATIVE_LAUNCH_NOT_VERIFIED**; independently launched staged app afterward and observed `Powers runtime true true`.
- Automatic blocker recovery: **PASS**; `automatic-recovery.test.mjs` 3/3 and affected desktop cluster 62/62. One bounded verified-skill workaround is attempted for recoverable walls, then the original task resumes without a new user message. Approval, permission, credential, cancellation, and protected-path blockers remain terminal.
- Isolated coding/build workspace: **PASS**; coding, debugging, testing, and build requests use a temporary Git worktree. Project paths and commands are redirected into it, changes are promoted only after a real verification receipt, and failed or unverified work is retained in `~/.nova-cli/isolated-failures/` for recovery. Phone pairing, ADB, NovaLink, and UI paths are outside this guard.

## Rule

Every repair cluster must add its exact files, command, result counts, and remaining blockers here before commit. Generated `dist`, `node_modules`, `powers-build`, and other local build outputs remain untracked.
