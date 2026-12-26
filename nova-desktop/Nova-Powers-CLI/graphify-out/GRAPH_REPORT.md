# Graph Report - Nova-Powers-CLI  (2026-12-26)

## Corpus Check
- 575 files · ~1,695,588 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 5, .cmd 2, .bak-before-harden-20261216 1)

## Summary
- 3547 nodes · 8869 edges · 174 communities (119 shown, 55 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 117 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `24cef7ca`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- nova-stream-server.mjs
- nova-powers.mjs
- nova-rag.mjs
- Nova.ps1
- nova-mind.mjs
- powers tool: read_file
- Limit-Text
- desktop-preferences-checkpoint.test.mjs
- nova-terminal-clip.mjs
- Invoke-NovaCommandRow
- CollectiveLedger
- nova-shoulder.mjs
- handleInput
- Write-WorkshopJournal
- nova-skill-shelf.mjs
- nova-recovery.mjs
- nova-skill-factory.mjs
- runSisterRequestInner
- fancy-server.mjs
- Invoke-FallbackTurn
- nova-sister-worker.mjs
- package.json
- executeActionInner
- nova-phone-workshop.mjs
- nova-agent-tasks.mjs
- Run-LinkWatcher
- nova-antigravity-mcp.mjs
- nova-engines.mjs
- nova-pc-display.mjs
- nova-interaction.mjs
- nova-tools.mjs
- nova-omega.mjs
- nova-macos-desktop.swift
- Send-ChatTurn
- nova-chat.mjs
- nova-capabilities.mjs
- Invoke-GogConnectFlow
- nova-hermes.mjs
- nova-jarvis-engine.mjs
- re
- steps
- nova-droid-mcp.mjs
- powers tool: git
- Invoke-DirectJobScan
- nova-ui-harness.mjs
- repo-parity-check.mjs
- nova-learn-sync.mjs
- nova-tool-catalog.mjs
- watch.py
- Imap-Connect
- nova-omni.mjs
- nova-work.mjs
- nova-powers-mcp.mjs
- ref_node_url
- models-ui.js
- ref_node_fs
- Standing Rule — Build 332 Connection/Recovery Reference (owner order 2026-12-25)
- nova-site-awaken.mjs
- nova-search-results.mjs
- nova-reverse-adapters.mjs
- mcp-dispatch.test.mjs
- setup.py
- Invoke-FileGate
- document-code-safety.py
- AGENTS.md
- nova-interaction-phase3.mjs
- nova-action-parse.mjs
- nova-phone-debug.mjs
- NovaUiInspectMain.java
- nova-media-search.mjs
- nova-job-state.mjs
- smoke-test.mjs
- nova-terminal-model.mjs
- whisper.py
- nova-phone-bridge.mjs
- subprocess
- steps
- Bypass on Harlem Approval — Standing Route (owner 2026-12-16)
- powers tool: hermes
- update-code-graph.sh
- nova-antigravity.mjs
- refresh-repository-knowledge.sh
- document-catalog.mjs
- nova-context-manager.mjs
- nova-self-heal.mjs
- yt_extract.py
- nova-opencode.mjs
- nova-codex.mjs
- nova-workload-lock.mjs
- test1_phone_probe.sh
- nova-reverse-resources.mjs
- live-voice-ui.js
- providerStatus
- transcribe.py
- nova-job-awaken.mjs
- nova-agent-router.mjs
- acceptance-test.mjs
- ref_node_crypto
- nova-reverse-backend-verify.mjs
- nova-terminal-step.mjs
- power10-standards.mjs
- nova-debugger.mjs
- json
- nova-transaction.mjs
- nova-reverse.mjs
- nova-reverse-selection.mjs
- nova-supervisor.mjs
- nova-node-exec.mjs
- nova-slash-menu.mjs
- nova-terminal-catalog.mjs
- Wireless Debugging Cheat-Sheet (distilled from the 20 verified videos)
- powers tool: agent
- nova-slash-click.mjs
- YouTube Wireless Debugging — 20 Verified Learning Videos (2026-12-25)
- yt_extract — durable YouTube page extractor
- nova-document-index.mjs
- nova-forge.mjs
- fancy-spawn-guard.test.mjs
- check-all-syntax.mjs
- Screen
- nova-shared-state.mjs
- nova-yt-extract.mjs
- runtime-version.test.mjs
- build-skill.sh
- nova-workload-lock.test.mjs
- powers tool: doctor
- nova-gui-app.mjs
- superpowers-wireless.test.mjs
- decompileBinary
- run-ledger.mjs
- powers tool: reverse
- nova-agents-loader.mjs
- adapter-cancellation.test.mjs

## God Nodes (most connected - your core abstractions)
1. `powers tool: read_file` - 70 edges
2. `executeActionInner()` - 62 edges
3. `Write-WorkshopJournal()` - 61 edges
4. `Limit-Text()` - 60 edges
5. `powers tool: write_file` - 60 edges
6. `Invoke-NovaCommandRow()` - 55 edges
7. `Say-Step()` - 54 edges
8. `runSisterRequestInner()` - 50 edges
9. `Invoke-NovaTool()` - 49 edges
10. `Say-Warn()` - 46 edges

## Surprising Connections (you probably didn't know these)
- `source-graph-documents` --mentions_tool--> `powers tool: read_file`  [EXTRACTED]
  skills/source-graph-documents.md → nova-tool-catalog.mjs
- `ast-grep` --mentions_tool--> `powers tool: search_files`  [EXTRACTED]
  skills/ast-grep.md → nova-tool-catalog.mjs
- `mcp-oauth-remote-gateway` --mentions_tool--> `powers tool: search_files`  [EXTRACTED]
  skills/mcp-oauth-remote-gateway.md → nova-tool-catalog.mjs
- `publish-site` --mentions_tool--> `powers tool: search_files`  [EXTRACTED]
  skills/publish-site.md → nova-tool-catalog.mjs
- `Transcripts (added 2026-12-25, verified)` --references--> `get_transcript()`  [INFERRED]
  skills/yt-extract-tool.md → tools/yt_extract.py

## Import Cycles
- None detected.

## Communities (174 total, 55 thin omitted)

### Community 1 - "nova-stream-server.mjs"
Cohesion: 0.05
Nodes (74):
- `acquireLedgerLock()`
- `atomicWriteAllRoots()`
- `atomicWriteSync()`
- `attachClient()`
- `broadcast()`
- `callPowersJarvis()`
- `checkWhoisIdentity()`
- `claimEnvelope() (+66 more)`

### Community 2 - "nova-powers.mjs"
Cohesion: 0.03
Nodes (83):
- `runAgentPool()`
- `instantLocalReply()`
- `continuousAwarenessFailed()`
- `NOVA_LOGO_ART_LINES`
- `NOVA_LOGO_WIDTH`
- `APPROVAL_MODE_FILE`
- `approvalMode`
- `attachContinuousAwareness() (+75 more)`

### Community 3 - "nova-rag.mjs"
Cohesion: 0.14
Nodes (25):
- `handleMemoryCommand()`
- `bm25Rank()`
- `buildCorpus()`
- `chunkMarkdown()`
- `CLI_DIR`
- `q`
- `corpusSig()`
- `ensureCorpus() (+17 more)`

### Community 4 - "Nova.ps1"
Cohesion: 0.08
Nodes (53):
- `Collect-Uia()`
- `Do-Turn()`
- `Ensure-CallerApiKey()`
- `Ensure-CallerBuilt()`
- `Ensure-Win()`
- `Get-BrainStatePlainWord()`
- `Get-BrainStateSummary()`
- `Get-CallerDir() (+45 more)`

### Community 5 - "nova-mind.mjs"
Cohesion: 0.08
Nodes (60):
- `adb()`
- `adbBinary()`
- `archiveCurrent()`
- `beginSession()`
- `BRAIN`
- `clean()`
- `CURRENT`
- `digest() (+52 more)`

### Community 6 - "powers tool: read_file"
Cohesion: 0.03
Nodes (48):
- `powers tool: grep`
- `powers tool: plan`
- `powers tool: read_file`
- `powers tool: search_files`
- `powers tool: write_file`
- `agent-merge-conflict-arbiter`
- `antigravity-cli`
- `architecture-diagram (+40 more)`

### Community 7 - "Limit-Text"
Cohesion: 0.09
Nodes (49):
- `Add-FeedLine()`
- `Convert-VttToText()`
- `Copy-StartMenuShortcutToDesktop()`
- `Get-GoalWorkspaceSlug()`
- `Get-InstallerFamily()`
- `Get-LanguageForExtension()`
- `Get-WorkshopExe()`
- `Get-YouTubeId() (+41 more)`

### Community 8 - "desktop-preferences-checkpoint.test.mjs"
Cohesion: 0.17
Nodes (22):
- `canAutoRecover()`
- `claimRecovery()`
- `dirDefault`
- `isRecoveryRead()`
- `listBackground()`
- `pathFor()`
- `processAlive()`
- `readBackground() (+14 more)`

### Community 9 - "nova-terminal-clip.mjs"
Cohesion: 0.12
Nodes (32):
- `printNovaAnswer()`
- `classifyTerminalClip()`
- `clipAnswer()`
- `clipCard()`
- `clipLabel()`
- `clipPath()`
- `clipPrompt()`
- `cloneIntoPowers() (+24 more)`

### Community 10 - "Invoke-NovaCommandRow"
Cohesion: 0.07
Nodes (77):
- `Adopt-BrainCard()`
- `Ask-ForKey()`
- `Ask-ForModel()`
- `Ask-ForProvider()`
- `C-Seq()`
- `Complete-LiveStep()`
- `Confirm-BrowserUpload()`
- `Ensure-Adb() (+69 more)`

### Community 11 - "CollectiveLedger"
Cohesion: 0.20
Nodes (7):
- `CollectiveLedger`
- `createCollectiveLedger()`
- `fingerprintFile()`
- `pidAlive()`
- `redactEvidence()`
- `sleepSync()`
- `setup()`

### Community 12 - "nova-shoulder.mjs"
Cohesion: 0.13
Nodes (32):
- `appendEvent()`
- `BLOCKED_KILL`
- `buildSnapshot()`
- `clip()`
- `collectNewEvents()`
- `dbQuery()`
- `dirNames()`
- `doKill() (+24 more)`

### Community 13 - "handleInput"
Cohesion: 0.08
Nodes (42):
- `drainQueue()`
- `fmtSecs()`
- `handleAppCommand()`
- `handleBrowserCommand()`
- `handleDebugCommand()`
- `handleDroidCommand()`
- `handleEngineCommand()`
- `handleInput() (+34 more)`

### Community 14 - "Write-WorkshopJournal"
Cohesion: 0.24
Nodes (22):
- `Add-MakerNote()`
- `Copy-SeedIfAbsent()`
- `Enter-StoreLock()`
- `Exit-StoreLock()`
- `Get-ProactiveState()`
- `Get-RoutinesStore()`
- `Get-RoutineState()`
- `Get-TrackingStore() (+14 more)`

### Community 15 - "nova-skill-shelf.mjs"
Cohesion: 0.14
Nodes (27):
- `addHistory()`
- `checkSkill()`
- `COMBINE`
- `combineCandidate`
- `FACTS`
- `HANDOFF`
- `hashAt()`
- `HERE (+19 more)`

### Community 16 - "nova-recovery.mjs"
Cohesion: 0.13
Nodes (21):
- `approvalCard()`
- `consumeApproval()`
- `hmac()`
- `mintApproval()`
- `store`
- `verifyApproval()`
- `buildAutoLearnCall()`
- `shouldAutoLearn() (+13 more)`

### Community 17 - "nova-skill-factory.mjs"
Cohesion: 0.11
Nodes (52):
- `writeJobSkill()`
- `createSiteSkill()`
- `composePlan()`
- `designSkill()`
- `extractInput()`
- `factoryCanHandle()`
- `matchingRecipes()`
- `pickRecipe() (+44 more)`

### Community 18 - "runSisterRequestInner"
Cohesion: 0.11
Nodes (24):
- `jobAwakenPromptBlock()`
- `abortActiveRun()`
- `collectiveLedger()`
- `completionState()`
- `executionHold()`
- `fitContext()`
- `idleTask()`
- `isCheckCommand() (+16 more)`

### Community 19 - "fancy-server.mjs"
Cohesion: 0.06
Nodes (45):
- `bundledInstalled()`
- `bundledRoot()`
- `cap()`
- `DEFAULT_TIMEOUT`
- `ENGINES`
- `ensure()`
- `HEADLESS`
- `loadPlaywright() (+37 more)`

### Community 20 - "Invoke-FallbackTurn"
Cohesion: 0.19
Nodes (25):
- `Add-FallbackQueueJob()`
- `Ask-ForLocalModel()`
- `Ensure-LocalManualServer()`
- `Get-BestLocalModel()`
- `Get-FallbackQueue()`
- `Get-LocalLabelText()`
- `Get-LocalManualLabelText()`
- `Get-LocalModelEntry() (+17 more)`

### Community 21 - "nova-sister-worker.mjs"
Cohesion: 0.14
Nodes (22):
- `activeJobs`
- `appendStep()`
- `archiveMove()`
- `CLI_ROOT`
- `delay()`
- `doneJobs`
- `ensureLocalModel()`
- `HOME_CLI (+14 more)`

### Community 22 - "package.json"
Cohesion: 0.06
Nodes (31):
- `author`
- `bugs`
- `url`
- `dependencies`
- `playwright@^1.66.1`
- `playwright-core@^1.66.1`
- `ws@^8.23.4`
- `description (+23 more)`

### Community 23 - "executeActionInner"
Cohesion: 0.11
Nodes (35):
- `approvalHold()`
- `cmdTimeout()`
- `destructiveCommandText()`
- `executeActionInner()`
- `journalAdbResult()`
- `listBackgroundJobs()`
- `persistPlan()`
- `phoneGrantAllows() (+27 more)`

### Community 24 - "nova-phone-workshop.mjs"
Cohesion: 0.17
Nodes (21):
- `getWorkshopSigningEnvironment()`
- `KEYSTORE`
- `ROOT`
- `workshopPassword()`
- `ADB`
- `APK`
- `BASH_CANDIDATES`
- `bashPath() (+13 more)`

### Community 25 - "nova-agent-tasks.mjs"
Cohesion: 0.25
Nodes (28):
- `agentTool()`
- `NovaAgentBridge`
- `syncPhoneQuietly()`
- `handoff()`
- `route()`
- `assertVerifiedEvidence()`
- `breakDown()`
- `cancelSubtask() (+20 more)`

### Community 26 - "Run-LinkWatcher"
Cohesion: 0.11
Nodes (35):
- `ConvertFrom-PointB64()`
- `ConvertTo-Base64Url()`
- `ConvertTo-PointB64()`
- `Ensure-LinkSecret()`
- `Ensure-SharedLinkDirs()`
- `Get-LinkDiscoveryState()`
- `Get-LinkEndpoints()`
- `Get-LinkIdentity() (+27 more)`

### Community 27 - "nova-antigravity-mcp.mjs"
Cohesion: 0.31
Nodes (8):
- `callTool()`
- `PORT`
- `redact()`
- `redactDeep()`
- `server`
- `TOKEN`
- `tokenOk()`
- `TOOLS`

### Community 28 - "nova-engines.mjs"
Cohesion: 0.10
Nodes (22):
- `servers`
- `SisterAppForge`
- `TEMPLATES`
- `adb()`
- `adbBinary()`
- `BROWSER_EXES`
- `cap()`
- `ps() (+14 more)`

### Community 29 - "nova-pc-display.mjs"
Cohesion: 0.05
Nodes (62):
- `desktopAccess()`
- `desktopGeometry()`
- `desktopLease()`
- `dir`
- `exec`
- `file`
- `keys`
- `normalizePointer() (+54 more)`

### Community 30 - "nova-interaction.mjs"
Cohesion: 0.11
Nodes (38):
- `acquireCapability()`
- `blocked()`
- `cliHubInventory()`
- `executeGeneratedApi()`
- `executeGeneratedCli()`
- `generateCliHarness()`
- `generateMcpSchema()`
- `inferSchema() (+30 more)`

### Community 31 - "nova-tools.mjs"
Cohesion: 0.08
Nodes (16):
- `ADB_PATH`
- `executionRecords`
- `executionStateDir()`
- `inFlightCommands`
- `parseTapSummary()`
- `persistExecutionRecord()`
- `pruneOldestFiles()`
- `readExecutionRecord() (+8 more)`

### Community 32 - "nova-omega.mjs"
Cohesion: 0.14
Nodes (25):
- `wakeSelfEvolution()`
- `wakeSwarm()`
- `adb()`
- `adversarialSwarm()`
- `applyLevel5Armor()`
- `brain`
- `BRAIN_DIR`
- `callEvolvedTool() (+17 more)`

### Community 33 - "nova-macos-desktop.swift"
Cohesion: 0.07
Nodes (25):
- `AppKit`
- `ApplicationServices`
- `AVFoundation`
- `doRecord()`
- `TapHandler`
- `Foundation`
- `attribute()`
- `canPress() (+17 more)`

### Community 34 - "Send-ChatTurn"
Cohesion: 0.17
Nodes (17):
- `Add-WorkaroundDuty()`
- `Ensure-Language()`
- `Ensure-Tool()`
- `Find-LanguageRow()`
- `Find-ToolJson()`
- `Find-ToolRow()`
- `Get-ScoopExePath()`
- `Get-ToolDefinitions() (+9 more)`

### Community 35 - "nova-chat.mjs"
Cohesion: 0.16
Nodes (12):
- `args`
- `cfg`
- `CFG_FILE`
- `connect()`
- `nova()`
- `pinnedAgent()`
- `rl`
- `save() (+4 more)`

### Community 36 - "nova-capabilities.mjs"
Cohesion: 0.14
Nodes (21):
- `ADVISORY_FLAGS`
- `ASSISTANT_DEFS`
- `buildAssistantArgs()`
- `buildCapabilityRegistry()`
- `candidatePaths()`
- `discoverAdvisoryAssistants()`
- `discoverAssistants()`
- `findExecutable() (+13 more)`

### Community 37 - "Invoke-GogConnectFlow"
Cohesion: 0.12
Nodes (32):
- `Fail-GogConnect()`
- `Get-BrowserDestination()`
- `Get-BrowserToken()`
- `Get-GcloudAccount()`
- `Get-GcloudPath()`
- `Get-GogAccount()`
- `Get-GogClientDownload()`
- `Get-GogConnectState() (+24 more)`

### Community 38 - "nova-hermes.mjs"
Cohesion: 0.19
Nodes (19):
- `BIN_CANDIDATE`
- `CLI_DIR`
- `hermesAction()`
- `HOME`
- `INSTALLER_BIN`
- `INSTALLER_TARGET`
- `loadAliases()`
- `mcpSdkInstalled() (+11 more)`

### Community 39 - "nova-jarvis-engine.mjs"
Cohesion: 0.06
Nodes (83):
- `briefFromFeeds()`
- `CACHE_DIR`
- `cacheFile()`
- `cacheStats()`
- `applyClause()`
- `briefingSpeech()`
- `briefingText()`
- `buildView() (+75 more)`

### Community 40 - "re"
Cohesion: 0.16
Nodes (14):
- `auth_args()`
- `_common()`
- `download()`
- `download_url()`
- `fetch_captions()`
- `is_url()`
- `network_diagnostic()`
- `_new_run() (+6 more)`

### Community 41 - "steps"
Cohesion: 0.14
Nodes (13):
- `jobs`
- `smoke`
- `name`
- `on`
- `pull_request`
- `push`
- `runs-on`
- `steps (+5 more)`

### Community 42 - "nova-droid-mcp.mjs"
Cohesion: 0.26
Nodes (11):
- `callRpc()`
- `CONFIG_FILE`
- `configureDroidFromPrompt()`
- `droidPhone()`
- `post()`
- `readConnection()`
- `redact()`
- `rpcMessage() (+3 more)`

### Community 43 - "powers tool: git"
Cohesion: 0.09
Nodes (19):
- `powers tool: capabilities`
- `powers tool: git`
- `powers tool: list_tools`
- `powers tool: memory`
- `apple-notes`
- `code-wiki`
- `darwinian-evolver`
- `dynamic-workflow (+11 more)`

### Community 44 - "Invoke-DirectJobScan"
Cohesion: 0.12
Nodes (41):
- `Add-StreamStepFile()`
- `Close-InterruptedJobs()`
- `Drain-PCOutbox()`
- `Get-CappedSteps()`
- `Get-FrameFileForId()`
- `Get-JobTimeoutSec()`
- `Get-LedgerEntry()`
- `Get-LedgerStateRank() (+33 more)`

### Community 45 - "nova-ui-harness.mjs"
Cohesion: 0.06
Nodes (86):
- `adb()`
- `adbBin()`
- `anchorsMatch()`
- `anchorTexts()`
- `appendReplay()`
- `atomicWrite()`
- `attr()`
- `bigrams() (+78 more)`

### Community 46 - "repo-parity-check.mjs"
Cohesion: 0.18
Nodes (9):
- `../../../../tools/repo-parity-check.mjs`
- `checkParity()`
- `COMBINE_ONLY`
- `EXCLUDED`
- `hashText()`
- `listFiles()`
- `NORMALIZATIONS`
- `normalize() (+1 more)`

### Community 47 - "nova-learn-sync.mjs"
Cohesion: 0.22
Nodes (16):
- `collectAntigravity()`
- `collectHermes()`
- `collectOpenCode()`
- `collectPowers()`
- `hermesBin()`
- `HOME`
- `isoFromMs()`
- `learnSync() (+8 more)`

### Community 48 - "nova-tool-catalog.mjs"
Cohesion: 0.03
Nodes (96):
- `powers tool: absorb_skill`
- `powers tool: adb_action`
- `powers tool: adversarial_swarm`
- `powers tool: antigravity`
- `powers tool: app_forge`
- `powers tool: audit_code`
- `powers tool: auto_learn`
- `powers tool: background_jobs (+88 more)`

### Community 49 - "watch.py"
Cohesion: 0.10
Nodes (30):
- `frame_cap()`
- `auto_fps()`
- `auto_fps_focus()`
- `_clamp_fps()`
- `_dedupe_by_deltas()`
- `dedupe_perceptual()`
- `_emitted_frames()`
- `_even_indices() (+22 more)`

### Community 50 - "Imap-Connect"
Cohesion: 0.17
Nodes (23):
- `Convert-HtmlToText()`
- `Decode-BodyText()`
- `Decode-MimeWord()`
- `Format-MailItems()`
- `Get-GmailCreds()`
- `Get-MailEncoding()`
- `Get-MimeText()`
- `Imap-Close() (+15 more)`

### Community 51 - "nova-omni.mjs"
Cohesion: 0.10
Nodes (18):
- `chain`
- `forward()`
- `PORT`
- `readToken()`
- `rl`
- `token`
- `TOKEN_FILE`
- `evolveTool() (+10 more)`

### Community 52 - "nova-work.mjs"
Cohesion: 0.10
Nodes (19):
- `cache`
- `categories`
- `changes`
- `checks`
- `digest()`
- `inventory()`
- `pauseGate()`
- `recipes (+11 more)`

### Community 53 - "nova-powers-mcp.mjs"
Cohesion: 0.10
Nodes (32):
- `resolveAdb()`
- `androidShell()`
- `assistantCall()`
- `CONNECTION_FILE`
- `ENABLE_FILE`
- `endpointHost()`
- `execAdb()`
- `getReadOnlyToken() (+24 more)`

### Community 54 - "ref_node_url"
Cohesion: 0.12
Nodes (17):
- `assistants`
- `createReach()`
- `fingerprint()`
- `reach`
- `root`
- `index()`
- `indexes`
- `pump() (+9 more)`

### Community 55 - "models-ui.js"
Cohesion: 0.50
Nodes (7):
- `mkBtn()`
- `paintBtn()`
- `renderAll()`
- `renderList()`
- `renderPicks()`
- `renderUsing()`
- `rowBtn()`

### Community 56 - "ref_node_fs"
Cohesion: 0.06
Nodes (30):
- `HARNESSES`
- `INTELWATCH_BOOT`
- `previewSource()`
- `quote()`
- `runWithFake()`
- `startFakeModel()`
- `STORE`
- `runScript() (+22 more)`

### Community 57 - "Standing Rule — Build 332 Connection/Recovery Reference (owner order 2026-12-25)"
Cohesion: 0.07
Nodes (26):
- `Owner order 2026-12-25 — capture root-cause evidence`
- `Owner order 2026-12-25 — complete every accessible verification; no fabricated success`
- `Owner order 2026-12-25 — create recovery snapshots`
- `Owner order 2026-12-25 — distinguish mocked tests from real-device verification`
- `Owner order 2026-12-25 — do not push failing changes to main`
- `Owner order 2026-12-25 — duplicate recovery prevention`
- `Owner order 2026-12-25 — engineering and release gates`
- `Owner order 2026-12-25 — existing authenticated connection (+18 more)`

### Community 58 - "nova-site-awaken.mjs"
Cohesion: 0.16
Nodes (22):
- `absUrl()`
- `awakenSite()`
- `awakenSitesFromObjective()`
- `cleanUrl()`
- `CLONES`
- `cloneSite()`
- `collectAssets()`
- `extractRoutes() (+14 more)`

### Community 59 - "nova-search-results.mjs"
Cohesion: 0.26
Nodes (11):
- `badgeFor()`
- `decodePng()`
- `fetchIcon()`
- `htmlText()`
- `ICON_CACHE`
- `iconRows()`
- `paeth()`
- `parseDuckDuckGoResults() (+3 more)`

### Community 60 - "nova-reverse-adapters.mjs"
Cohesion: 0.12
Nodes (26):
- `auditFile()`
- `binwalkAnalyze()`
- `compareBinaries()`
- `debugNativeProgram()`
- `detectFirmwareFilesystem()`
- `detectItEasyIdentify()`
- `extractFirmwareComponents()`
- `extractStackTrace() (+18 more)`

### Community 61 - "mcp-dispatch.test.mjs"
Cohesion: 0.19
Nodes (10):
- `artifacts`
- `bin`
- `denied()`
- `env`
- `payload()`
- `store`
- `temp`
- `text() (+2 more)`

### Community 62 - "setup.py"
Cohesion: 0.09
Nodes (38):
- `ConfigError`
- `get_config()`
- `load_api_key()`
- `load_gemini_key()`
- `parse_env()`
- `positive_number()`
- `read_env_file()`
- `read_env_text() (+30 more)`

### Community 63 - "Invoke-FileGate"
Cohesion: 0.20
Nodes (18):
- `Copy-GateTree()`
- `Get-GateBaseline()`
- `Get-GateConfig()`
- `Get-GateFailingTests()`
- `Get-GateImports()`
- `Get-GatePython()`
- `Get-GateQuoted()`
- `Get-GateRoot() (+10 more)`

### Community 66 - "document-code-safety.py"
Cohesion: 0.31
Nodes (5):
- `g1_scan()`
- `in_def()`
- `in_detector_literal()`
- `safe_document()`
- `shannon()`

### Community 68 - "nova-interaction-phase3.mjs"
Cohesion: 0.25
Nodes (20):
- `generateApiCli()`
- `generateApiClient()`
- `autoAcquireCapability()`
- `connectionProtectionReport()`
- `extractRoutes()`
- `git()`
- `healCapability()`
- `importGenerated() (+12 more)`

### Community 70 - "nova-action-parse.mjs"
Cohesion: 0.24
Nodes (16):
- `closeUnclosed()`
- `CONTROL_ESCAPES`
- `diagnoseJsonError()`
- `escapeControlChar()`
- `isHex4()`
- `parseActionJson()`
- `parseActionMatches()`
- `parseNativeToolArguments() (+8 more)`

### Community 71 - "nova-phone-debug.mjs"
Cohesion: 0.26
Nodes (11):
- `adb()`
- `ADB_PATH`
- `adbBinary()`
- `cap()`
- `deviceList()`
- `ensure()`
- `packageVersion()`
- `pidOf() (+3 more)`

### Community 73 - "nova-media-search.mjs"
Cohesion: 0.47
Nodes (5):
- `MEDIA_EXTS`
- `parseSrtOrVtt()`
- `searchMedia()`
- `TRANSCRIPT_EXTS`
- `walkFiles()`

### Community 74 - "nova-job-state.mjs"
Cohesion: 0.35
Nodes (12):
- `fileFor()`
- `fingerprint()`
- `readJobRecord()`
- `reconcileJob()`
- `requestJobId()`
- `reserveJobRecord()`
- `writeJobRecord()`
- `jobRecord() (+4 more)`

### Community 75 - "smoke-test.mjs"
Cohesion: 0.15
Nodes (8):
- `active`
- `logLine()`
- `LOGS`
- `safeText()`
- `NovaUiSessions`
- `readIndex()`
- `safeId()`
- `temp`

### Community 76 - "nova-terminal-model.mjs"
Cohesion: 0.33
Nodes (11):
- `planFlowLine()`
- `applySharedModelCommand()`
- `isPlanStepPlaceholder()`
- `parseSharedModelCommand()`
- `PLAN_STEP_FIELDS`
- `planStepDeepText()`
- `planStepText()`
- `readablePlanValue() (+3 more)`

### Community 77 - "whisper.py"
Cohesion: 0.09
Nodes (16):
- `normalize_segments()`
- `Segments`
- `audio_duration()`
- `_build_multipart()`
- `extract_audio()`
- `plan_chunks()`
- `_post_whisper()`
- `_read_error_body() (+8 more)`

### Community 78 - "nova-phone-bridge.mjs"
Cohesion: 0.12
Nodes (14):
- `classifyRoute()`
- `routeTask()`
- `RULES`
- `outboxDirs()`
- `PAIR_CODE_FILE`
- `PAIR_CODE_SOURCE`
- `PAIR_RECORD`
- `pairingSummary() (+6 more)`

### Community 79 - "subprocess"
Cohesion: 0.14
Nodes (7):
- `main()`
- `Screen`
- `main()`
- `drain_until_quiet()`
- `typed()`
- `snapshot()`
- `fetch()`

### Community 80 - "steps"
Cohesion: 0.11
Nodes (18):
- `NOVA_COMBINE_CLI_ROOT`
- `NOVA_POWERS_ROOT`
- `jobs`
- `parity`
- `name`
- `on`
- `pull_request`
- `push (+10 more)`

### Community 81 - "Bypass on Harlem Approval — Standing Route (owner 2026-12-16)"
Cohesion: 0.50
Nodes (3):
- `Bypass on Harlem Approval — Standing Route (owner 2026-12-16)`
- `Bypass route`
- `in order`
- `The system (Powerful 10 applied)`

### Community 82 - "powers tool: hermes"
Cohesion: 0.10
Nodes (10):
- `powers tool: clone`
- `powers tool: hermes`
- `excel-author`
- `here-now`
- `hermes-agent`
- `hermes-s6-container-supervision`
- `microsoft-office`
- `obsidian-second-brain (+2 more)`

### Community 84 - "nova-antigravity.mjs"
Cohesion: 0.20
Nodes (18):
- `AGY_BIN`
- `agyCommand()`
- `antigravityAction()`
- `authFailed()`
- `CLI_DIR`
- `extractTurnOutput()`
- `HOME`
- `loadAliases() (+10 more)`

### Community 87 - "nova-context-manager.mjs"
Cohesion: 0.22
Nodes (10):
- `compressToolHistory()`
- `captureTerminalOutput()`
- `estimateTokens()`
- `formatToolResult()`
- `planContext()`
- `RAW_LOG_DIR`
- `RAW_LOG_INDEX`
- `redact() (+2 more)`

### Community 88 - "nova-self-heal.mjs"
Cohesion: 0.13
Nodes (14):
- `startNovaPowersUi()`
- `loadedIdentity`
- `checked`
- `DEFAULT_SOURCES`
- `incrementalSyntax()`
- `latestSnapshotHash()`
- `listSourceFiles()`
- `NovaSelfHeal (+6 more)`

### Community 89 - "yt_extract.py"
Cohesion: 0.18
Nodes (9):
- `Transcripts (added 2026-12-25`
- `verified)`
- `extract()`
- `extract_json_blob()`
- `walk()`
- `fetch_html()`
- `find_key()`
- `fmt_ms()`
- `get_transcript() (+1 more)`

### Community 90 - "nova-opencode.mjs"
Cohesion: 0.23
Nodes (15):
- `BIN_CANDIDATE`
- `CLI_DIR`
- `extractRunOutput()`
- `HOME`
- `loadAliases()`
- `metadataAction()`
- `OC_CONFIG`
- `opencodeAction() (+7 more)`

### Community 91 - "nova-codex.mjs"
Cohesion: 0.24
Nodes (14):
- `authFailed()`
- `CLI_DIR`
- `CODEX_BIN`
- `codexAction()`
- `HOME`
- `loadAliases()`
- `metadataAction()`
- `pickSessionId() (+6 more)`

### Community 92 - "nova-workload-lock.mjs"
Cohesion: 0.26
Nodes (12):
- `acquire()`
- `ancestors()`
- `freeMib()`
- `HEAVY_PATTERNS`
- `heavyPids()`
- `lockIsStale()`
- `NovaWorkloadLock`
- `pidAlive() (+4 more)`

### Community 94 - "nova-reverse-resources.mjs"
Cohesion: 0.12
Nodes (15):
- `transitionState()`
- `acquireHeavyweightLock()`
- `availableMemBytes()`
- `_availCache`
- `cleanupAllTempWorkspaces()`
- `cleanupTempWorkspace()`
- `getHeavyweightLockHolder()`
- `HARDWARE (+7 more)`

### Community 95 - "live-voice-ui.js"
Cohesion: 0.15
Nodes (8):
- `btn`
- `geminiBtn`
- `ocGemini`
- `ocLive`
- `ocNew`
- `ocSpeak`
- `speakBtn`
- `statusEl`

### Community 97 - "providerStatus"
Cohesion: 0.10
Nodes (42):
- `DEFAULT_NVIDIA_MODEL`
- `fetchNvidiaModels()`
- `isNvidiaProvider()`
- `normalizeNvidiaModel()`
- `NVIDIA_API_BASE`
- `NVIDIA_MODELS`
- `nvidiaApiKeyFromEnvAndConfig()`
- `nvidiaChatPayload() (+34 more)`

### Community 98 - "transcribe.py"
Cohesion: 0.21
Nodes (6):
- `powers tool: engine`
- `watch`
- `configure_stdio()`
- `_dedupe()`
- `parse_vtt()`
- `_seconds()`

### Community 99 - "nova-job-awaken.mjs"
Cohesion: 0.10
Nodes (27):
- `cliHubManifest()`
- `cliHubRoot()`
- `runCliHubHarness()`
- `sanitizeArgv()`
- `SisterEngines`
- `awakenContinuousAwareness()`
- `awakenJob()`
- `AWARE_ENGINES (+19 more)`

### Community 100 - "nova-agent-router.mjs"
Cohesion: 0.24
Nodes (9):
- `availability()`
- `CORE_KINDS`
- `HANDOFF_FILE`
- `inferLockStatus()`
- `MEM`
- `NovaAgentRouter`
- `snapshot()`
- `TIERS (+1 more)`

### Community 101 - "acceptance-test.mjs"
Cohesion: 0.22
Nodes (5):
- `counts`
- `imp()`
- `results`
- `ROOT`
- `TMP`

### Community 102 - "ref_node_crypto"
Cohesion: 0.19
Nodes (8):
- `parseHeaders()`
- `startOtelSpan()`
- `fingerprintFile()`
- `redactSecrets()`
- `SECRET_REDACTION_RULES`
- `serializeEvidence()`
- `sha256()`
- `VALID_TRANSITIONS`

### Community 104 - "nova-reverse-backend-verify.mjs"
Cohesion: 0.29
Nodes (11):
- `BACKENDS`
- `checkPlatform()`
- `discoverBackends()`
- `discoverBackendsSummary()`
- `findBinary()`
- `getBackend()`
- `getVersion()`
- `isBackendAvailable() (+3 more)`

### Community 105 - "nova-terminal-step.mjs"
Cohesion: 0.24
Nodes (11):
- `mirrorCollectiveEvent()`
- `detectFrameworks()`
- `fileType()`
- `ids`
- `kinds`
- `publicProgress()`
- `safeText()`
- `safeUrl() (+3 more)`

### Community 106 - "power10-standards.mjs"
Cohesion: 0.11
Nodes (16):
- `P10_01_DISCIPLINE_AS_SELF_LOVE`
- `P10_02_BUILD_A_NEW_IDENTITY`
- `P10_03_ENVIRONMENTAL_CUES`
- `P10_04_LOSS_AVERSION`
- `P10_05_SYSTEMS_OVER_MOTIVATION`
- `P10_06_SUSTAINABLE_ROUTINES`
- `P10_07_TRAIN_YOUR_BRAIN_LOTUS_METHOD`
- `P10_08_STOIC_PRINCIPLES (+8 more)`

### Community 107 - "nova-debugger.mjs"
Cohesion: 0.25
Nodes (8):
- `delay()`
- `makeDapClient()`
- `makeNodeClient()`
- `NovaDebugger`
- `safe()`
- `sessions`
- `simpleValue()`
- `waitFor()`

### Community 108 - "json"
Cohesion: 0.10
Nodes (15):
- `main()`
- `parse_ps_lines()`
- `vis_len()`
- `ask()`
- `build_prompt()`
- `_call()`
- `_clock()`
- `delete_file() (+7 more)`

### Community 109 - "nova-transaction.mjs"
Cohesion: 0.27
Nodes (11):
- `auditChangeSet()`
- `collectFiles()`
- `listTransactions()`
- `NovaTransaction`
- `readManifest()`
- `restoreTransaction()`
- `safeTxId()`
- `sha256() (+3 more)`

### Community 110 - "nova-reverse.mjs"
Cohesion: 0.20
Nodes (18):
- `auditApkPermissions()`
- `compareApkVersions()`
- `detectUnsafeConfig()`
- `inspectApk()`
- `inspectImportsExports()`
- `jadxAnalyzeApk()`
- `reaAnalyzeApk()`
- `cancelAllReverseTasks() (+10 more)`

### Community 111 - "nova-reverse-selection.mjs"
Cohesion: 0.24
Nodes (8):
- `EvidenceState`
- `checkCompatibility()`
- `detectFileType()`
- `entryFor()`
- `OPERATION_FILETYPE`
- `priorities`
- `selectBackend()`
- `SELECTION_TABLE`

### Community 112 - "nova-supervisor.mjs"
Cohesion: 0.27
Nodes (7):
- `cfg`
- `CFG_FILE`
- `connectToRuntime()`
- `logState()`
- `rl`
- `runBackgroundBuildCycle()`
- `STORE`

### Community 113 - "nova-node-exec.mjs"
Cohesion: 0.39
Nodes (7):
- `candidateNodes()`
- `isExecutable()`
- `looksLikeElectron()`
- `nodeEnv()`
- `nodeExecutable()`
- `usingElectronBinaryAsNode()`
- `evolveTool()`

### Community 114 - "nova-slash-menu.mjs"
Cohesion: 0.25
Nodes (8):
- `isFilesystemSlash()`
- `listProviderModels()`
- `MENU_WORDS`
- `parseSlashMenu()`
- `PROVIDER_BY_TOKEN`
- `SLASH_COMMANDS`
- `SLASH_PROVIDERS`
- `slashMenuHelp()`

### Community 115 - "nova-terminal-catalog.mjs"
Cohesion: 0.31
Nodes (6):
- `SHORTCUTS`
- `skillDescription()`
- `skillSlashCommands()`
- `terminalCommandCatalog()`
- `TOOL_CATALOG`
- `targets`

### Community 116 - "Wireless Debugging Cheat-Sheet (distilled from the 20 verified videos)"
Cohesion: 0.22
Nodes (8):
- `Common errors → fixes`
- `Core flow (Android 11+`
- `no root)`
- `More learned routes`
- `The #1 gotcha (every troubleshooting video repeats it)`
- `Turn wireless OFF / clean disconnect`
- `USB-free alternatives`
- `Useful once connected`
- `Wireless Debugging Cheat-Sheet (distilled from the 20 verified videos)`

### Community 117 - "powers tool: agent"
Cohesion: 0.29
Nodes (5):
- `powers tool: agent`
- `powers tool: opencode`
- `opencode`
- `openhands`
- `speech-to-text`

### Community 118 - "nova-slash-click.mjs"
Cohesion: 0.44
Nodes (7):
- `modelPickerChild()`
- `runSlashClickChild()`
- `slashClickLines()`
- `fitLine()`
- `physicalRows()`
- `terminalCols()`
- `visibleWidth()`

### Community 119 - "YouTube Wireless Debugging — 20 Verified Learning Videos (2026-12-25)"
Cohesion: 0.25
Nodes (7):
- `Key concepts the set teaches`
- `Other devices`
- `Phone-only (Termux/Shizuku — no computer needed)`
- `Samsung-specific (our SM-A166U phone)`
- `Setup & basics`
- `Troubleshooting pair/connect errors`
- `YouTube Wireless Debugging — 20 Verified Learning Videos (2026-12-25)`

### Community 120 - "yt_extract — durable YouTube page extractor"
Cohesion: 0.25
Nodes (7):
- `Gotchas`
- `How it works`
- `Permanent tool`
- `Problem`
- `Usage`
- `Verified 2026-12-25`
- `yt_extract — durable YouTube page extractor`

### Community 121 - "nova-document-index.mjs"
Cohesion: 0.43
Nodes (6):
- `catalog`
- `compiledDocument()`
- `here`
- `index()`
- `readIndexedDocument()`
- `searchDocuments()`

### Community 122 - "nova-forge.mjs"
Cohesion: 0.40
Nodes (4):
- `MEDIA_DIR`
- `SisterForge`
- `SKILLS_DIR`
- `STORE`

### Community 123 - "fancy-spawn-guard.test.mjs"
Cohesion: 0.40
Nodes (4):
- `listen`
- `probe`
- `source`
- `start`

### Community 126 - "nova-shared-state.mjs"
Cohesion: 0.47
Nodes (4):
- `getSharedState()`
- `sessionPath()`
- `setSharedState()`
- `STATE_DIR`

### Community 127 - "nova-yt-extract.mjs"
Cohesion: 0.53
Nodes (4):
- `fetchPage()`
- `unescapeYt()`
- `ytExtract()`
- `ytExtractMany()`

### Community 128 - "runtime-version.test.mjs"
Cohesion: 0.40
Nodes (5):
- `./nova-powers.mjs`
- `git()`
- `HOME`
- `makeRepo()`
- `REPO`

### Community 131 - "powers tool: doctor"
Cohesion: 0.40
Nodes (3):
- `powers tool: doctor`
- `ast-grep`
- `reddit-reading`

### Community 134 - "nova-gui-app.mjs"
Cohesion: 0.50
Nodes (3):
- `bundles`
- `launchGui()`
- `run`

### Community 135 - "superpowers-wireless.test.mjs"
Cohesion: 0.60
Nodes (3):
- `read()`
- `skillCache`
- `superpowersPrompt()`

### Community 137 - "decompileBinary"
Cohesion: 0.67
Nodes (4):
- `decompileBinary()`
- `disassembleBinary()`
- `ghidraAnalyze()`
- `rizinAnalyze()`

## Knowledge Gaps
- **92 isolated node(s):** `AVFoundation`, `Speech`, `RFC-1918`, `RFC-6455`, `Vision` (+87 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1112 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **55 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `powers tool: engine` connect `transcribe.py` to `nova-tool-catalog.mjs`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **What connects `AVFoundation`, `Speech`, `RFC-1918` to the rest of the system?**
  _92 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `skills/INDEX.md` be split into smaller, more focused modules?**
  _Cohesion score 0.012658227848101266 - nodes in this community are weakly interconnected._
- **Why does `Segments` connect `whisper.py` to `transcribe.py`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `nova-stream-server.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.053554040895813046 - nodes in this community are weakly interconnected._
- **Why does `powers tool: write_file` connect `powers tool: read_file` to `AGENTS.md`, `powers tool: git`, `nova-tool-catalog.mjs`, `powers tool: hermes`, `package.json`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `nova-powers.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.028289473684210528 - nodes in this community are weakly interconnected._