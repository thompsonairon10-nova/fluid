# NOVA Powers desktop

This directory contains the verified Intel Mac Electron desktop source and a vendored copy of the Powers CLI used by its embedded runtime.

The renderer is the approved Classic Rain particle design. Its compiled `build/web/index.html` is kept alongside the source entrypoint so the app runs without a manually launched Powers server.

## Contents

- `src/` Electron main, preload, embedded runtime bridge, voice and native launch code
- `Resources/` particle renderer support, bounded shape generation, voice UI and sound integration
- `build/web/index.html` verified compiled renderer
- `Nova-Powers-CLI/` sanitized vendored runtime source and tests

Credentials, local databases, pairing material, logs, generated indexes, dependency directories and backup snapshots are excluded.

## Verification

The renderer was verified on the Intel Mac with the CPU particle renderer, 11,496 transforming particles, 1,643 idle particles, face and baby forms, 2.05-second dissolve, embedded local time response, Whisper transcription, Kokoro playback, model picker and NOVA icon.

The vendored CLI source is from the local Nova-Powers-CLI checkout at the time of this import. It is intentionally copied into this repository so the desktop build does not depend on `~/Nova-Powers-CLI`.
