# David Li Fluid Particles (MIT)
Upstream: https://github.com/dli/fluid
Pinned revision: ac3ee551ee33caaf4c0aa38da21e2be5562fd5ab
Author: David Li (2016); original MIT license is preserved in LICENSE.

Ported only the upstream simulator, WrappedGL utility, and required GLSL simulation shaders.
The original staggered-grid particle velocity transfer, pressure projection, GPU FLIP/PIC
velocity update and RK2 advection are preserved. Powers adaptations: ES module exports,
instance-local GL reference, bundled local shader strings in place of HTTP shader loading,
shader compile/link checks, additional optional lateral-force uniform, defined smoothstep,
and FLIP/PIC blend .97. No external site, original demo UI, browser navigation, or remote code
loading is included. Renderer and desktop body/shape logic are Powers' existing code, separate
from the vendored simulator. Optional fallback is the existing independent PBF solver.
