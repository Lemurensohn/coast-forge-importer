# Coast Forge Importer v0.2.4-test.1 – Independent Aura Distance

**Tag:** `v0.2.4-test.1`  
**Release type:** Pre-release (do not mark as latest)

## Experimental Independent Aura Distance
- Adds an opt-in mode for Aura Effects 1.5.2 on Foundry v13 square grids.
- Uses Euclidean aura distance with matching planar circular rendering independently of normal D&D movement and ruler measurements.
- Preserves native effect distribution, wall checks, disposition, filters, source formulas, stacking, colors and opacity.
- Replaces the previous visual-only runtime with a single paired setting, disabled by default. Existing aura configuration and JSON schema are unchanged.
- Includes version and callsite checks, a per-client startup probe, and local fallback if initialization fails.

## Quality Assurance
- 223/223 baseline tests passed on v0.2.3.
- 61 new local tests passed; 284/284 total.
- All previous runtime scripts, import examples and QA standards retained. No automatic effect expiration or new combat hooks.
- Updated Coast Forge Import Standard to v2.20.

## Installation and testing
Use a backed-up isolated test installation. Install the candidate manifest explicitly, restart the Forge server if applicable, set Grid Diagonals to Equidistant if desired, enable Independent Aura Distance (Experimental), reload all clients and toggle existing aura sources off/on once. Check real effect transfer at the circle boundary as both GM and player. Disable the option and reload everyone if any client reports a warning.

## Known limitations
This is a test build, not a stable release. The wrapper relies on exact private vendor callsite identification; actual Foundry multiplayer and GPU rendering have not been tested locally. Hex and gridless scenes remain native. Larger source footprints use a sampled planar outline; unusually small or unsupported footprints may use native rendering instead. Height, wall and target-eligibility restrictions can differ from planar visual coverage. See INDEPENDENT-AURA-QA.md for the full test plan and rollback instructions.
