# Nova Desktop stabilization plan

## Scope and protected boundaries

Work only in `nova-desktop/` and its vendored `Nova-Powers-CLI`. Preserve the approved renderer, UI layout/particles, connection-link pairing, ADB/NovaLink behavior, permissions, voices, model selection, group chat, and one-worker policy. Do not build, sign, install, or restart an APK or production process. Treat Combine/NovaPhone checks as read-only evidence unless the user separately authorizes changes.

## Execution order

1. Create a timestamped recovery snapshot and a persistent desktop progress ledger. Record the current commit, renderer hashes, protected-file hashes, baseline test commands, and every pass/fail/blocked result.
2. Inventory the actual desktop test/fixture surface. Preserve the existing boundary tests as a permanent tracked fixture, then generate a compatibility inventory from the repository rather than assuming the 340-fixture count.
3. Run fresh desktop source compilation and the affected regression suites. Classify failures by subsystem and shared API root cause; do not silently exclude failures. Keep parity checks read-only and report external-repository differences separately.
4. Verify NovaSkillCore/Shelf, marketplace discovery/install/activation/removal, persistence, automatic and explicit selection, intent filtering/fallback, permission enforcement, prompt consumption, authorized Powers delegation, worker serialization, cancellation, recovery, method switching, latency, memory, and prompt-size limits in isolated tests. Clearly label simulated versus device-backed evidence.
5. Repair only confirmed desktop defects in disjoint clusters. Before each cluster: snapshot, inspect exact source, patch minimally, compile, run affected tests, update the ledger, and revert the cluster if its verification regresses.
6. Re-run the complete desktop regression suite and source checks, refresh repository knowledge/Graphify only where desktop-local tooling exists, inspect the exact diff, verify renderer/protected-file hashes, build the desktop package if needed, and launch it in isolated user data without replacing the installed app.
7. Commit only verified desktop source/tests/ledger changes, push `main`, and independently read back the remote hash.

## Verification gates

- UI and approved renderer hashes unchanged.
- No pairing, ADB, NovaLink, permission, credential, APK, signing, installation, or production changes.
- Every fixture/test has a status: pass, fail with root cause, skipped with reason, or blocked with exact evidence.
- Final report includes changed files, test counts, simulated/device distinction, unresolved failures, commit hash, remote hash, and packaged artifact path.
