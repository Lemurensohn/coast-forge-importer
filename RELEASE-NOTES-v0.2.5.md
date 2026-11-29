## Forge Aura CDN Compatibility

### Fixes
- Fixed the Forge Bazaar CDN URL mismatch behind the reported `vendor caller/2D probe failed` startup error.
- Resolve Aura Effects using the world route and load visualization modules from the browser-observed canonical helper URL.
- Preserve strict version and callsite checks, paired rollback, and the optional default-off setting.
- Improved startup diagnostics and reject non-finite distance results.

### Compatibility & QA
- Foundry VTT v13, D&D5e 5.2.5, Midi-QOL and Aura Effects 1.5.2.
- Normal movement and native aura effect distribution unchanged. No schema changes, automatic timers or new combat hooks.
- 284 previous and 10 new local tests passed (294/294). Live Foundry/multiplayer verification pending.
- Coast Forge Standard v2.21. All prior source paths retained.

### Installation
Update the module and fully stop/restart the Forge server. Set Grid Diagonals to Equidistant, enable Independent Aura Distance (Experimental), reload all clients, check the Ready message, and toggle existing aura sources off/on. If a client fails, disable the option and reload all clients before recalculating aura recipients. Back up the world before installing.

### Manifest packaging correction
- Restored the stable latest-release manifest URL for automatic update discovery, while retaining the version-specific ZIP URL. No runtime code changes. Users on the pinned test build may need to install via the stable manifest URL once.
