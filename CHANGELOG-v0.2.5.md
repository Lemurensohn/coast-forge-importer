# v0.2.5 — Forge Aura CDN Compatibility

- Fix the exact Forge Bazaar CDN stack mismatch reported in v0.2.4-test.1.
- Use Foundry world route and observed canonical URL for visual sibling imports; retain strict version/callsite safeguards.
- Reject non-finite startup distances; retain paired rollback and default-off setting.
- No importer/summoning/geometry changes. 294/294 local tests; Foundry live test pending. Standard v2.21.

- Packaging correction: restore the stable latest-release manifest URL for automatic update discovery; keep the version-pinned ZIP URL. No runtime changes.
