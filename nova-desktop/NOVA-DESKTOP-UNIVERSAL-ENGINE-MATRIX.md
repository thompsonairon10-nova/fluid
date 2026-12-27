# Nova Desktop Universal Engine Matrix

Scope: the packaged Nova desktop application and its vendored `Nova-Powers-CLI`
source tree. This matrix does not modify NovaPhone, Combine, pairing, ADB,
NovaLink, Tailscale, or the approved renderer.

The registry is routing metadata. Existing engine implementations remain the
only execution paths, and the desktop still uses one embedded Powers worker.

## Registry and orchestration

- Registry: `Nova-Powers-CLI/nova-engine-registry.mjs`
- Main dispatcher: `Nova-Powers-CLI/nova-powers.mjs`
- Named workflows: `Nova-Powers-CLI/nova-engines.mjs`
- Universal interaction adapter: `Nova-Powers-CLI/nova-interaction.mjs`
- Worker boundary: `src/embedded-powers.mjs`, `src/powers-worker.mjs`,
  `src/embedded-powers-runtime.mjs`
- Selection: `selectEnginePlan(objective)` and `engineRegistryPrompt(objective)`
- Execution guard: `executeAction` in `nova-powers.mjs`, permission/approval
  checks, one-worker queue, signal cancellation, and verified tool receipts.
- Recovery: `nova-auto-recovery.mjs`, `nova-job-state.mjs`, `nova-self-heal.mjs`,
  `nova-recovery.mjs`, and the worker restart boundary.

## Requested capability matrix

| Entry | Actual implementation | Registry adapter / detection | Invocation and verification | Recovery / blockers |
|---|---|---|---|---|
| Learning | `nova-engines.mjs` `learning`; `nova-autolearn.mjs` | `learning`; research/learn/context terms | `engine learning` or `auto_learn`; saved note and memory receipt | Retry/research fallback; network/auth may block |
| Building | `nova-engines.mjs` `building`; `nova-appforge.mjs`; `compile_all` | `sister_building`, `cli_build`; app/build/artifact terms | `engine building` or `compile_all`; build artifact and smoke test | Bounded toolchain retry; no artifact is a failure |
| Debugging | `nova-engines.mjs` `debugging`; `nova-phone-debug.mjs`; `nova-debugger.mjs` | `sister_debugging`, `debugger`; crash/error/diagnose terms | `debug_run`, `diagnose_error`, or `engine debugging`; logs and exit evidence | Recovery rerun; device/auth blockers remain terminal |
| Coding | `nova-engines.mjs` `coding`; `nova-grandmaster.mjs` | `sister_coding`, `codegen`; edit/implementation terms | syntax, surgical edit, and audit gates | Self-heal snapshot and syntax rollback |
| Cloning | `nova-engines.mjs` `cloning`; `nova-browser.mjs`, Git, ADB adapters | `sister_cloning`; clone/copy terms | `engine cloning`; destination/read-back receipt | No overwrite of protected targets; permission failure is blocked |
| Sister Reverse | `nova-engines.mjs` `reverse` | `sister_reverse`; reverse objective terms | `engine reverse` delegates to `nova-reverse.mjs` | Evidence state machine and cancel support |
| Universal Interaction Engine | `nova-interaction.mjs`, phase/generator modules | `universal_interaction`; interaction/UI/web terms | `interaction` selects verified tool, API, CLI, browser, UI, or visual method | 45-second bound, capability healing, no recursive interaction |
| Native UI Harness / Mika | `nova-ui-harness.mjs`, `nova-interaction-phase3.mjs` | `native_ui_harness`; native UI/accessibility terms | semantic UI harness through interaction dispatch | Human/permission gates; no security bypass |
| Reverse Engineering Engine | `nova-reverse.mjs`, `nova-reverse-adapters.mjs`, evidence/resources modules | `reverse_engineering`; binary/APK/firmware terms | `reverse_*` actions with evidence state and backend selection | Unsupported backend is reported; Frida requires approval |
| Grandmaster Engine | `nova-grandmaster.mjs` | `grandmaster`; syntax/audit/surgical terms | `verify_syntax`, `surgical_edit`, `diagnose_error`, `audit_code` | Exact-block repair and rollback policy |
| God's Eye View | `nova-jarvis.mjs`, `nova-jarvis-engine.mjs` | `gods_eye`; JARVIS/intel/weather/news terms | `jarvis` actions and engine health checks | Managed engine health/recover; external service may be unavailable |
| Omega Consciousness Engine | `nova-omega.mjs` | `omega`; ambient/evolution/shared-brain terms | Existing Omega daemon and Level-5 routines; no new daemon | Existing busy guards and bounded loops |
| Adaptive Intelligence / RAG | `nova-rag.mjs`, `nova-rag-cli.mjs`, `nova-capabilities.mjs` | `adaptive_rag`; RAG/knowledge/context terms | RAG/context and capability discovery routes | Missing index/source is reported; no invented knowledge |
| Autonomous CLI Build Engine | `nova-engines.mjs`, `nova-appforge.mjs`, `compile_all` handler | `cli_build`; toolchain/artifact terms | compile, verify, and artifact read-back | Toolchain retry once, then concrete blocker |
| Autonomous Skill Factory | `nova-skill-factory.mjs`, `nova-skill-registry.mjs`, `nova-skill-design.mjs` | `autonomous_skill_factory`; skill/capability-gap terms | discover → reuse/create → validate → execute → persist | Integrity, permission, approval, and rollback gates |
| Proactive ambient daemon | `nova-job-awaken.mjs`, `nova-omega.mjs`, `nova-background-checkpoint.mjs` | `ambient_daemon`; monitor/watch/ambient terms | Existing background/checkpoint paths | One existing daemon path; no competing daemon added |
| Recursive self-evolution | `nova-self-heal.mjs`, `nova-omega.mjs`, `nova-forge.mjs` | `recursive_evolution`; self-repair/evolve terms | approved self-heal/evolve actions only | Snapshot, syntax check, automatic rollback, approval gate |
| Adversarial swarm | `nova-omega.mjs`, `nova-collective.mjs`, agent-pool modules | `adversarial_swarm`; red-team/swarm/review terms | bounded delegate/collective verification | worker-depth and one-primary-controller guards |
| Shared consciousness bus | `nova-shared-state.mjs`, `nova-omega.mjs`, memory/phone adapters | `shared_consciousness`; shared-memory/sync terms | existing shared-state and memory routes | protected connection path; failed sync is surfaced |
| Chromium | `nova-browser.mjs` `ENGINES.chromium` | `chromium`; explicit backend term | browser engine selection; Playwright availability check | fallback only when no explicit backend was requested |
| Firefox | `nova-browser.mjs` `ENGINES.firefox` | `firefox`; explicit backend term | Playwright Firefox backend | installed-browser check and failure receipt |
| WebKit | `nova-browser.mjs` `ENGINES.webkit` | `webkit`; explicit backend term | Playwright WebKit backend | installed-browser check and failure receipt |
| Chrome | `nova-browser.mjs` `ENGINES.chrome` | `chrome`; explicit backend term | installed Chrome channel/path | no simultaneous browser launch; selected backend only |
| Edge | `nova-browser.mjs` `ENGINES.edge` | `edge`; explicit backend term | installed Edge channel/path | automatic fallback only when backend was not explicit |
| Brave | `nova-browser.mjs` `ENGINES.brave` | `brave`; explicit backend term | installed Brave channel/path | unavailable backend is reported |
| System Firefox | `nova-browser.mjs` `ENGINES.system-firefox` | `system_firefox`; explicit term | installed stock Firefox path | reports Playwright stock-Firefox limitation |
| Argos Atlas Live Intelligence Map | Public Argos Atlas map through existing browser/web tools; no private API or duplicate worker | `argos_atlas`; cameras, webcams, flights, ships, geofences, frontlines, events, and infrastructure terms | `open_browser`/`browser` with `search_web` or `web_fetch`; verify the public map/page and source attribution | public site/network availability may block; no camera control or access bypass |

## Overlap decision

Sister Reverse and Reverse Engineering are related but distinct. Sister Reverse
is the high-level workflow exposed by `SisterEngines.run`; Reverse Engineering
is the lower-level backend/evidence adapter exposed by `reverse_*` actions. The
registry keeps both routes so automatic selection can choose the workflow or
the evidence operation without creating a second worker.

## Verification status

- Registry test: passed; 44 registered adapters, including all requested named
  entries and browser backends.
- Syntax checks: passed for the registry and desktop dispatcher.
- Existing package and worker tests: passed in the current desktop build.
- Packaged Intel x64 app: rebuilt with the registry update; UI and protected
  connection paths were not changed.
- Full natural-language execution of every matrix row is not claimed here;
  browser availability, external services, device state, and paid/authenticated
  providers remain environment-dependent. Those rows must produce a real tool
  receipt before being reported as completed.
