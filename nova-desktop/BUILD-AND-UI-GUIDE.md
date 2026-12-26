# NOVA / Powers Liquid Desktop — exact UI and build reference

Owner-approved engineering reference for Fluid. Preserve the visual design unless Harlem explicitly requests a visual change. A feature request is not permission to redesign the UI.

## 1. Start with the actual working desktop application

The approved Intel Mac application was Powers Liquid Classic Rain **2.13.0**. It was launched in a native Electron window and its CPU particle renderer was verified on that Mac. The repository import was pushed to Fluid at `8a233d263e816d2e0569604a4904091012db88f2`. A clean-checkout build has **not** yet been verified.

Use the original approved native bundle and matching source as the visual acceptance reference, not an older WebGL-only desktop checkout. In particular, the approved particle animation was recovered independently of a later Desktop copy whose renderer had changed. Keep a rollback copy before changing any working build.

On the Mac, identify the exact existing app by its bundle version, path, code-signature and renderer checksum. Compare the bundled renderer with the repository artifact before rebuilding. Do not treat identical version labels as proof that two renderers are identical.

## 2. Get the project and identify the entrypoint

With authorized access to the private Fluid repository:

```sh
git clone https://github.com/thompsonairon10-nova/fluid.git
cd fluid/nova-desktop
git rev-parse HEAD
shasum -a 256 build/web/index.html
```

The root Fluid README is the upstream particle simulation reference. The NOVA desktop implementation is in `nova-desktop/`.

| Component | Location |
| --- | --- |
| Electron host and window | `src/main.mjs` |
| Restricted renderer bridge | `src/preload.cjs` |
| Embedded Powers integration | `src/embedded-powers.mjs` |
| Voice/ASR/TTS bridge | `src/voice.mjs` |
| UI document and layout | `Resources/index.html`, `Resources/home.css` |
| UI state and rendering orchestration | `Resources/home.js` |
| Particle support | `Resources/simulation/` |
| Exact compiled renderer reference | `build/web/index.html` |
| Duplicated CLI source and dependencies | `Nova-Powers-CLI/` |

**Do not regenerate the compiled reference blindly.** Inspect the source/bundle parity first. The current checkout has some older renderer support files and is missing the original `build-web.mjs` bundling script. Its desktop package manifest declares Node >=22 but does not currently declare a complete Electron packaging toolchain or build scripts. The embedded host imports `../powers/desktop-health.mjs` and `../powers/nova-powers.mjs`, whereas the duplicated CLI is in `Nova-Powers-CLI/`. The compatible desktop adapter and runtime layout must be recovered or reconciled from the verified app before a clean checkout is declared buildable. These are build/reproducibility gaps, not permission to replace its design. Do not point the app at another external checkout as a workaround.

## 3. Build the minimal UI first — protect the visual contract

Create a local HTML/CSS renderer, not a remote website or screenshot. The native window hosts it locally.

- Pure black canvas/background, centered 3D particle body.
- Bottom centered, rounded dark chat composer. Conversation remains on the right.
- Small live terminal and separate work/search windows on the left when actual runtime events are present; hide them after the work ends.
- Keep the particle overlay capable of moving above the conversation, with pointer interaction preserved.
- Use the owner's actual blue/purple NOVA cosmic logo for the macOS icon.
- Preserve responsive layout, keyboard controls, accessible labels, and reduced-motion behavior.
- No extra dashboards, arbitrary cards, fake activity, substitute CSS blob/cube, or design overhaul.

The original native window was 960 × 640. Its source sets a black background and a minimum 480 × 360 window.

## 4. Create the particle body as one simulation, not separate images

The approved effect was created using persistent 3D particle coordinates, target geometry, render projection and continuous time-driven animation. In the reference implementation, 958 physics bodies produce 12 visual tracers each: **11,496** tracers. A resting visibility rule shows **1,643** stable dots (one index residue of seven) without deleting their underlying identities. Every tracer remains available when transforming.

Keep position, target, phase, individual velocity/trajectory and color tied to the same persistent particle identity. The waiting field uses individually parameterized smooth paths in three dimensions. Different phases, speeds, radii and directions let the droplets cross and circulate without synchronized fixed batches. Assign the blue/violet/amber palette independently using each particle's stable hashed identity, not its screen position, so colors mix rather than clustering into colored bands.

The waiting body is spread in the center, not a rigid ring, sphere/cloud, audio waveform, dense glob or full-screen spiral. It must look like flowing individual particles. Use curved droplet shading, depth and wet highlights, not a solid painted surface. Do not increase density or alter color/scale just because an implementation differs.

## 5. Use the approved Intel Mac CPU renderer

The web implementation originally used WebGL for the particle drawing path, but WebGL was unavailable on the target Intel Mac. The accepted native app used a CPU canvas rendering path rather than falling back to a CSS cube.

Both rendering paths must use exactly the same simulation and target data. The CPU renderer projects the actual 3D coordinates to screen space, uses equivalent perspective/depth, draws individual shaded dots and updates via the real animation loop. Preserve per-particle colors, visible density, pointer hit detection, hover repulsion, click-and-hold drag, rotation and zoom. Use bounded work and reuse buffers; do not instantiate thousands of DOM nodes.

Recover the proven CPU renderer from the actual approved app if the repo support source lacks it. A compiled HTML bundle is a useful visual reference; it is not a substitute for maintainable matching source. Do not substitute a new visual approximation.

## 6. Implement the startup and transformation state machine

The owner-approved sequence is:

1. Show the NOVA particle lettering for **3 visible seconds**.
2. Dissolve into individually staggered direct paths over **2.05 seconds**. No outward explosion, no rain or falling to the bottom.
3. Settle into the centered independent mixed-color waiting field.
4. On a visual request, flow into the requested 3D target; direct local morphs take roughly **1.25 seconds**, with the mouth entrance about **0.75 seconds**.
5. When speaking, the whole body becomes the articulated mouth; synchronize pose/opening with actual speech audio. When speech/task ends, return to the approved waiting body.

Use time-based interpolation/easing, bounded target arrays and smooth retargeting from the current positions. Maintain particle identities through the transition. The three-second timer starts when the initial logo is actually visible, not during OS/app loading; hidden time should not count.

## 7. Add the real interaction engine

Keep three different request paths:

- **Make/form/turn into:** immediately generate and sample a local bounded declarative shape. Known forms work without a model call. Preserve the approved face and baby geometry, detailed features and existing shape composition. Never create HTML or launch a program just to form an object.
- **Build:** route actual software work into the embedded Powers runtime with genuine tool output and verification.
- **Open:** particle prelude, then open the real application/browser/settings through the authorized runtime and show its real result. Never silently issue a duplicate launch or display a fake interface as if it were the actual app.

Use the existing command routing, geometry validation and receipts. Unknown object types may use a bounded shape description, not arbitrary executable code. Keep the right transcript and left terminal/work windows driven by genuine runtime events. Narrate real actions and results without reading raw markup or secrets aloud.

## 8. Wrap the web UI inside Electron

The desktop application loads the compiled local HTML using `BrowserWindow.loadFile()` from `src/main.mjs`. It is not a browser tab, hosted site or separately launched Powers web server.

Keep the existing secure window options: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, `webviewTag: false`. The preload exposes a narrow validated IPC interface for status, chat, cancel, catalog, voice and structured runtime events. Enforce message type/size and sender checks. Keep CSP, local resource restrictions and event text sanitization intact.

The Electron main process owns the Powers runtime. It imports the bundled compatible `runSisterRequest` implementation directly through `src/embedded-powers.mjs`; it must not depend on an independently started Powers server. One app, one app-owned runtime, one voice loop. The duplicate CLI source stays in Fluid; do not modify the upstream CLI or user's phone/ADB/pairing configuration.

## 9. Add Live voice, lip sync, model picker and sound effects

Use the app-owned hands-free Live control inside the bottom chat bar. Integrate microphone capture, end-of-turn detection, Whisper transcription, embedded Powers reply, Kokoro speech playback, cancellation and audio-driven mouth pose. Ensure one microphone owner, permissions are explicit, Echo/voice interruptions do not create duplicate turns, and an interrupted utterance cleans up its audio state.

The verified desktop used local Whisper CLI/model files under `~/whisper.cpp` and Kokoro speech synthesis on loopback port 17788. These speech-side prerequisites must be documented or packaged safely; they are not a second Powers server. Do not claim a fresh system can speak without those assets. Physical microphone/speaker audibility and Kokoro auto-start after reboot were not verified.

The compact model picker on the left must list actual available provider/model catalog entries, allow search and prompt the user to choose. Do not silently switch models or fabricate an available free model. The native test displayed 56 Google models; paid inference and live switching remained unverified.

Trigger the five original transformation sound effects at real distinct transitions (fluid rise/settle, voxel assembly/release, relevant fluid movement), not every frame and not constant idle audio. Gentle dissolve, no explosion; deduplicate cues, handle interruption, mute, and duck effects during speech. Playback tests passed; actual physical audibility needs owner confirmation.

## 10. Reconstruct a pinned reproducible build

Before packaging, inspect the approved installed app's Electron version, runtime files, resource paths, and build manifests. Restore the exact compatible CPU renderer source and build script from that baseline into this project, reconcile the bundled `powers/` adapter with the vendored `Nova-Powers-CLI/`, and pin Electron/esbuild/packaging dependencies and their lockfiles. The bundled CLI has its own package lock; use `npm ci` in that subproject after reviewing the dependency and build configuration.

A proper build pipeline must:

1. Validate source layout and dependency lockfiles.
2. Bundle local renderer JS and CSS into `build/web/index.html` with esbuild or the original verified bundler; preserve the content security policy and verified inline assets.
3. Copy the compatible embedded Powers runtime and its dependencies using repo-relative paths.
4. Compile the actual native macOS window-probe helper if required, include the NOVA icon and original assets, and package the Electron `darwin-x64` app for Intel Mac.
5. Produce a staged `.app`, sign appropriately and verify the bundle. No global install or replacement before testing.
6. Launch the staged native app separately for verification; after the checked window actually matches the approved appearance, replace only the canonical desktop app and retain rollback. Keep one Dock tile and no competing app/voice instances.

**Do not present a guessed `npm run build` command as working.** This checkout needs the missing validated build/runtime pieces reconciled first. A safe preflight is:

```sh
node --version
test -f package.json
test -f build/web/index.html
test -f Nova-Powers-CLI/package-lock.json
test -f powers/desktop-health.mjs
test -f powers/nova-powers.mjs
```

On the current source the last two checks reveal missing expected adapter/runtime files. Fix those from the verified baseline rather than silently bypassing them.

## 11. Required quality gates

- Compare actual native startup, waiting particles and transforms against the owner's approved recording or known-good native app. No CSS fallback or new visuals.
- Verify particle counts, centered geometry, independent mixed-color paths and smooth dissolve with a real renderer capture.
- Verify hover/grab, direct shape forms (approved face/baby), actual native open, transcript, live terminal/work visibility, keyboard and responsive behavior.
- Verify offline time command through app-owned Powers with no external Powers requests; confirm true tool events and cancellation.
- Verify voice ASR/TTS, whole-mouth playback synchronization, sound events/ducking, picker and permissions. Mark physical audio/live paid-model switching unverified if not tested.
- Check missing dependencies, security, runtime errors (including closed stdout/stderr pipe handling), code signature, one runtime and one Dock icon. Do not copy keys, private logs, databases or credentials.
- Record exact source revision, renderer checksum, test commands/results, artifact path, launch verification, and any unsupported capabilities. Syntax tests alone do not prove a clean-checkout build, native launch or a working voice loop.

Only then report the desktop build complete. Preserve the original design and add only the feature the owner requests.

## Reference status

The original native 2.13.0 installation was verified with CPU particles, local shape commands, embedded offline chat, voice playback path and NOVA icon. The Fluid import has the compiled visual reference, supporting source and vendored CLI, but a clean-checkout package build and source/bundle parity remain to be verified. This guide documents the actual workflow and the known reproducibility gaps so future developers do not accidentally replace the owner's approved app.
