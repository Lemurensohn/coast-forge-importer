# Precise Aura Rendering — candidate QA addendum (v2.18 remains unchanged)

Verified source references for Aura Effects 1.5.2:
- https://github.com/roth-michael/Aura-Effects/blob/1.5.2/scripts/AuraPointEffectSource.mjs
- https://github.com/roth-michael/Aura-Effects/blob/1.5.2/scripts/auraVisualization.mjs
- https://github.com/roth-michael/Aura-Effects/blob/1.5.2/scripts/helpers.mjs

The visual source adds the token external radius. The gridded mechanical function instead uses occupied cell center pairs. Our wrapper changes only the first visual boundary in the original configuration; it leaves the native collision polygons and graphics lifecycle in place. The outer blue boundary represents planar range to a potential recipient cell center, not a guarantee of effects for every token (elevation, disposition, filters, walls and multi-cell receiver footprints still matter). For larger source footprints the correction uses 720 angular samples if all circles contain the common drawing origin; unusually short radii or unsupported grid types retain original rendering. The shape is approximate and live wall behavior is not verified. No libWrapper required; a narrowly scoped prototype wrapper is installed only with matching versions and enabled setting. On reload with setting disabled no wrapper is installed.

## Local QA
Run `node --test tests/*.test.mjs` in the complete merged source repository. The complete source was subsequently supplied and merged. The original 192 tests passed on v0.2.2 and all 223 tests (192 original + 31 new) passed on v0.2.3. See TEST-RESULTS-v0.2.3.txt for local results. All 15 runtime scripts from v0.2.2 remain byte-identical; only the additional visual script, manifest, documentation and new tests were added or updated. The original TEST-RESULTS.txt remains historical evidence for v0.2.2.

## Live QA in a backed-up test world
1. Foundry v13 / dnd5e 5.2.5 / Midi-QOL / Aura Effects exactly 1.5.2. Verify importer unchanged with setting off.
2. Square 5-ft grid; Exact diagonals; Show Circles with Exact Diagonals enabled. Activate Precise Aura Rendering in Coast Forge and reload all clients. Console should show `[Coast Forge] Precise Aura Rendering enabled (visual only).`
3. 1x1 source and receiver, 60 ft aura. For an eligible same-elevation recipient, 59 and 60 ft apply, 62 ft does not. At rest center of receiver at 62 ft should be outside corrected area, although token art may still overlap. Test source/receiver movement and toggling source effect.
4. Check 10, 30, 60 ft, dynamic radius, 2x2/3x3/4x4 source with adequate range, multiple aura colors, GM and player visibility, walls, movement animation, scene changes. Wall clipping and effects should behave as before; compare before/after. Very short auras on large tokens intentionally use original rendering.
5. Disable Precise Aura Rendering and reload all clients. Original visual must return and effect behavior remain identical. Test ordinary imports, summons and aura imports as regression checks.
6. If unexpected rendering or errors, switch off/reload; do not modify Aura Effects files or effects to compensate. Roll back to original v0.2.2 if required.
