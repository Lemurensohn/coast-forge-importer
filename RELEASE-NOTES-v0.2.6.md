# Stability & Cleanup

## Changes
- Removed the experimental aura distance and visualization overrides from the installed module.
- Restored native Aura Effects 1.5.2 range calculation, rendering, and automatic effect distribution.
- Preserved existing aura configurations, native aura imports, Advanced Summoning and all original importer functionality.
- Retained legacy patch source and historical tests in the development archive only; the installed module does not load either patch or register their settings.
- No automatic effect expiration, new timers, combat hooks, or changes to normal Foundry movement rules.

## Compatibility and QA
- Foundry VTT v13, D&D5e 5.2.5, Midi-QOL and optional Aura Effects 1.5.2.
- 294 previous tests and 6 new tests passed locally (300/300 total), including historical retired-patch tests.
- All 15 original runtime scripts unchanged. No historical source files removed.
- Coast Forge Standard updated to v2.22. Live verification of this release is pending.

## Installation
Back up the world. If enabled, disable Independent Aura Distance in v0.2.5 and reload clients before updating. Update via the existing stable manifest URL, reload all clients, and use Equidistant grid diagonals for normal D&D square auras. Keep Aura Effects enabled and toggle active aura sources off/on as needed to recalculate recipients. No reimport is required. Restart the Forge server only if the previous module version is still loaded.
