# Nova Desktop compatibility inventory

Audit scope: tracked `nova-desktop/` and vendored `Nova-Powers-CLI` only.
Protected UI, pairing, connection-link, ADB, NovaLink, permissions, JARVIS,
REA, Tool Forge, voices, model selection, and group chat were read-only.

## Inventory evidence

- Current source commit audited: `6d966950902f3d21bae543a8a50870aa44a4e5ac`
- Desktop CLI test files: 55
- Desktop tool/package test files: 3
- Full run command: `node --test tests/*.test.mjs`
- Full run result: 286 total, 274 passed, 10 failed, 2 cancelled, 0 skipped.
- Focused post-repair run: 50 passed, 0 failed, 0 cancelled.

## Source-backed classification

| Area | Classification | Evidence |
|---|---|---|
| Structured command execution | Active | `nova-tools.mjs`; timeout, cancellation, execution IDs, logs and recovery tests pass |
| NovaSkill registry/core | Active | `nova-skill-registry.mjs`; discovery, intent scoring, integrity, versioning and activation |
| NovaSkill shelf | Active | `cli/nova-skill-shelf.mjs`; persistent shelf operations and memory handoff |
| Skill factory | Active | `nova-skill-factory.mjs`; creation, reuse, validation, permission checks, rollback and execution |
| Intent-aware selection | Active | `discoverCapabilities()` and `scoreIntent()`; focused selection/model tests pass |
| One Electron worker boundary | Active | `powers-worker.mjs`, `embedded-powers-runtime.mjs`, `embedded-powers.mjs` |
| Marketplace lifecycle | Missing from tracked Desktop source | No discovery/install/remove marketplace module or caller exists |
| Chief of Staff named implementation | Missing by name; desktop equivalents active | Runtime model/provider selection plus skill discovery/factory and authorized Powers routing |
| NovaDirectApi / Vc114HelperFixture | Missing from tracked Desktop source | No class, fixture, or caller found by source/history audit |
| OP_SET, OP_STATE, SETTING_PUT, SETTING_GET, PKG_STATE, HOUSE_STATE, DEVICEIDLE_ADD | Missing from tracked Desktop source | No definitions or callers found; no replacement can be claimed without phone source |
| 340-fixture inventory / 21 boundary fixtures | Missing from tracked Desktop source | Only stale generated installer copies mention them; not authoritative |
| Combine application parity | External read-only divergence | Live parity test reports divergent files in sibling Combine checkout |

## Full-suite failures grouped by root cause

1. `reach-window.test.mjs` and `work.test.mjs` had repository-relative temporary
   module omissions. Fixed by copying `nova-node-exec.mjs`; focused tests now pass.
2. `document-index.test.mjs` lacked fresh generated index/catalog. Repository
   knowledge refresh generated and committed the source-relative index/catalog;
   focused test now passes.
3. `mcp-dispatch.test.mjs` has a real HTTP/SSE timeout in its first subtest;
   other MCP subtests pass in isolation. This remains an execution defect to
   investigate separately, not silently skipped.
4. `controller-offline.test.mjs` has a timeout assumption yielding a null exit
   status.
5. `verification-guard.test.mjs` has one ambiguous-repair failure; other guard
   tests pass.
6. `power10.test.mjs` requires an absent generated document.
7. `omniroute-integration.test.mjs` requires an OpenRouter credential; no
   credential was supplied or exposed.
8. `repo-parity.test.mjs` compares against an independently diverged Combine
   checkout; no Combine files were modified.

## Compatibility decision

The missing phone constants and fixtures are **unclassified externally** rather
than “retired”: the Desktop repository has no authoritative definitions,
callers, replacement map, or phone history for them. Treating them as retired
would risk removing legitimate phone-control capabilities. Resolution requires
the authoritative phone source, which is outside this desktop-only change and
protected by the no-APK/no-pairing/no-ADB-change boundary.

## Coverage gaps

- No tracked Desktop marketplace implementation exists to test.
- No dedicated shelf lifecycle test covers publish/pull/restore/remove end to
  end; existing skill factory and registry tests cover persistence, activation,
  intent matching, permissions, failure recovery and rollback.
- No packaged-app test currently proves worker crash/reconnect/resume across a
  real Electron process boundary; isolated worker recovery is covered.
- Selection latency and memory/prompt-size limits are covered by runtime policy,
  context, and performance tests, but not by a named marketplace suite.
