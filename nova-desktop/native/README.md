# Fluid Rust kernels

From nova-desktop use rustc 1.101.0 with the wasm32-unknown-unknown target and run `node tools/fluid-rust.test.mjs`. Packaging uses the approved renderer as input. Rust handles bounded velocity updates and microphone energy for live capture and interruption. The model, voice thresholds and UI stay unchanged.

Set NOVA_RUST_FLUID=1 for required Rust packaging or 0 for the original renderer. Auto mode keeps JavaScript if the target is missing or the transformed renderer digest is unfamiliar. Compile failures with an installed target fail the build. Review the generated renderer before updating its pinned SHA-256. The packaged script policy enables WebAssembly compilation only in the Rust variant. The runtime keeps JS calculations if WebAssembly cannot initialize. A runtime trap disables both kernels for the rest of the renderer session and falls back to JavaScript on the same frame.

Test the packaged Intel Mac build with microphone permission and both live interruption and particle modes before rollout.
