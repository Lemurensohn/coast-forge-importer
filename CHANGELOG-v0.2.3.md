# v0.2.3 test release — Precise Aura Rendering
- Adds an independent, opt-in, world-level visual patch for Aura Effects 1.5.2 on Foundry v13.
- Square grid, Exact diagonals, Show Circles with Exact Diagonals only.
- Removes the external token radius from 1-cell visual boundaries; larger footprints use a sampled union of circles centered on occupied grid cells when a single star-shaped boundary is supported.
- Unsupported geometry/version/API keeps original rendering. Original wall clipping, color, alpha, effects and mechanics untouched. No combat hooks or timers. Reload to switch.
- New mock/geometry and integration smoke tests: see TEST-RESULTS-v0.2.3.txt. Complete original 192-test suite rerun: 192/192 on v0.2.2; combined v0.2.3 suite: 223/223. All prior source files retained; Foundry live and Forge hosting verification outstanding.
