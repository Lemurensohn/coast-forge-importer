# Forge Aura CDN QA — v0.2.5

## Reproduction and correction
The actual browser diagnostic showed the two vendor frames at the version-pinned Forge Bazaar CDN. v0.2.4-test.1 used strict string equality to the original world-route import URL and therefore rejected those frames. v0.2.5 accepts the exact CDN alias only for a matching Forge world route. The two frame names and shared URL remain required. The visual module loader uses the observed canonical helper URL after the probe. No changes to distance formula, visual geometry or data model.

## Local verification
Node tests: 284 baseline + 10 added = 294. Recorded browser trace (world hostname anonymized), Firefox frames, rejection of wrong origin/version/path/mixed frames, route prefix resolution, actual V8 test-double frames with CDN filename, 2D/3D startup checks, unchanged ordinary measurement, canonical visual loader, rollback on visual import failure, non-finite result rejection, regular release manifest. The test double is not the native Foundry runtime.

## Live verification / rollback
1. Back up the world and install v0.2.5, stop/start the Forge server completely. Confirm the module version.
2. Grid Diagonals Equidistant, native Show Circles with Exact Diagonals off, Independent Aura Distance (Experimental) on. Reload ALL clients. Check `[Coast Forge] Independent Aura Distance ready (0.2.5).` and earlier canonical URL log. If any warning, report the exact console error and disable the setting on all clients/reload.
3. Toggle aura source off/on. Use two distinct 1x1 actors on equal elevation, without walls. Blue 60-ft aura: 10 right/6 up = 58.31 ft in; 11 right/6 up = 62.65 ft out; 12 straight = 60 ft in. Check actual AC/recipient effect and circle, not merely ruler value. Six diagonals must cost 30 ft under Equidistant. Repeat for player client, moving source, disabling aura, large footprints, walls, height, multiple auras and dynamic radii. Follow historical INDEPENDENT-AURA-QA.md for extended checks.
4. If failure, turn off Independent Aura Distance, reload every client, toggle sources off/on to recalculate under native Aura Effects rules. Local fallback does not automatically synchronize already applied recipient copies across clients. Do not remove Aura Effects or edit source radius to compensate.

## Limits
No real Foundry browser/server or multiplayer test was run here. Successful startup confirms the distance probe and wrapper installation, not complete visual or recipient behavior. Square grids only; large-token contours are approximate and unsupported geometries can retain native visuals. A planar aura is not proof of eligibility across elevation, walls, disposition and other filters. Browser callsite matching remains version-specific and experimental.

## Manifest packaging correction
The previous v0.2.5 manifest was pinned to its own release. Restore the stable latest-release manifest URL; retain exact version-specific ZIP download. The v0.2.5 release smoke test now explicitly asserts this. No runtime changes. Actual Forge installation still needs verification.
