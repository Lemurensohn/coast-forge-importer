# Coast Forge Importer — Capability Audit v0.2.6

Basis: corrected complete v0.2.5 source, cumulative Standard v2.21, importer README, schema/builders, native runtime and regression fixtures; v0.2.6 only changes packaging, documentation and tests. A local test is not a Foundry live test.

## Existing functionality — preserve, do not rebuild

| Area | Scope actually implemented | Evidence / boundary |
|---|---|---|
| Item/Feature import | 100 items per file, native feats, spells, weapons, equipment, consumables, tools, loot, containers, classes, subclasses, race/species; native system data, activities, effects | `schema.mjs`, `main.mjs`; schemaVersion 1. No generic executable input. Homebrew categories are QA conventions, not separate native document types. |
| Icon and destination management | Independent item/effect artwork, preview, item folder/actor destinations; NPC folder selection | `icons.mjs`, `effect-icons.mjs`, `destinations.mjs`, `main.mjs` |
| Existing items | Skip, icons-only, full World Item update by name/type within chosen folder; preserve top-level UUID and intended metadata. Actor copies not automatically updated. | `updates.mjs`, tests/updates.test.mjs; full update is not transactional, may replace activities/effects. No general Undo or persistent history. |
| Grants and subclasses | Local ItemGrant links, multiple external compendia, explicit native advancement data, required level convention. Complete Creator's Sorcery fixture (7 local feature grants, 14 external spell grants). | `grants.mjs`, `references.mjs`, `tests/v017.test.mjs`, fixture 35. Native class/subclass type exists, but automatic construction of all advancement data is not implemented. Full base-class live verification not documented. |
| Species | Native species (race) and child features, explicit advancement data | `tests/species.test.mjs`, fixture 65 |
| Compendium references / Conditions | Copy existing effects; exact links to existing journals/pages and external item/spell documents, multi-pack resolution. | `references.mjs`, fixture 33; new journal document creation is not implemented. No automatic effect timers in new content. Older resolver can copy source timers: source audit is mandatory. |
| Spellscrolls | Bulk generation, native UUID-linked Cast Activity, fixed or caster-dependent values and uses | `scrolls.mjs`, fixtures 54/64, scroll tests |
| NPC import / native Summoning | Up to 50 NPCs, embedded items and native local Actor UUID summon profiles; reuse compatible existing actors | `actors.mjs`, fixture 71; not generic Actor migration or transactional rollback |
| Advanced Summoning | Mixed profiles, sizes, damage types, level tiers and snapshot scaling, capacity, manual dismissal, single use per successful batch, batch rollback | `advanced-summoning.mjs`, `summon-manager.mjs`, fixture 72. User explicitly reports the previous live checklist passed. No automatic duration, autonomous commands, continuous rescaling or full transactional guarantee. |
| Aura Effects | Native optional 1.5.2 integration, source formulas, target disposition, stacking, visibility, color, wall options, activity-linked auras | `auras.mjs`, fixture 73. Native module owns all runtime range, drawing and distribution. The v0.2.3–v0.2.5 override experiment is retired. |

## Next proposed development (not implemented in v0.2.6)

1. v0.2.7 — Rolltable creation: native RollTable documents, text and document results, weighted ranges, nested tables and loot/encounter references. Preflight, folder handling and local links need specification. No RollTable creation in the current importer.
2. v0.2.8 — Journal creation: new JournalEntry documents, pages, images and native links. Reuse existing reference resolution where appropriate; do not rebuild it.
3. v0.2.9 — Import management: expand existing skip/update modes with explicit change previews, history and conservative undo/rollback design. Avoid deleting unrelated/edited documents. No automatic actor-copy sync.
4. v0.3.0 — Merchant and shop integration: determine chosen supported shop module and data model first. No merchant runtime assumed.

Parallel, only when needed: one complete base-class fixture with explicit native advancements, levels, spellcasting, proficiencies and grants; verify actual class-sheet behavior before extending the class compiler. Existing subclass and summoning functionality does not require redesign. Future versions and scope are proposals, not commitments.
