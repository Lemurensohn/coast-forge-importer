# v0.2.4-test.1 — Independent Aura Distance (test candidate)

- Replaces the v0.2.3 visual-only runtime with an optional, paired Euclidean aura-distance and planar circular-rendering compatibility layer for Aura Effects 1.5.2 / Foundry v13 square grids.
- Default-off world setting, all-client reload required. Existing legacy setting retained but hidden; no JSON schema changes or document migration.
- Native movement/ruler and aura effect distribution stay with their original owners. No automatic effect expiration or new combat hooks.
- Version- and callsite-guarded wrapper, actual-vendor startup probe on each installed client, local rollback if initialization fails. Stack-based interception is experimental; multiplayer and real rendering still require live validation.
- Preserves full v0.2.3 source and historical QA; 223 baseline + 61 new local tests = 284/284.
- Pre-release only; use a backed-up test installation. See INDEPENDENT-AURA-QA.md for known limitations, live tests and rollback.
